'use client';

import { useLayoutEffect, useRef } from 'react';
import { createSpring } from '@/lib/spring';

type Side = 'card' | 'page';
interface Seen {
  side: Side;
  box: DOMRect;
  src: string;
  radius: number;
  at: number;
}

/** Where each picture last stood, left behind by the page that is going away. */
const seen = new Map<string, Seen>();

/**
 * Wraps a cover so that the same picture flies from its card to the page it opens, and back.
 * Next.js puts the new page in place of the old one in a single step, so the old picture's
 * place is noted just before it goes and read by the new one right after.
 */
export function SharedPhoto({
  id,
  side,
  className = '',
  children,
}: {
  id: string;
  side: Side;
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current!;
    const from = seen.get(id);
    seen.delete(id);
    const stop = from && from.side !== side && performance.now() - from.at < 1000 ? fly(el, from) : undefined;

    return () => {
      const flying = stop?.();
      const box = flying || el.getBoundingClientRect();
      const img = el.querySelector('img');
      const src = img?.naturalWidth ? img.currentSrc : el.querySelector('video')?.poster;
      if (!src || box.bottom < 0 || box.top > window.innerHeight || !box.width) return;
      const now = performance.now();
      for (const [key, old] of seen) if (now - old.at > 1000) seen.delete(key);
      const radius = parseFloat(getComputedStyle(el.parentElement!).borderTopLeftRadius) || 0;
      seen.set(id, { side, box, src, radius, at: now });
    };
  }, [id, side]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

/** Returns a way to cut it short, which says where the picture was at that moment. */
function fly(el: HTMLElement, from: Seen): () => DOMRect | undefined {
  // The outer box is stretched into shape and the picture inside is stretched back, so it is
  // cropped and never squashed, and only transforms change from frame to frame.
  const outer = document.createElement('div');
  const img = document.createElement('img');
  img.src = from.src;
  img.alt = '';
  outer.setAttribute('aria-hidden', 'true');
  outer.append(img);
  outer.style.cssText =
    'position:fixed;left:0;top:0;overflow:hidden;transform-origin:0 0;will-change:transform;pointer-events:none;z-index:45;background:#F1F1F3';
  img.style.cssText = 'display:block;width:100%;height:100%;object-fit:cover;will-change:transform';

  const size = el.getBoundingClientRect();
  if (!size.width) return () => undefined;
  outer.style.width = `${size.width}px`;
  outer.style.height = `${size.height}px`;
  outer.style.borderRadius = `${from.radius}px`;
  document.body.append(outer);
  el.style.opacity = '0';
  document.documentElement.dataset.flying = '';

  const draw = (p: number) => {
    // Read every frame, since the new page may still be scrolling into place.
    const to = el.getBoundingClientRect();
    const mix = (a: number, b: number) => a + (b - a) * p;
    const sx = mix(from.box.width, to.width) / size.width;
    const sy = mix(from.box.height, to.height) / size.height;
    const cover = Math.max(sx, sy);
    outer.style.transform = `translate(${mix(from.box.left, to.left)}px,${mix(from.box.top, to.top)}px) scale(${sx},${sy})`;
    img.style.transform = `scale(${cover / sx},${cover / sy})`;
  };
  const end = () => {
    outer.remove();
    el.style.opacity = '';
    delete document.documentElement.dataset.flying;
  };
  const spring = createSpring(
    0,
    draw,
    () => {
      el.style.opacity = '';
      // The page may show another picture of the same video, so the flying one melts into it.
      outer.style.transition = 'opacity 200ms var(--spring)';
      outer.style.opacity = '0';
      setTimeout(end, 200);
    },
    0.002
  );
  spring.set(0);
  spring.to(1);
  return () => {
    const box = outer.isConnected ? outer.getBoundingClientRect() : undefined;
    spring.stop();
    end();
    return box;
  };
}

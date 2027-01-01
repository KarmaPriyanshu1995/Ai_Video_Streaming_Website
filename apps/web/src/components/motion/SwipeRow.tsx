'use client';

import { useEffect, useRef } from 'react';
import { createSpring, rubber } from '@/lib/spring';

/**
 * A row that scrolls sideways. The browser itself carries a flick on and lands it on a card
 * (scroll snapping); this adds the stretch past the first and last card, which iPhones
 * already have and other phones don't.
 */
export function SwipeRow({ className, children }: { className: string; children: React.ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = row.current!;
    if (CSS.supports('-webkit-touch-callout', 'none')) return;
    const spring = createSpring(0, (x) => {
      strip.current!.style.transform = x ? `translateX(${x}px)` : '';
    });
    let start: { x: number; y: number } | null = null;
    /** The finger's place when the row reached its edge. */
    let edge: number | null = null;

    const down = (e: TouchEvent) => {
      start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      edge = null;
    };
    const move = (e: TouchEvent) => {
      if (!start) return;
      const { clientX: x, clientY: y } = e.touches[0];
      const max = el.scrollWidth - el.clientWidth;
      if (max < 2 || (edge === null && Math.abs(y - start.y) > Math.abs(x - start.x))) return;
      const atEdge = (el.scrollLeft < 1 && x > start.x) || (el.scrollLeft > max - 1 && x < start.x);
      if (!atEdge && edge === null) return;
      if (edge === null) edge = x - spring.value * 2;
      if (e.cancelable) e.preventDefault();
      const pulled = x - edge;
      const allowed = el.scrollLeft < 1 ? Math.max(0, pulled) : Math.min(0, pulled);
      spring.set(rubber(allowed));
    };
    const up = () => {
      start = edge = null;
      if (spring.value) spring.to(0);
    };
    el.addEventListener('touchstart', down, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', up);
    el.addEventListener('touchcancel', up);
    return () => {
      spring.stop();
      el.removeEventListener('touchstart', down);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', up);
      el.removeEventListener('touchcancel', up);
    };
  }, []);

  return (
    <div ref={row} className="snap-x snap-mandatory scroll-px-4 overflow-x-auto overscroll-x-contain [scrollbar-width:none] sm:overflow-visible">
      <div ref={strip} className={className}>
        {children}
      </div>
    </div>
  );
}

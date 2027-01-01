'use client';

import { useEffect, useRef } from 'react';

const REACH = 130;
const PUSH = 26;

/**
 * Hairlines hung like the threads of a loom. They lean away from the mouse and settle again.
 * Decoration only: it holds still on touch screens and when less motion is asked for, and it
 * draws only while something moves. `shape="play"` cuts the threads to the site's mark.
 */
export function Threads({
  shape = 'field',
  gap = 28,
  className = '',
}: {
  shape?: 'field' | 'play';
  gap?: number;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current!;
    const g = el.getContext('2d')!;
    const mouse = { x: 0, y: 0, force: 0 };
    const eased = { x: 0, y: 0, force: 0 };
    let frame = 0;
    let width = 0;
    let height = 0;

    const draw = () => {
      g.clearRect(0, 0, width, height);
      g.beginPath();
      const count = Math.floor(width / gap);
      const first = (width - count * gap) / 2;
      for (let i = 0; i <= count; i++) {
        const x = Math.round(first + i * gap) + 0.5;
        const half = shape === 'play' ? (height / 2) * (1 - (i / (count + 0.6)) * 0.94) : height / 2;
        const top = height / 2 - half;
        const bottom = height / 2 + half;
        if (eased.force < 0.01 || Math.abs(x - eased.x) > REACH) {
          g.moveTo(x, top);
          g.lineTo(x, bottom);
          continue;
        }
        for (let y = top; y <= bottom + 7; y += 8) {
          const at = Math.min(y, bottom);
          const d = Math.hypot(x - eased.x, at - eased.y);
          const near = Math.max(0, 1 - d / REACH) ** 2;
          const shift = (x < eased.x ? -1 : 1) * near * PUSH * eased.force;
          if (y === top) g.moveTo(x + shift, at);
          else g.lineTo(x + shift, at);
        }
      }
      g.stroke();
    };

    const step = () => {
      for (const key of ['x', 'y', 'force'] as const) eased[key] += (mouse[key] - eased[key]) * 0.14;
      draw();
      const moving =
        Math.abs(mouse.x - eased.x) + Math.abs(mouse.y - eased.y) > 0.3 ||
        Math.abs(mouse.force - eased.force) > 0.005;
      frame = moving ? requestAnimationFrame(step) : 0;
    };

    const size = () => {
      const scale = window.devicePixelRatio || 1;
      width = el.clientWidth;
      height = el.clientHeight;
      el.width = width * scale;
      el.height = height * scale;
      g.scale(scale, scale);
      g.lineWidth = 1;
      g.strokeStyle = getComputedStyle(el).color;
      draw();
    };
    const watch = new ResizeObserver(size);
    watch.observe(el);

    const still = !matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches;
    const move = (e: PointerEvent) => {
      const box = el.getBoundingClientRect();
      const x = e.clientX - box.left;
      const y = e.clientY - box.top;
      const inside = x > -REACH && x < width + REACH && y > -REACH && y < height + REACH;
      if (!inside && !mouse.force) return;
      if (inside && eased.force < 0.01) Object.assign(eased, { x, y });
      if (inside) Object.assign(mouse, { x, y });
      mouse.force = inside ? 1 : 0;
      frame ||= requestAnimationFrame(step);
    };
    const leave = () => {
      mouse.force = 0;
      frame ||= requestAnimationFrame(step);
    };
    if (!still) {
      window.addEventListener('pointermove', move, { passive: true });
      document.documentElement.addEventListener('pointerleave', leave);
    }
    return () => {
      watch.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
    };
  }, [shape, gap]);

  return <canvas ref={canvas} aria-hidden className={`pointer-events-none ${className}`} />;
}

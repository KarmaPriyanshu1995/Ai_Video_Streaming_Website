'use client';

import { useEffect, useRef } from 'react';

/** Each layer adds to the one before, so the blur grows towards the top edge up to 20px. */
const LAYERS = [
  { blur: 6, until: 100 },
  { blur: 8, until: 75 },
  { blur: 12, until: 50 },
  { blur: 20, until: 30 },
];

/** The header's background: solid at the top of a page, turning to frosted glass while scrolling. */
export function HeaderBlur() {
  const glass = useRef<HTMLDivElement>(null);
  const solid = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    const draw = () => {
      frame = 0;
      const p = Math.min(1, Math.max(0, window.scrollY / 80));
      for (const layer of glass.current!.children) (layer as HTMLElement).style.opacity = String(p);
      solid.current!.style.opacity = String(1 - p);
    };
    const scroll = () => {
      frame ||= requestAnimationFrame(draw);
    };
    draw();
    window.addEventListener('scroll', scroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', scroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div ref={glass}>
        {LAYERS.map(({ blur, until }) => {
          const mask = `linear-gradient(#000, #000 ${until * 0.6}%, transparent ${until}%)`;
          return (
            <div
              key={blur}
              className="absolute inset-0"
              style={{
                opacity: 0,
                backdropFilter: `blur(${blur}px)`,
                WebkitBackdropFilter: `blur(${blur}px)`,
                maskImage: until < 100 ? mask : undefined,
                WebkitMaskImage: until < 100 ? mask : undefined,
              }}
            />
          );
        })}
      </div>
      {/* Keeps the links readable over dark pictures. */}
      <div className="absolute inset-0 bg-white/90" />
      <div ref={solid} className="absolute inset-0 border-b border-stoneBorder bg-white" />
    </div>
  );
}

'use client';

import { PointerEvent, ReactNode, useRef } from 'react';
import Link from 'next/link';

/** The main call to action. With a mouse, it leans a little towards the pointer. */
export function MagneticLink({ href, className = '', children }: { href: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLAnchorElement>(null);

  const lean = (e: PointerEvent) => {
    const box = ref.current?.getBoundingClientRect();
    if (!box || e.pointerType !== 'mouse') return;
    const x = (e.clientX - box.left - box.width / 2) * 0.24;
    const y = (e.clientY - box.top - box.height / 2) * 0.32;
    ref.current!.style.transform = `translate(${x}px, ${y}px)`;
  };
  const rest = () => {
    if (ref.current) ref.current.style.transform = '';
  };

  return (
    // The padding is the field that pulls: it starts a little before the button's edge.
    <span className="-m-4 inline-block p-4" onPointerMove={lean} onPointerLeave={rest}>
      <Link ref={ref} href={href} className={`btn btn-accent ${className}`}>
        {children}
      </Link>
    </span>
  );
}

'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { haptic } from '@/lib/haptics';
import { createSpring, Spring } from '@/lib/spring';

/** A short list of choices that grows out of the point that was tapped and goes back into it. */
export function Menu<T extends string | number>({
  label,
  value,
  options,
  onChoose,
  trigger,
  className,
}: {
  /** What is being chosen, for screen readers. */
  label: string;
  /** The current choice; leave it out for a menu of actions. */
  value?: T;
  options: { value: T; label: string }[];
  onChoose: (value: T) => void;
  /** What the button shows; by default the current choice. */
  trigger?: React.ReactNode;
  className: string;
}) {
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const spring = useRef<Spring | null>(null);
  const tap = useRef({ x: 0, y: 0 });

  const close = (focus = true) => {
    spring.current?.to(0);
    if (focus) button.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (!open) return;
    const el = list.current!;
    const box = el.getBoundingClientRect();
    el.style.transformOrigin = `${tap.current.x - box.left}px ${tap.current.y - box.top}px`;
    const s = createSpring(
      0,
      (p) => {
        el.style.transform = `scale(${0.2 + 0.8 * p})`;
        el.style.opacity = String(Math.min(1, p * 2.5));
      },
      (p) => p === 0 && setOpen(false),
      0.004
    );
    spring.current = s;
    s.set(0);
    s.to(1);
    (el.querySelector<HTMLElement>('[aria-checked="true"]') || (el.firstElementChild as HTMLElement)).focus({
      preventScroll: true,
    });
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => {
      s.stop();
      document.removeEventListener('pointerdown', outside);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={value === undefined ? undefined : `${label}: ${options.find((o) => o.value === value)?.label}`}
        onClick={(e) => {
          if (open) {
            close();
            return;
          }
          const box = e.currentTarget.getBoundingClientRect();
          // A key press has no tap point, so the menu then comes out of the button's middle.
          tap.current = e.detail
            ? { x: e.clientX, y: e.clientY }
            : { x: box.left + box.width / 2, y: box.top + box.height / 2 };
          // Towards the side of the button that has room. Each choice is 44px tall.
          const up = window.innerHeight - box.bottom < options.length * 44 + 28 && box.top > window.innerHeight / 2;
          setPlace(`${up ? 'bottom-full mb-2' : 'top-full mt-2'} ${box.left < window.innerWidth / 2 ? 'left-0' : 'right-0'}`);
          haptic('light');
          setOpen(true);
        }}
        className={className}
      >
        {trigger || (
          <>
            {options.find((o) => o.value === value)?.label}
            <ChevronDown className="h-4 w-4 text-inkLight" aria-hidden />
          </>
        )}
      </button>
      {open && (
        <div
          ref={list}
          role="menu"
          aria-label={label}
          onKeyDown={(e) => {
            const items = [...list.current!.children] as HTMLElement[];
            const at = items.indexOf(document.activeElement as HTMLElement);
            const go = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: items.length - 1 }[e.key];
            if (go !== undefined) {
              e.preventDefault();
              items[(go + items.length) % items.length].focus();
            } else if (e.key === 'Escape' || e.key === 'Tab') close();
          }}
          className={`absolute z-30 min-w-52 rounded-3xl border border-stoneBorder bg-white p-1.5 opacity-0 shadow-[0_12px_32px_rgba(17,18,21,0.14)] ${place}`}
        >
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role={value === undefined ? 'menuitem' : 'menuitemradio'}
              aria-checked={value === undefined ? undefined : option.value === value}
              tabIndex={-1}
              onClick={() => {
                haptic('light');
                onChoose(option.value);
                close();
              }}
              className="flex min-h-11 w-full items-center justify-between gap-4 rounded-2xl px-3.5 text-left text-sm font-medium text-ink hover:bg-sand focus:bg-sand focus:outline-none"
            >
              {option.label}
              {option.value === value && <Check className="h-4 w-4 text-terracotta" aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

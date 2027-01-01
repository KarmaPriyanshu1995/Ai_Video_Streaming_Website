'use client';

import { useEffect, useRef, useState } from 'react';
import { ListFilter, Search, X } from 'lucide-react';
import { createSpring, Spring } from '@/lib/spring';

const BUTTON = 44;
const GAP = 8;

/**
 * One row for phones: tabs, and a round search button that slides open into the search bar
 * while the tabs shrink into a single icon. Everything moves by transform alone.
 */
export function SearchMorph({
  label,
  placeholder,
  value,
  onChange,
  tabsLabel,
  children,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  /** Says what the icon that the tabs shrink into brings back. */
  tabsLabel: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(Boolean(value));
  const root = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const icon = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const spring = useRef<Spring | null>(null);

  useEffect(() => {
    const s = createSpring(
      input.current!.value ? 1 : 0,
      (p) => {
        if (!root.current || !bar.current || !tabs.current || !icon.current) return;
        const barWidth = root.current.clientWidth - BUTTON - GAP;
        bar.current.style.transform = `translateX(${(1 - p) * (barWidth - BUTTON)}px)`;
        tabs.current.style.transform = `scale(${1 - 0.8 * p})`;
        tabs.current.style.opacity = String(Math.max(0, 1 - p * 1.6));
        icon.current.style.transform = `scale(${Math.max(0, p)})`;
      },
      undefined,
      0.002
    );
    spring.current = s;
    s.set(s.value);
    const watch = new ResizeObserver(() => s.set(Math.round(s.value)));
    watch.observe(root.current!);
    return () => {
      watch.disconnect();
      s.stop();
    };
  }, []);

  const change = (next: boolean) => {
    setOpen(next);
    spring.current?.to(next ? 1 : 0);
    // In the tap itself, or iPhones don't bring up the keyboard.
    if (next) input.current?.focus({ preventScroll: true });
    else input.current?.blur();
  };

  return (
    <div ref={root} className="relative h-11">
      <div ref={tabs} inert={open} className="absolute inset-y-0 left-0 right-[52px] origin-left">
        {children}
      </div>
      <button
        ref={icon}
        type="button"
        aria-label={tabsLabel}
        inert={!open}
        onClick={() => change(false)}
        className="absolute left-0 top-0 flex h-11 w-11 items-center justify-center rounded-full bg-ink text-white"
        style={{ transform: 'scale(0)' }}
      >
        <ListFilter className="h-5 w-5" aria-hidden />
      </button>
      {/* Rounds off and cuts the bar at the right; the bar slides out from under this edge. */}
      <div className="pointer-events-none absolute inset-y-0 left-[52px] right-0 overflow-hidden rounded-full">
        <div
          ref={bar}
          className="pointer-events-auto relative flex h-full items-center rounded-full bg-sand"
          style={{ transform: `translateX(calc(100% - ${BUTTON}px))` }}
        >
          <button
            type="button"
            aria-label={label}
            aria-expanded={open}
            onClick={() => change(true)}
            className="flex h-11 w-11 shrink-0 items-center justify-center text-ink"
          >
            <Search className="h-5 w-5" aria-hidden />
          </button>
          <input
            ref={input}
            type="text"
            inputMode="search"
            enterKeyHint="search"
            aria-label={label}
            tabIndex={open ? 0 : -1}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') change(false);
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
            placeholder={placeholder}
            className="h-full min-w-0 flex-1 bg-transparent text-base text-ink placeholder:text-inkLight focus:outline-none"
          />
          <button
            type="button"
            aria-label="Close search"
            inert={!open}
            onClick={() => {
              onChange('');
              change(false);
            }}
            className="flex h-11 w-11 shrink-0 items-center justify-center text-inkMuted"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}

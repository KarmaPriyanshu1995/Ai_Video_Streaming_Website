'use client';

import { useEffect, useRef, useState } from 'react';
import { haptic } from '@/lib/haptics';

const HOLD_MS = 1000;

/** For steps that take something away: fills while held for a second, drains when let go early. */
export function HoldButton({ label, onConfirm }: { label: string; onConfirm: () => void }) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const start = () => {
    clearTimeout(timer.current);
    haptic('light');
    setHolding(true);
    timer.current = setTimeout(() => {
      setHolding(false);
      haptic('medium');
      onConfirm();
    }, HOLD_MS);
  };
  const stop = () => {
    clearTimeout(timer.current);
    setHolding(false);
  };

  return (
    <button
      type="button"
      aria-label={`${label}. Press and hold for one second.`}
      onPointerDown={(e) => e.button === 0 && start()}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onBlur={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        if (!e.repeat) start();
      }}
      onKeyUp={stop}
      // Screen readers press without holding; they ask in words instead.
      onClick={(e) => {
        if (e.detail === 0 && !holding && window.confirm(`${label}?`)) onConfirm();
      }}
      className="relative min-h-11 touch-manipulation select-none overflow-hidden rounded-xl bg-dangerSoft text-sm font-semibold text-danger [-webkit-touch-callout:none]"
    >
      <span
        aria-hidden
        className="absolute inset-0 origin-left bg-danger"
        style={{
          transform: `scaleX(${holding ? 1 : 0})`,
          // The fill is a clock, so it runs evenly; letting go springs it back.
          transition: holding ? `transform ${HOLD_MS}ms linear` : 'transform 500ms var(--spring)',
        }}
      />
      <span className="relative">{holding ? 'Keep holding' : label}</span>
    </button>
  );
}

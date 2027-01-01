'use client';

import { haptic } from '@/lib/haptics';

/** An on/off switch. The knob stretches while pressed and settles round on the other side. */
export function Toggle({
  checked,
  onChange,
  required,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="group flex min-h-11 cursor-pointer items-center gap-3 text-sm text-inkMuted">
      <span className="relative h-[31px] w-[51px] shrink-0">
        <input
          type="checkbox"
          role="switch"
          required={required}
          checked={checked}
          onChange={(e) => {
            haptic('light');
            onChange(e.target.checked);
          }}
          className="peer absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-full bg-ink/20 transition-colors checked:bg-petrol focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-petrol"
        />
        <span className="pointer-events-none absolute left-0.5 top-0.5 transition-transform duration-500 peer-checked:translate-x-5">
          <span
            className={`block h-[27px] w-[27px] rounded-full bg-white shadow-sm transition-transform duration-500 group-active:scale-x-[1.25] group-active:scale-y-90 ${
              checked ? 'origin-right' : 'origin-left'
            }`}
          />
        </span>
      </span>
      <span>{children}</span>
    </label>
  );
}

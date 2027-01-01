'use client';

import { useState } from 'react';
import { day, num, plural } from '@/lib/format';
import type { DayVisits } from '@/lib/types';

/** Visits per day as bars. The line above names the day under the pointer. */
export function VisitsChart({ days }: { days: DayVisits[] }) {
  const [picked, setPicked] = useState<number | null>(null);
  const top = Math.max(1, ...days.map((d) => d.visits));
  const total = days.reduce((n, d) => n + d.visits, 0);
  const shown = picked === null ? null : days[picked];

  return (
    <figure className="mt-3">
      <figcaption className="text-sm text-inkMuted">
        <span className="mr-1.5 text-2xl font-bold tracking-tight text-ink">
          {num(shown ? shown.visits : total)}
        </span>
        {shown ? `on ${day(shown.date)}` : 'in 30 days'}
      </figcaption>
      <div
        aria-hidden
        onPointerLeave={() => setPicked(null)}
        className="mt-3 flex h-32 border-b border-borderStrong"
      >
        {days.map((d, i) => (
          <div
            key={d.date}
            onPointerEnter={() => setPicked(i)}
            onPointerDown={() => setPicked(i)}
            className="flex h-full flex-1 items-end px-px"
          >
            <div
              className={`w-full rounded-t ${
                picked === null || picked === i ? 'bg-petrol' : 'bg-petrol/40'
              }`}
              style={{ height: d.visits ? `max(3px, ${(d.visits / top) * 100}%)` : 0 }}
            />
          </div>
        ))}
      </div>
      <div aria-hidden className="mt-1.5 flex justify-between text-xs text-inkMuted">
        <span>{day(days[0].date)}</span>
        <span>{top > 1 ? `Busiest day: ${num(top)}` : ''}</span>
        <span>Today</span>
      </div>
      <ul className="sr-only">
        {days
          .filter((d) => d.visits)
          .map((d) => (
            <li key={d.date}>
              {day(d.date)}: {plural(d.visits, 'visit')}
            </li>
          ))}
      </ul>
    </figure>
  );
}

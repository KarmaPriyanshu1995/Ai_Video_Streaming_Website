'use client';

import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { MagneticLink } from './Magnetic';

// The same limits and split as the API: see apps/api/src/promptPacks.js and routes/payments.js.
const LOWEST = 29;
const HIGHEST = 999;
const CREATOR_SHARE = 0.8;

const rupees = (value: number) => `₹${Math.round(value).toLocaleString('en-IN')}`;

/** The closing offer: a price the visitor can move, and what reaches them from it. */
export function Sell({ startHref }: { startHref: string }) {
  const [price, setPrice] = useState(199);
  const filled = ((price - LOWEST) / (HIGHEST - LOWEST)) * 100;

  return (
    <section lang="hi-Latn" className="relative overflow-hidden py-24 lg:py-32">
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_0%_100%,rgb(var(--accent)/0.2),transparent_60%)]" />
      <div className="wrap relative grid gap-16 lg:grid-cols-2 lg:gap-24">
        <div>
          <h2 data-rise className="font-display text-hero">Daam aap rakho.</h2>
          <p className="mt-8 max-w-[36ch] text-lead text-muted">
            Video daalo, uska prompt daalo, daam likho. Har sale ka 80% aapka. Prompt ke maalik aap hi rehte ho, isliye ek prompt baar baar bik sakta hai.
          </p>
          <div className="mt-12">
            <MagneticLink href={startHref}>
              Apna prompt becho
              <ArrowRight data-arrow className="h-4 w-4" aria-hidden />
            </MagneticLink>
          </div>
        </div>

        <div className="self-end">
          <div className="flex items-baseline justify-between gap-4">
            <label htmlFor="price" className="text-body">Aapke prompt ka daam</label>
            <output htmlFor="price" className="font-display text-title tabular-nums">{rupees(price)}</output>
          </div>
          <input
            id="price"
            type="range"
            min={LOWEST}
            max={HIGHEST}
            step={10}
            value={price}
            onChange={(e) => setPrice(Number(e.target.value))}
            aria-valuetext={`${rupees(price)}, aapko ${rupees(price * CREATOR_SHARE)}`}
            className="slider mt-4 w-full"
            style={{ '--filled': `${filled}%` } as React.CSSProperties}
          />
          <dl className="mt-12 border-t border-line">
            <div className="flex items-end justify-between gap-4 border-b border-line py-6">
              <dt className="text-body">Ek sale par aapke</dt>
              <dd className="font-display text-section tabular-nums text-accent">{rupees(price * CREATOR_SHARE)}</dd>
            </div>
            <div className="flex items-end justify-between gap-4 border-b border-line py-6">
              <dt className="text-body">100 sale par aapke</dt>
              <dd className="font-display text-section tabular-nums">{rupees(price * CREATOR_SHARE * 100)}</dd>
            </div>
          </dl>
          <p className="mt-4 text-ui text-muted">
            Ye sirf hisaab hai, kamai ka vaada nahi. Kitne prompt bikenge, ye aapke video par hai.
          </p>
        </div>
      </div>
    </section>
  );
}

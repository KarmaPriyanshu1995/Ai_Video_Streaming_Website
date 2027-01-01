'use client';

import { useState } from 'react';
import Link from 'next/link';
import { NumberMorph } from '@/components/motion/NumberMorph';

const rupees = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

const STEPS = [
  ['Upload your video', 'Landscape or vertical. People watch it here first.'],
  ['Add its prompt and a price', 'Anything from ₹29 to ₹999, or give it away free.'],
  ['Get paid by UPI', 'You keep 80% of every sale. One prompt can sell many times.'],
];

export function Sell({ href }: { href: string }) {
  const [price, setPrice] = useState(199);
  const earn = price * 0.8;

  return (
    <section className="mt-16 bg-ink text-white sm:mt-24">
      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:gap-20 lg:py-20">
        <div>
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Sell the prompts you already have</h2>
          <ol className="mt-8 space-y-6">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="flex gap-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-sm font-bold">
                  {i + 1}
                </span>
                <div>
                  <h3 className="text-lg font-semibold">{title}</h3>
                  <p className="mt-0.5 text-base text-white/70">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="self-center rounded-2xl bg-white p-6 text-ink sm:p-8">
          <div className="flex items-baseline justify-between gap-4">
            <label htmlFor="price" className="text-base font-medium">
              Your prompt’s price
            </label>
            <output htmlFor="price" className="text-2xl font-bold tabular-nums">
              <NumberMorph value={rupees(price)} />
            </output>
          </div>
          <input
            id="price"
            type="range"
            min={29}
            max={999}
            step={10}
            value={price}
            onChange={(e) => setPrice(Number(e.target.value))}
            className="mt-4 h-6 w-full cursor-pointer accent-terracotta"
          />
          <dl className="mt-6 divide-y divide-stoneBorder border-y border-stoneBorder">
            {[
              ['You get per sale', earn],
              ['You get from 100 sales', earn * 100],
            ].map(([label, value]) => (
              <div key={label} className="flex items-baseline justify-between gap-4 py-4">
                <dt className="text-base text-inkMuted">{label}</dt>
                <dd className="text-xl font-bold tabular-nums"><NumberMorph value={rupees(Number(value))} /></dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm text-inkLight">An example, not a promise. Sales depend on your video.</p>
          <Link
            href={href}
            className="mt-6 block rounded-lg bg-terracotta px-6 py-3.5 text-center text-base font-semibold text-white transition-colors hover:bg-terracottaHover"
          >
            Start selling
          </Link>
        </div>
      </div>
    </section>
  );
}

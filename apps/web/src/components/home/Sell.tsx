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
    <section className="bg-sand">
      <div className="wrap grid gap-x-8 gap-y-14 py-16 sm:py-28 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <h2 className="text-4xl sm:text-5xl">Sell the prompts you already have</h2>
          <ol className="mt-8 border-t border-borderStrong">
            {STEPS.map(([title, text]) => (
              <li key={title} className="border-b border-stoneBorder py-5">
                <h3 className="text-xl">{title}</h3>
                <p className="mt-1 text-base text-inkMuted">{text}</p>
              </li>
            ))}
          </ol>
        </div>

        <div className="lg:col-span-6 lg:col-start-7">
          <div className="flex items-baseline justify-between gap-4">
            <label htmlFor="price" className="text-lg font-semibold">
              If your prompt costs
            </label>
            <output htmlFor="price" className="font-display text-3xl font-bold">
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
            className="mt-3 h-11 w-full cursor-pointer accent-accent"
          />
          <dl className="mt-6 border-t-2 border-ink">
            <div className="flex items-baseline justify-between gap-4 border-b border-borderStrong py-5">
              <dt className="text-lg text-inkMuted">You keep from one sale</dt>
              <dd className="font-display text-3xl font-bold">
                <NumberMorph value={rupees(earn)} />
              </dd>
            </div>
            <div className="py-5 sm:flex sm:items-end sm:justify-between sm:gap-4">
              <dt className="text-lg text-inkMuted">You keep from 100 sales</dt>
              <dd className="font-display text-[clamp(72px,20vw,128px)] font-bold leading-[0.9] tracking-[-0.02em]">
                <NumberMorph value={rupees(earn * 100)} />
              </dd>
            </div>
          </dl>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-4">
            <Link href={href} className="btn btn-accent px-6 py-3 text-lg">
              Start selling
            </Link>
            <p className="max-w-[30ch] text-sm text-inkMuted">An example, not a promise. Sales depend on your video.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

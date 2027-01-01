import Link from 'next/link';
import { CopyButton } from '@/components/CopyButton';
import { FREE_PROMPTS, WALL } from './samples';

const SAMPLE = FREE_PROMPTS[1];

/** What the site is for, in one screen, over a wall of our own posters. */
export function Hero({ sellHref }: { sellHref: string }) {
  return (
    <section className="relative isolate overflow-hidden bg-ink text-white">
      <div
        aria-hidden
        className="absolute inset-y-0 right-0 -z-10 grid w-full grid-cols-4 gap-2 opacity-80 sm:gap-3 md:w-[62%] md:opacity-100"
      >
        {WALL.map((column, i) => (
          <div key={i} className={`flex flex-col gap-2 sm:gap-3 ${i % 2 ? '-mt-28' : '-mt-8'}`}>
            {column.map((name) => (
              <img
                key={name}
                src={`/home/poster-${name}.webp`}
                alt=""
                width={400}
                height={600}
                decoding="async"
                className="h-auto w-full rounded-md"
              />
            ))}
          </div>
        ))}
      </div>
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-gradient-to-t from-ink from-50% via-ink/75 via-70% to-ink/10 md:bg-gradient-to-r md:from-ink md:from-40% md:via-ink/50 md:via-60% md:to-transparent"
      />
      <div className="mx-auto flex min-h-[560px] max-w-6xl flex-col justify-end px-4 pb-12 pt-52 sm:px-6 md:min-h-[600px] md:justify-center md:py-20">
        <h1 className="max-w-[13ch] text-[40px] font-extrabold leading-[1.08] tracking-tight sm:text-6xl sm:leading-[1.05]">
          Watch AI videos. Buy the prompts behind them.
        </h1>
        <p className="mt-5 max-w-md text-base leading-relaxed text-white/80 sm:text-lg">
          Found a video you like? Get the exact prompt that made it. Made one yourself? Sell its
          prompt and keep 80%.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/prompts"
            className="rounded-lg bg-terracotta px-5 py-3.5 text-base sm:px-6 font-semibold text-white transition-colors hover:bg-terracottaHover"
          >
            Explore prompts
          </Link>
          <Link
            href={sellHref}
            className="rounded-lg bg-white/15 px-5 py-3.5 text-base sm:px-6 font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/25"
          >
            Sell your prompt
          </Link>
        </div>
        <p className="mt-5 text-sm text-white/70">First episodes are free. No subscription.</p>
      </div>
      <div className="absolute bottom-10 right-[max(24px,calc(50vw-552px))] hidden w-[340px] rounded-xl bg-white p-4 text-ink shadow-2xl lg:block">
        <div className="flex items-center gap-3">
          <img src={SAMPLE.image} alt="" width={800} height={500} className="h-14 w-[88px] rounded-md object-cover" />
          <div>
            <p className="font-semibold leading-snug">{SAMPLE.title}</p>
            <p className="text-sm font-semibold text-petrol">Free prompt</p>
          </div>
        </div>
        <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-inkMuted">{SAMPLE.text}</p>
        <CopyButton
          text={SAMPLE.text}
          label="Copy prompt"
          done="Copied"
          className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-ink/85"
        />
      </div>
    </section>
  );
}

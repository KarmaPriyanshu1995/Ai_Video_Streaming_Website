'use client';

import { PointerEvent } from 'react';
import Link from 'next/link';
import { ArrowRight, Play } from 'lucide-react';
import type { SeriesItem, User } from '@/lib/api';
import { adManagerOpen } from '@/lib/features';
import { CoverImage } from '@/components/CoverImage';
import { LoadError } from '@/components/EmptyState';
import { LinkPending } from '@/components/LinkPending';
import { LoadingRegion, Skeleton } from '@/components/Skeleton';

const ROOMS = [
  { href: '/browse', name: 'Videos', text: 'AI se bani kahaniyan. Pehla episode hamesha free.' },
  { href: '/prompts', name: 'Prompts', text: 'Jo video pasand aaye, uska asli prompt kharido.' },
  { href: '/reels', name: 'Reels', text: 'Chhote videos, ek ke baad ek.' },
  { href: '/rewards', name: 'Rewards', text: 'Reels par like, share aur comment ke points.' },
  ...(adManagerOpen ? [{ href: '/ads', name: 'Ads', text: 'Apni dukaan ka ad, apne sheher me.' }] : []),
];

const CARD = 'w-[72vw] shrink-0 snap-start sm:w-[44vw] lg:w-[26vw]';

function tilt(e: PointerEvent<HTMLElement>) {
  if (e.pointerType !== 'mouse') return;
  const box = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--ry', `${((e.clientX - box.left) / box.width - 0.5) * 10}deg`);
  e.currentTarget.style.setProperty('--rx', `${((e.clientY - box.top) / box.height - 0.5) * -8}deg`);
}
function rest(e: PointerEvent<HTMLElement>) {
  e.currentTarget.style.setProperty('--ry', '0deg');
  e.currentTarget.style.setProperty('--rx', '0deg');
}

function Poster({ item, first }: { item: SeriesItem; first: boolean }) {
  return (
    <li className={CARD}>
      <Link href={`/series/${item.slug}`} className="group block [perspective:900px]" onPointerMove={tilt} onPointerLeave={rest}>
        <div className="relative aspect-[4/5] overflow-hidden rounded bg-raised transition-transform duration-500 ease-film [transform:rotateX(var(--rx,0deg))_rotateY(var(--ry,0deg))]">
          {/* Shows until the cover arrives, and instead of one that can't. */}
          <span aria-hidden className="absolute inset-0 flex items-center justify-center p-6 text-center font-display text-title text-surface/40">
            {item.title}
          </span>
          <CoverImage
            src={item.coverUrl}
            alt=""
            priority={first}
            sizes="(min-width: 1024px) 26vw, (min-width: 640px) 44vw, 72vw"
            className="relative duration-700 ease-film group-hover:scale-105"
          />
          <LinkPending />
          <span className="absolute bottom-4 right-4 flex h-12 w-12 translate-y-2 items-center justify-center rounded-full bg-accent text-ink opacity-0 transition duration-300 ease-film group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
            <Play className="h-4 w-4 fill-current" aria-hidden />
          </span>
        </div>
        <p className="label mt-4 text-muted">
          {item.genre}, {item.episodeCount || 0} {item.episodeCount === 1 ? 'episode' : 'episodes'}
        </p>
        <h3 className="mt-2 font-display text-title">
          <span className="link">{item.title}</span>
        </h3>
      </Link>
    </li>
  );
}

/** What is on right now, and the ways into the rest of the site. */
export function Now({
  series,
  loading,
  error,
  onRetry,
  watching,
  startHref,
}: {
  series: SeriesItem[];
  loading: boolean;
  error: string;
  onRetry: () => void;
  watching: NonNullable<User['continueWatching']>;
  startHref: string;
}) {
  return (
    <section lang="hi-Latn" className="py-24 lg:py-32">
      {watching.length > 0 && (
        <div className="wrap mb-24">
          <h2 className="font-display text-title">Jahan chhoda tha</h2>
          <ul className="mt-6 grid gap-4 md:grid-cols-3">
            {watching.slice(0, 3).map((seen, i) => (
              <li key={`${seen.episodeId}-${i}`}>
                <Link
                  href={`/series/${seen.seriesId?.slug || ''}`}
                  className="group flex items-center justify-between gap-4 rounded bg-panel p-6 transition-colors hover:bg-raised"
                >
                  <span className="min-w-0">
                    <span className="label block text-muted">
                      Season {seen.seasonNumber}, episode {seen.episodeNumber}
                    </span>
                    <span className="mt-2 block truncate font-display text-title">
                      {seen.seriesId?.title || 'Resume series'}
                    </span>
                  </span>
                  <Play className="h-6 w-6 shrink-0 text-accent transition-transform group-hover:translate-x-2" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="wrap flex flex-wrap items-end justify-between gap-6">
        <h2 data-rise className="font-display text-section">Abhi parde par</h2>
        {series.length > 0 && (
          <Link href="/browse" className="link group inline-flex items-center gap-2 py-2 text-ui font-semibold">
            Saare videos
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-2" aria-hidden />
          </Link>
        )}
      </div>

      {error ? (
        <div className="wrap mt-12">
          <LoadError message={error} onRetry={onRetry} />
        </div>
      ) : loading ? (
        <LoadingRegion label="Loading videos" className="wrap mt-12 flex gap-6 overflow-hidden">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className={CARD}>
              <Skeleton className="aspect-[4/5]" />
              <Skeleton className="mt-4 h-8 w-2/3" />
            </div>
          ))}
        </LoadingRegion>
      ) : series.length === 0 ? (
        <div className="wrap mt-12">
          <div className="grid items-end gap-8 border-y border-line py-16 md:grid-cols-[1fr_auto]">
            <p className="max-w-[20ch] font-display text-section text-muted">
              Parda khaali hai. <span className="text-surface">Pehla video aapka ho sakta hai.</span>
            </p>
            <Link href={startHref} className="btn btn-quiet">
              Pehla video daalo
              <ArrowRight data-arrow className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>
      ) : (
        <ul
          tabIndex={0}
          aria-label="Videos on now"
          className="mt-12 flex snap-x scroll-px-4 gap-6 overflow-x-auto px-4 pb-6 [scrollbar-width:none] md:scroll-px-8 md:px-8 lg:scroll-px-[max(48px,calc(50vw-672px))] lg:px-[max(48px,calc(50vw-672px))]"
        >
          {series.map((item, i) => (
            <Poster key={item._id} item={item} first={i === 0} />
          ))}
        </ul>
      )}

      <nav aria-label="Sections" className="wrap mt-24">
        <ul className="border-t border-line">
          {ROOMS.map(({ href, name, text }) => (
            <li key={href} className="border-b border-line">
              <Link
                href={href}
                className="group grid items-center gap-x-8 gap-y-2 py-6 transition-[padding,background-color] duration-500 ease-film hover:bg-panel md:grid-cols-[1fr_1fr_auto] md:py-8 md:hover:px-8"
              >
                <span className="font-display text-section transition-colors group-hover:text-accent">{name}</span>
                <span className="text-body text-muted">{text}</span>
                <ArrowRight
                  className="hidden h-8 w-8 text-accent opacity-0 transition duration-500 ease-film group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:opacity-100 md:block md:-translate-x-6"
                  aria-hidden
                />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </section>
  );
}

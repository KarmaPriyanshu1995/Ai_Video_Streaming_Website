'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Play } from 'lucide-react';
import { AdConfig, apiFetch, SeriesItem } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { AdSenseBanner } from '@/components/AdSenseBanner';
import { SeriesCard } from '@/components/SeriesCard';
import type { StorePack } from '@/components/PromptStore';
import { adManagerOpen } from '@/lib/features';
import { SITE_NAME } from '@/lib/site';
import { Faq } from './home/Faq';
import { Hero } from './home/Hero';
import { FreePromptCards, SaleCard } from './home/PromptCards';
import { Row } from './home/Row';
import { COMING_SOON } from './home/samples';
import { Sell } from './home/Sell';

/** The server sends null when it could not reach the API; the lists are then fetched here. */
export function HomeScreen({
  initialSeries,
  initialPacks,
}: {
  initialSeries: SeriesItem[] | null;
  initialPacks: StorePack[] | null;
}) {
  const { user } = useAuth();
  const [series, setSeries] = useState(initialSeries);
  const [packs, setPacks] = useState(initialPacks);
  const [adConfig, setAdConfig] = useState<AdConfig | null>(null);
  const sellHref = user ? '/creator' : '/auth?redirect=/creator';

  useEffect(() => {
    apiFetch<{ config: AdConfig }>('/api/unlocks/config')
      .then((res) => setAdConfig(res.config))
      .catch(() => {});
    if (!initialSeries) {
      apiFetch<{ series: SeriesItem[] }>('/api/series?limit=6')
        .then((res) => setSeries(res.series))
        .catch(() => {});
    }
    if (!initialPacks) {
      apiFetch<{ packs: StorePack[] }>('/api/prompts?limit=6')
        .then((res) => setPacks(res.packs))
        .catch(() => {});
    }
  }, [initialSeries, initialPacks]);

  const fewPacks = packs && packs.length < 3 ? packs : [];
  const watching = user?.continueWatching?.slice(0, 3) || [];

  return (
    <div className="pb-4">
      <Hero sellHref={sellHref} />

      {watching.length > 0 && (
        <Row title="Continue watching">
          {watching.map((cw, i) => (
            <Link
              key={`${cw.episodeId}-${i}`}
              href={`/series/${cw.seriesId?.slug || ''}`}
              className="flex items-center justify-between gap-4 rounded-2xl border border-stoneBorder bg-white p-4 hover:border-borderStrong"
            >
              <span className="min-w-0">
                <span className="block truncate text-lg font-semibold text-ink">
                  {cw.seriesId?.title || 'Resume series'}
                </span>
                <span className="text-sm text-inkMuted">
                  Season {cw.seasonNumber}, episode {cw.episodeNumber}
                </span>
              </span>
              <span className="shrink-0 rounded-full bg-ink p-2.5 text-white">
                <Play className="h-4 w-4 fill-current" aria-hidden />
              </span>
            </Link>
          ))}
        </Row>
      )}

      {packs && packs.length >= 3 && (
        <Row title="Prompts on sale" text="Watch the video first, then get its prompt." href="/prompts">
          {packs.map((pack) => (
            <SaleCard key={pack._id} pack={pack} />
          ))}
        </Row>
      )}

      {series && series.length > 0 && (
        <Row title="New videos" text="Original stories made with AI. First episodes are free." href="/browse">
          {series.map((item) => (
            <SeriesCard key={item._id} item={item} />
          ))}
        </Row>
      )}

      {/* Until three prompts are on sale they share a row with the free ones. */}
      <Row
        title={fewPacks.length > 0 ? 'Prompts to start with' : 'Try a prompt free'}
        text="Copy a free one into your AI video tool. No account needed."
        href="/prompts"
        linkLabel="Prompt store"
      >
        {fewPacks.map((pack) => (
          <SaleCard key={pack._id} pack={pack} />
        ))}
        <FreePromptCards count={3 - fewPacks.length} />
      </Row>

      {series?.length === 0 && (
        <section className="mx-auto mt-14 max-w-6xl px-4 sm:mt-20 sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">Coming soon</h2>
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            {COMING_SOON.map((show) => (
              <article key={show.title} className="flex overflow-hidden rounded-2xl border border-stoneBorder bg-white">
                <img
                  src={`/home/poster-${show.poster}.webp`}
                  alt=""
                  width={400}
                  height={600}
                  loading="lazy"
                  className="w-36 shrink-0 object-cover sm:w-44"
                />
                <div className="self-center p-5">
                  <p className="text-sm text-inkLight">{show.genre}</p>
                  <h3 className="mt-1 text-xl font-semibold text-ink">{show.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-inkMuted">{show.text}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {(adConfig?.adsensePublisherId || process.env.NEXT_PUBLIC_ADSENSE_CLIENT) && adConfig?.adsenseBannerSlotId && (
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <AdSenseBanner
            publisherId={adConfig.adsensePublisherId}
            slotId={adConfig.adsenseBannerSlotId}
          />
        </div>
      )}

      <Sell href={sellHref} />
      <Faq />

      {adManagerOpen && (
        <section className="mx-auto mt-16 flex max-w-6xl flex-col items-start justify-between gap-6 px-4 sm:px-6 md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-ink">Show your shop’s ad on {SITE_NAME}</h2>
            <p className="mt-1.5 text-base text-inkMuted">Packs start at ₹99. Pick your city or PIN code.</p>
          </div>
          <Link
            href="/ads"
            className="rounded-lg border border-borderStrong px-5 py-3 text-base font-semibold text-ink hover:bg-sand"
          >
            Open Ad Manager
          </Link>
        </section>
      )}
    </div>
  );
}

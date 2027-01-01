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
import { Anatomy } from './home/Anatomy';
import { ComingSoon } from './home/ComingSoon';
import { Faq } from './home/Faq';
import { Hero } from './home/Hero';
import { SaleCard } from './home/PromptCards';
import { Row } from './home/Row';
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

  const watching = user?.continueWatching?.slice(0, 3) || [];

  return (
    <div>
      <Hero sellHref={sellHref} />

      {watching.length > 0 && (
        <Row title="Continue watching">
          {watching.map((cw, i) => (
            <Link
              key={`${cw.episodeId}-${i}`}
              href={`/series/${cw.seriesId?.slug || ''}`}
              className="group flex items-center justify-between gap-4 border-t-2 border-ink py-4"
            >
              <span className="min-w-0">
                <span className="block truncate font-display text-xl font-bold group-hover:underline">
                  {cw.seriesId?.title || 'Resume series'}
                </span>
                <span className="text-sm text-inkMuted">
                  Season {cw.seasonNumber}, episode {cw.episodeNumber}
                </span>
              </span>
              <Play className="h-5 w-5 shrink-0 fill-current" aria-hidden />
            </Link>
          ))}
        </Row>
      )}

      {packs && packs.length > 0 && (
        <Row title="Prompts on sale" text="Watch the video first, then get its prompt." href="/prompts">
          {packs.map((pack) => (
            <SaleCard key={pack._id} pack={pack} alone={packs.length === 1} />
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

      {series?.length === 0 && <ComingSoon />}
      <Anatomy />

      {(adConfig?.adsensePublisherId || process.env.NEXT_PUBLIC_ADSENSE_CLIENT) && adConfig?.adsenseBannerSlotId && (
        <div className="wrap">
          <AdSenseBanner publisherId={adConfig.adsensePublisherId} slotId={adConfig.adsenseBannerSlotId} />
        </div>
      )}

      <Sell href={sellHref} />
      <Faq />

      {adManagerOpen && (
        <section className="wrap flex flex-col items-start justify-between gap-6 border-t border-stoneBorder py-12 md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl">Show your shop’s ad on {SITE_NAME}</h2>
            <p className="mt-1.5 text-base text-inkMuted">Packs start at ₹99. Pick your city or PIN code.</p>
          </div>
          <Link href="/ads" className="btn btn-line">
            Open Ad Manager
          </Link>
        </section>
      )}
    </div>
  );
}

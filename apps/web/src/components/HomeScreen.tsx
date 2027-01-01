'use client';

import { useEffect, useRef, useState } from 'react';
import { AdConfig, apiFetch, SeriesItem } from '@/lib/api';
import { FirstPage, usePagedList } from '@/lib/hooks';
import { useAuth } from '@/context/AuthContext';
import { AdSenseBanner } from '@/components/AdSenseBanner';
import { Hero } from '@/components/home/Hero';
import { Now } from '@/components/home/Now';
import { Sell } from '@/components/home/Sell';
import { Story } from '@/components/home/Story';

// The page's server half already knows the first series, so the page never jumps.
export function HomeScreen({ initial }: { initial: FirstPage<SeriesItem> | null }) {
  const { user } = useAuth();
  const list = usePagedList<SeriesItem>('/api/series?limit=9', 'series', null, initial);
  const [adConfig, setAdConfig] = useState<AdConfig | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const startHref = user ? '/creator' : '/auth?redirect=/creator';

  useEffect(() => {
    apiFetch<{ config: AdConfig }>('/api/unlocks/config')
      .then((res) => setAdConfig(res.config))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let gone = false;
    let stop: (() => void) | null = null;
    Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (gone || !root.current) return;
      gsap.registerPlugin(ScrollTrigger);
      const context = gsap.context(() => {
        gsap.to('[data-progress]', {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom bottom', scrub: 0.3 },
        });

        // The screen lights up on the way in, then the words are read out while it stays.
        gsap
          .timeline({ scrollTrigger: { trigger: '[data-screen-room]', start: 'top 80%', end: 'top top', scrub: 0.6 } })
          .from('[data-screen]', { scale: 0.72, ease: 'none' }, 0)
          .from('[data-screen]', { backgroundColor: 'rgb(39, 51, 53)', ease: 'power2.in' }, 0)
          .from('[data-glow]', { opacity: 0, ease: 'power2.in' }, 0);
        gsap.from('[data-word]', {
          opacity: 0.16,
          ease: 'none',
          stagger: 0.5,
          scrollTrigger: { trigger: '[data-screen-room]', start: 'top top', end: 'bottom 130%', scrub: 0.4 },
        });

        gsap.utils.toArray<HTMLElement>('[data-rise]').forEach((title) => {
          gsap.from(title, {
            clipPath: 'inset(0 0 100% 0)',
            y: 64,
            duration: 1.1,
            ease: 'power3.out',
            scrollTrigger: { trigger: title, start: 'top 88%' },
          });
        });
      }, root);
      stop = () => context.revert();
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, []);

  return (
    <div ref={root}>
      <div data-progress aria-hidden className="fixed inset-x-0 top-0 z-50 h-0.5 origin-left scale-x-0 bg-accent" />
      <Hero startHref={startHref} />
      <Story />
      <Now
        series={list.items}
        loading={list.loading}
        error={list.error}
        onRetry={list.reload}
        watching={user?.continueWatching || []}
        startHref={startHref}
      />
      {adConfig?.adsensePublisherId && adConfig.adsenseBannerSlotId && (
        <div className="wrap">
          <AdSenseBanner publisherId={adConfig.adsensePublisherId} slotId={adConfig.adsenseBannerSlotId} />
        </div>
      )}
      <Sell startHref={startHref} />
    </div>
  );
}

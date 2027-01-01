'use client';

import { useEffect } from 'react';
import { SITE_NAME } from '@/lib/site';

interface AdSenseBannerProps {
  publisherId?: string;
  slotId?: string;
  label?: string;
}

export function AdSenseBanner({
  publisherId,
  slotId,
  label = 'Sponsored Placement',
}: AdSenseBannerProps) {
  const client = publisherId || process.env.NEXT_PUBLIC_ADSENSE_CLIENT || '';

  useEffect(() => {
    if (!client || !slotId) return;
    try {
      const w = window as unknown as { adsbygoogle?: unknown[] };
      w.adsbygoogle = w.adsbygoogle || [];
      w.adsbygoogle.push({});
    } catch {
      // Ignore AdSense push error in local dev
    }
  }, [client, slotId]);

  if (client && slotId) {
    return (
      <div className="my-6 min-h-[152px] overflow-hidden rounded sm:min-h-[122px] border border-line bg-panel p-4 text-center">
        <p className="mb-2 text-label font-medium uppercase tracking-wider text-soft">
          Advertisement
        </p>
        <ins
          className="adsbygoogle block"
          style={{ display: 'block' }}
          data-ad-client={client}
          data-ad-slot={slotId}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      </div>
    );
  }

  return (
    <div className="my-6 flex min-h-[152px] flex-col items-center justify-between gap-4 rounded border border-line bg-raised/70 px-6 py-4 sm:min-h-[122px] sm:flex-row">
      <div>
        <span className="inline-block rounded bg-panel px-2 py-0 text-label font-semibold uppercase tracking-wider text-muted border border-line">
          {label}
        </span>
        <p className="mt-2 text-ui font-medium text-surface">
          Ad-Supported Free Streaming
        </p>
        <p className="text-label text-muted">
          Short creator-supporting sponsorships keep pilot episodes free for everyone.
        </p>
      </div>
      <div className="shrink-0 rounded border border-line bg-panel px-4 py-2 text-label font-semibold text-surface">
        {SITE_NAME} Partner Slot
      </div>
    </div>
  );
}

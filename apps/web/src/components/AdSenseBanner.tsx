'use client';

import { useEffect } from 'react';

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
      <div className="my-6 overflow-hidden rounded-xl border border-stoneBorder bg-white p-3 text-center">
        <p className="mb-1 text-[10px] font-medium uppercase tracking-wider text-inkLight">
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
    <div className="my-6 flex flex-col items-center justify-between gap-3 rounded-xl border border-dashed border-stoneBorder bg-sand/70 px-5 py-4 sm:flex-row">
      <div>
        <span className="inline-block rounded bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-inkMuted border border-stoneBorder">
          {label}
        </span>
        <p className="mt-1 text-sm font-medium text-ink">
          Google AdSense Display Slot (Ready for Publisher ID)
        </p>
        <p className="text-xs text-inkMuted">
          Configure your AdSense Publisher & Slot IDs in the Admin Panel to serve live ads here.
        </p>
      </div>
      <div className="shrink-0 rounded-lg border border-stoneBorder bg-white px-3 py-1.5 text-xs font-semibold text-petrol">
        728 × 90 Responsive
      </div>
    </div>
  );
}

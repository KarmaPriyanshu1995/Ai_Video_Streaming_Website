'use client';

import { useEffect } from 'react';

interface AdSenseBannerProps {
  publisherId?: string;
  slotId?: string;
}

export function AdSenseBanner({
  publisherId,
  slotId,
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
      <div className="my-6 min-h-[152px] overflow-hidden rounded-xl sm:min-h-[122px] border border-stoneBorder bg-white p-3 text-center">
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

  // No ad account yet: show nothing rather than an empty box.
  return null;
}

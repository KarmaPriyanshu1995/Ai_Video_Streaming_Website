'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { SITE_NAME } from '@/lib/site';

const CONSENT_KEY = 'storyloom_cookie_consent';

export function ConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(CONSENT_KEY);
    if (!saved) setVisible(true);
  }, []);

  if (!visible) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-3xl rounded-2xl border border-stoneBorder bg-white p-4 shadow-lg sm:flex sm:items-center sm:justify-between sm:gap-4">
      <p className="text-xs leading-relaxed text-inkMuted">
        {SITE_NAME} uses essential cookies for login and ad-unlock tracking. Read our{' '}
        <Link href="/legal/privacy" className="font-semibold text-petrol underline">
          Privacy Policy
        </Link>{' '}
        and{' '}
        <Link href="/legal/cookies-refund" className="font-semibold text-petrol underline">
          Cookie Policy
        </Link>
        .
      </p>
      <div className="mt-3 flex shrink-0 gap-2 sm:mt-0">
        <button
          onClick={() => {
            localStorage.setItem(CONSENT_KEY, 'essential');
            setVisible(false);
          }}
          className="min-h-11 rounded-xl border border-stoneBorder px-4 text-sm font-semibold text-inkMuted hover:bg-sand"
        >
          Essential Only
        </button>
        <button
          onClick={() => {
            localStorage.setItem(CONSENT_KEY, 'accepted');
            setVisible(false);
          }}
          className="min-h-11 rounded-xl bg-ink px-4 text-sm font-semibold text-white hover:bg-ink/90"
        >
          Accept All
        </button>
      </div>
    </div>
  );
}

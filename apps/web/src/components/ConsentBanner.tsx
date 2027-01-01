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
    <div className="fixed inset-x-0 bottom-0 z-50 border-t-2 border-ink bg-white px-4 py-4 pb-[max(16px,env(safe-area-inset-bottom))] sm:flex sm:items-center sm:justify-between sm:gap-8 sm:px-8">
      <p className="max-w-[80ch] text-sm text-inkMuted">
        {SITE_NAME} uses essential cookies for signing in and for episodes opened with an ad. Read our{' '}
        <Link href="/legal/privacy" className="font-semibold text-ink underline">
          Privacy Policy
        </Link>{' '}
        and{' '}
        <Link href="/legal/cookies-refund" className="font-semibold text-ink underline">
          Cookie Policy
        </Link>
        .
      </p>
      <div className="mt-3 flex shrink-0 gap-2 sm:mt-0">
        <button
          type="button"
          onClick={() => {
            localStorage.setItem(CONSENT_KEY, 'essential');
            setVisible(false);
          }}
          className="btn btn-line px-4 text-sm"
        >
          Essential Only
        </button>
        <button
          type="button"
          onClick={() => {
            localStorage.setItem(CONSENT_KEY, 'accepted');
            setVisible(false);
          }}
          className="btn px-4 text-sm"
        >
          Accept All
        </button>
      </div>
    </div>
  );
}

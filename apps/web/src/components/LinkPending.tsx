'use client';

import { useLinkStatus } from 'next/link';

/** Put inside a Link: dims it while the next page is on its way from the server. */
export function LinkPending() {
  const { pending } = useLinkStatus();
  return pending ? (
    <span role="status" aria-label="Opening" className="absolute inset-0 animate-pulse bg-white/60" />
  ) : null;
}

'use client';

import { useEffect } from 'react';
import { CheckCircle2, CircleAlert } from 'lucide-react';
import { haptic } from '@/lib/haptics';

export interface NoticeValue {
  tone: 'success' | 'error';
  text: string;
}

export const failed = (err: unknown, fallback: string): NoticeValue => ({
  tone: 'error',
  text: err instanceof Error ? err.message : fallback,
});

/** What came of the last thing the visitor did. */
export function Notice({ value, className = '' }: { value: NoticeValue | null; className?: string }) {
  const tone = value?.tone;
  const text = value?.text;

  useEffect(() => {
    if (text) haptic(tone === 'error' ? 'error' : 'medium');
  }, [tone, text]);

  if (!value) return null;
  const Icon = value.tone === 'error' ? CircleAlert : CheckCircle2;
  return (
    <p
      // A new message arrives like the first one did.
      key={value.text}
      role={value.tone === 'error' ? 'alert' : 'status'}
      className={`rise flex items-start gap-2.5 rounded-2xl px-4 py-3 text-sm font-medium ${
        value.tone === 'error' ? 'bg-red-50 text-red-800' : 'bg-petrol/10 text-petrol'
      } ${className}`}
    >
      <Icon className="mt-px h-[18px] w-[18px] shrink-0" aria-hidden />
      {value.text}
    </p>
  );
}

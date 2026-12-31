'use client';

import Link from 'next/link';
import { ArrowLeft, Film, Sparkles } from 'lucide-react';
import { SeriesItem } from '@/lib/api';
import { usePagedList } from '@/lib/hooks';
import type { StudioPageData, StudioProfile } from '@/lib/server';
import { EmptyState, LoadError, LoadMoreButton } from '@/components/EmptyState';
import { SeriesCard } from '@/components/SeriesCard';
import { CARD_GRID } from '@/components/Skeleton';

export function StudioView({ id, initial }: { id: string; initial: StudioPageData }) {
  const list = usePagedList<SeriesItem>(
    `/api/series/creator/${id}/public`,
    'series',
    null,
    { items: initial.series, pagination: initial.pagination }
  );
  const creator = (list.response?.creator as StudioProfile | undefined) || initial.creator;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link
        href="/browse"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-inkMuted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Browse
      </Link>

      <div className="mt-5 rounded-2xl border border-stoneBorder bg-white p-6 sm:p-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-petrol/10 px-3 py-1 text-xs font-semibold text-petrol">
          <Sparkles className="h-3.5 w-3.5" />
          AI Creator Studio
        </span>
        <h1 className="mt-3 font-serif text-3xl font-semibold text-ink">
          {creator.creatorChannelName || creator.name}
        </h1>
        {creator.creatorBio && (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-inkMuted">
            {creator.creatorBio}
          </p>
        )}
      </div>

      <h2 className="mt-8 font-serif text-2xl font-semibold text-ink">
        Published Series ({list.total})
      </h2>
      <div className="mt-4">
        {list.items.length === 0 ? (
          <EmptyState
            icon={Film}
            title="No series published yet"
            text="This studio is still working on its first series. Check back soon."
            action={{ label: 'Browse other series', href: '/browse' }}
          />
        ) : (
          <div className={CARD_GRID}>
            {list.items.map((s) => (
              <SeriesCard key={s._id} item={s} />
            ))}
          </div>
        )}
        {list.error && (
          <div className="mt-6">
            <LoadError message={list.error} onRetry={list.loadMore} />
          </div>
        )}
        {list.hasMore && <LoadMoreButton loading={list.loadingMore} onClick={list.loadMore} />}
      </div>
    </div>
  );
}

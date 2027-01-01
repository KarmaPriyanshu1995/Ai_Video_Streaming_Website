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
    <div className="wrap py-12">
      <Link
        href="/browse"
        className="inline-flex items-center gap-2 text-ui font-medium text-muted hover:text-surface"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Browse
      </Link>

      <div className="mt-6 rounded border border-line bg-panel p-6 sm:p-8">
        <span className="inline-flex items-center gap-2 rounded bg-surface/10 px-4 py-2 text-label font-semibold text-surface">
          <Sparkles className="h-3.5 w-3.5" />
          AI Creator Studio
        </span>
        <h1 className="mt-4 font-display text-section font-semibold text-surface">
          {creator.creatorChannelName || creator.name}
        </h1>
        {creator.creatorBio && (
          <p className="mt-2 max-w-2xl text-ui leading-relaxed text-muted">
            {creator.creatorBio}
          </p>
        )}
      </div>

      <h2 className="mt-8 font-display text-title font-semibold text-surface">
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

'use client';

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
    <div className="wrap pb-20 pt-10 sm:pb-28 sm:pt-14">
      <h1 className="text-4xl sm:text-5xl">{creator.creatorChannelName || creator.name}</h1>
      {creator.creatorBio && <p className="mt-3 max-w-[60ch] text-lg text-inkMuted">{creator.creatorBio}</p>}
      <h2 className="mt-10 border-t-2 border-ink pt-4 text-2xl">
        {list.total} series to watch
      </h2>
      <div className="mt-6">
        {list.items.length === 0 ? (
          <EmptyState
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

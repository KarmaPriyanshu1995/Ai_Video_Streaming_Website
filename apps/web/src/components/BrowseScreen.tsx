'use client';

import { useMemo, useState } from 'react';
import { Film, Search } from 'lucide-react';
import { SeriesItem } from '@/lib/api';
import { FirstPage, useDebounced, usePagedList } from '@/lib/hooks';
import { EmptyState, LoadError, LoadMoreButton } from '@/components/EmptyState';
import { SeriesCard } from '@/components/SeriesCard';
import { UnlockPreviewStrip } from '@/components/UnlockPreviewStrip';
import { CARD_GRID, CardGridSkeleton } from '@/components/Skeleton';

const GENRES = [
  'All',
  'Mystery',
  'Drama',
  'Folklore',
  'Thriller',
  'Sci-Fi',
  'Comedy',
  'Romance',
  'Documentary',
];

export function BrowseScreen({ initial }: { initial: FirstPage<SeriesItem> | null }) {
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'views' | 'title'>('featured');
  const settledQuery = useDebounced(searchQuery.trim());

  const path = useMemo(() => {
    const params = new URLSearchParams({ limit: '12', sort: sortBy });
    if (selectedGenre !== 'All') params.set('genre', selectedGenre);
    if (settledQuery) params.set('q', settledQuery);
    return `/api/series?${params}`;
  }, [selectedGenre, settledQuery, sortBy]);
  const list = usePagedList<SeriesItem>(path, 'series', null, initial);

  return (
    <div className="wrap py-12">
      <div className="border-b border-line pb-6">
        <span className="text-label font-semibold uppercase tracking-wider text-accent">
          Full Catalog
        </span>
        <h1 className="mt-2 font-display text-section font-semibold text-surface">
          All AI Video Webseries
        </h1>
        <p className="mt-2 text-ui text-muted">
          Browse every published series across genres—pilot episodes are always free.
        </p>
      </div>

      {/* Filter, Search & Sort Controls */}
      <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {GENRES.map((genre) => (
            <button
              key={genre}
              onClick={() => setSelectedGenre(genre)}
              className={`rounded px-4 py-2 text-ui font-medium transition-colors ${
                selectedGenre === genre
                  ? 'bg-surface text-ink'
                  : 'border border-line bg-panel text-muted hover:bg-raised hover:text-surface'
              }`}
            >
              {genre}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-soft" />
            <input
              type="search"
              aria-label="Search webseries"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title or story..."
              className="w-full rounded border border-line bg-panel py-2 pl-8 pr-4 text-ui text-surface placeholder:text-soft focus:border-accent focus:outline-none"
            />
          </div>

          <select
            aria-label="Sort webseries"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'featured' | 'views' | 'title')}
            className="rounded border border-line bg-panel px-4 py-2 text-ui font-medium text-surface focus:border-accent focus:outline-none"
          >
            <option value="featured">Sort: Featured</option>
            <option value="views">Sort: Most Viewed</option>
            <option value="title">Sort: A–Z</option>
          </select>
        </div>
      </div>

      {/* Catalog Grid */}
      <div className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-label font-medium text-soft">
            {list.loading ? 'Loading...' : `Showing ${list.items.length} of ${list.total} webseries`}
          </p>
        </div>

        {list.error ? (
          <LoadError message={list.error} onRetry={list.reload} />
        ) : list.loading ? (
          <CardGridSkeleton label="Loading webseries" />
        ) : list.items.length === 0 ? (
          <EmptyState
            icon={Film}
            title="No webseries match your filters"
            text="Try selecting “All” genres or clearing your search."
            action={{
              label: 'Clear filters',
              onClick: () => {
                setSearchQuery('');
                setSelectedGenre('All');
              },
            }}
          />
        ) : (
          <div className={CARD_GRID}>
            {list.items.map((item) => (
              <SeriesCard key={item._id} item={item} />
            ))}
          </div>
        )}
        {list.hasMore && !list.loading && (
          <LoadMoreButton loading={list.loadingMore} onClick={list.loadMore} />
        )}
      </div>
      <UnlockPreviewStrip />
    </div>
  );
}

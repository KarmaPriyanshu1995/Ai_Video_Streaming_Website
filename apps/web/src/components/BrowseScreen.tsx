'use client';

import { useMemo, useState } from 'react';
import { ArrowUpDown, ChevronDown, Film, Search } from 'lucide-react';
import { SeriesItem } from '@/lib/api';
import { FirstPage, useDebounced, usePagedList } from '@/lib/hooks';
import { EmptyState, LoadError, LoadMoreButton } from '@/components/EmptyState';
import { Menu } from '@/components/motion/Menu';
import { SearchMorph } from '@/components/motion/SearchMorph';
import { SeriesCard } from '@/components/SeriesCard';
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

const SORTS = [
  { value: 'featured', label: 'Featured' },
  { value: 'views', label: 'Most viewed' },
  { value: 'title', label: 'A to Z' },
] as const;
type Sort = (typeof SORTS)[number]['value'];

export function BrowseScreen({ initial }: { initial: FirstPage<SeriesItem> | null }) {
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<Sort>('featured');
  const settledQuery = useDebounced(searchQuery.trim());

  const path = useMemo(() => {
    const params = new URLSearchParams({ limit: '12', sort: sortBy });
    if (selectedGenre !== 'All') params.set('genre', selectedGenre);
    if (settledQuery) params.set('q', settledQuery);
    return `/api/series?${params}`;
  }, [selectedGenre, settledQuery, sortBy]);
  const list = usePagedList<SeriesItem>(path, 'series', null, initial);

  const genres = GENRES.map((genre) => (
    <button
      key={genre}
      type="button"
      aria-pressed={selectedGenre === genre}
      onClick={() => setSelectedGenre(genre)}
      className={`h-11 shrink-0 rounded-full px-4 text-sm font-medium transition-colors ${
        selectedGenre === genre
          ? 'bg-ink text-white'
          : 'border border-stoneBorder bg-white text-inkMuted hover:bg-sand hover:text-ink'
      }`}
    >
      {genre}
    </button>
  ));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="border-b border-stoneBorder pb-6">
        <h1 className="font-serif text-3xl font-semibold text-ink sm:text-4xl">
          All videos
        </h1>
        <p className="mt-2 text-sm text-inkMuted">
          Original stories made with AI. First episodes are always free.
        </p>
      </div>

      {/* Filter, Search & Sort Controls */}
      <div className="mt-6 lg:hidden">
        <SearchMorph
          label="Search videos"
          placeholder="Search title or story"
          value={searchQuery}
          onChange={setSearchQuery}
          tabsLabel="Show genres"
        >
          <div className="-ml-4 flex gap-2 overflow-x-auto overscroll-x-contain pl-4 pr-2 [scrollbar-width:none]">
            {genres}
          </div>
        </SearchMorph>
      </div>
      <div className="mt-6 hidden items-center justify-between gap-4 lg:flex">
        <div className="flex flex-wrap items-center gap-2">{genres}</div>
        <div className="relative w-64 shrink-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-inkLight" />
          <input
            type="search"
            aria-label="Search videos"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search title or story"
            className="h-11 w-full rounded-full border border-stoneBorder bg-white pl-9 pr-3 text-sm text-ink placeholder:text-inkLight focus:border-ink focus:outline-none"
          />
        </div>
      </div>

      {/* Catalog Grid */}
      <div className="mt-5">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm text-inkLight">
            {list.loading ? 'Loading' : `${list.total} ${list.total === 1 ? 'video' : 'videos'}`}
          </p>
          <Menu
            label="Sort videos"
            value={sortBy}
            options={[...SORTS]}
            onChoose={setSortBy}
            className="-mr-2 flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-ink hover:bg-sand"
            trigger={
              <>
                <ArrowUpDown className="h-4 w-4 text-inkLight" aria-hidden />
                {SORTS.find((s) => s.value === sortBy)?.label}
                <ChevronDown className="h-4 w-4 text-inkLight" aria-hidden />
              </>
            }
          />
        </div>

        {list.error ? (
          <LoadError message={list.error} onRetry={list.reload} />
        ) : list.loading ? (
          <CardGridSkeleton label="Loading videos" />
        ) : list.items.length === 0 ? (
          <EmptyState
            icon={Film}
            title="No videos match"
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
    </div>
  );
}

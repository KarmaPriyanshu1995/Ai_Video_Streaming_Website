'use client';

import { useMemo, useState } from 'react';
import { ArrowUpDown, ChevronDown, Search } from 'lucide-react';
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
      className="tab"
    >
      {genre}
    </button>
  ));

  return (
    <div className="wrap pb-20 pt-10 sm:pb-28 sm:pt-14">
      <h1 className="text-4xl sm:text-5xl">All videos</h1>
      <p className="mt-2 text-lg text-inkMuted">Original stories made with AI. First episodes are always free.</p>

      {/* Filter, Search & Sort Controls */}
      <div className="mt-8 lg:hidden">
        <SearchMorph
          label="Search videos"
          placeholder="Search title or story"
          value={searchQuery}
          onChange={setSearchQuery}
          tabsLabel="Show genres"
        >
          <div className="-ml-4 flex gap-5 overflow-x-auto overscroll-x-contain pl-4 pr-2 [scrollbar-width:none]">
            {genres}
          </div>
        </SearchMorph>
      </div>
      <div className="mt-10 hidden items-end justify-between gap-8 border-b border-stoneBorder lg:flex">
        <div className="flex flex-wrap gap-6">{genres}</div>
        <div className="relative mb-2 w-64 shrink-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-inkLight" />
          <input
            type="search"
            aria-label="Search videos"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search title or story"
            className="field pl-9 text-sm"
          />
        </div>
      </div>

      {/* Catalog Grid */}
      <div className="mt-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-sans text-sm font-normal text-inkLight [font-variation-settings:normal]">
            {list.loading ? 'Loading' : `${list.total} ${list.total === 1 ? 'video' : 'videos'}`}
          </h2>
          <Menu
            label="Sort videos"
            value={sortBy}
            options={[...SORTS]}
            onChoose={setSortBy}
            className="-mr-2 flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-ink hover:bg-sand"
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

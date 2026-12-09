'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Eye, Film, Search } from 'lucide-react';
import { apiFetch, resolveMediaUrl, SeriesItem } from '@/lib/api';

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

export default function BrowseCatalogPage() {
  const [series, setSeries] = useState<SeriesItem[]>([]);
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'views' | 'title'>('featured');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setLoadError('');
      try {
        const params = new URLSearchParams();
        if (selectedGenre !== 'All') params.set('genre', selectedGenre);
        if (searchQuery.trim()) params.set('q', searchQuery.trim());
        const res = await apiFetch<{ series: SeriesItem[] }>(`/api/series?${params.toString()}`);
        if (active) setSeries(res.series);
      } catch (err) {
        if (active) setLoadError(err instanceof Error ? err.message : 'Failed to load catalog');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [selectedGenre, searchQuery]);

  const sortedSeries = useMemo(() => {
    const copy = [...series];
    if (sortBy === 'views') {
      return copy.sort((a, b) => (b.totalViews || 0) - (a.totalViews || 0));
    }
    if (sortBy === 'title') {
      return copy.sort((a, b) => a.title.localeCompare(b.title));
    }
    return copy;
  }, [series, sortBy]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="border-b border-stoneBorder pb-6">
        <span className="text-xs font-semibold uppercase tracking-wider text-terracotta">
          Full Catalog
        </span>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-ink sm:text-4xl">
          All AI Video Webseries
        </h1>
        <p className="mt-2 text-sm text-inkMuted">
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
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                selectedGenre === genre
                  ? 'bg-ink text-white'
                  : 'border border-stoneBorder bg-white text-inkMuted hover:bg-sand hover:text-ink'
              }`}
            >
              {genre}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-inkLight" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title or story..."
              className="w-full rounded-xl border border-stoneBorder bg-white py-2 pl-9 pr-3 text-sm text-ink placeholder:text-inkLight focus:border-terracotta focus:outline-none"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'featured' | 'views' | 'title')}
            className="rounded-xl border border-stoneBorder bg-white px-3 py-2 text-sm font-medium text-ink focus:border-terracotta focus:outline-none"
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
          <p className="text-xs font-medium text-inkLight">
            Showing {sortedSeries.length} {sortedSeries.length === 1 ? 'webseries' : 'webseries'}
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-80 animate-pulse rounded-2xl border border-stoneBorder bg-white"
              />
            ))}
          </div>
        ) : sortedSeries.length === 0 ? (
          <div className="rounded-2xl border border-stoneBorder bg-white p-12 text-center">
            <Film className="mx-auto h-10 w-10 text-inkLight" />
            <p className="mt-3 font-serif text-xl font-medium text-ink">
              No webseries match your filters
            </p>
            <p className="mt-1 text-sm text-inkMuted">
              Try selecting “All” genres or clearing your search query.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {sortedSeries.map((item) => (
              <Link
                key={item._id}
                href={`/series/${item.slug}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-stoneBorder bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-sand">
                  {item.coverUrl ? (
                    <img
                      src={resolveMediaUrl(item.coverUrl)}
                      alt={item.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : null}
                  <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-semibold text-ink shadow-xs">
                    {item.genre}
                  </span>
                  {item.aiToolUsed && (
                    <span className="absolute bottom-3 right-3 rounded-full bg-ink/85 px-2.5 py-0.5 text-[10px] font-medium text-white">
                      {item.aiToolUsed}
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <h2 className="font-serif text-xl font-semibold text-ink transition-colors group-hover:text-terracotta">
                      {item.title}
                    </h2>
                    <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-inkMuted">
                      {item.synopsis}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-stoneBorder pt-3 text-xs text-inkLight">
                    <span className="font-medium text-inkMuted">
                      {item.creatorId?.creatorChannelName || item.creatorId?.name}
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1">
                        <Eye className="h-3.5 w-3.5" />
                        {item.totalViews.toLocaleString()}
                      </span>
                      <span className="font-semibold text-petrol">
                        {item.episodeCount || 0} eps
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

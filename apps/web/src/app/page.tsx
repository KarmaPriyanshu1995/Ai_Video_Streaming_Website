'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Bookmark, Clapperboard, Eye, Film, Play, Search, Sparkles } from 'lucide-react';
import { AdConfig, apiFetch, resolveMediaUrl, SeriesItem } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { AdSenseBanner } from '@/components/AdSenseBanner';
import { UnlockPreviewStrip } from '@/components/UnlockPreviewStrip';

const GENRES = ['All', 'Mystery', 'Drama', 'Folklore', 'Thriller', 'Sci-Fi', 'Comedy', 'Vertical 9:16'];

export default function HomePage() {
  const router = useRouter();
  const { user, token, queuePendingAction, refreshUser } = useAuth();
  const isCreator = Boolean(user && (user.role === 'creator' || user.role === 'admin'));
  const [series, setSeries] = useState<SeriesItem[]>([]);
  const [adConfig, setAdConfig] = useState<AdConfig | null>(null);
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setLoadError('');
      try {
        const params = new URLSearchParams();
        if (selectedGenre !== 'All' && selectedGenre !== 'Vertical 9:16') {
          params.set('genre', selectedGenre);
        }
        if (searchQuery.trim()) params.set('q', searchQuery.trim());
        const [seriesRes, adRes] = await Promise.all([
          apiFetch<{ series: SeriesItem[] }>(`/api/series?${params.toString()}`),
          apiFetch<{ config: AdConfig }>('/api/unlocks/config').catch(() => ({ config: null })),
        ]);
        if (active) {
          const list =
            selectedGenre === 'Vertical 9:16'
              ? seriesRes.series.filter((s) => s.aspectRatio === '9:16')
              : seriesRes.series;
          setSeries(list);
          if (adRes.config) setAdConfig(adRes.config);
        }
      } catch (err) {
        if (active) {
          setLoadError(
            err instanceof Error
              ? err.message
              : 'Could not reach StoryLoom API. Make sure the backend server is running.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [selectedGenre, searchQuery, reloadTick]);

  const featured = series.find((s) => s.featured) || series[0];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {loadError && (
        <div className="mb-6 flex flex-col items-start justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800 sm:flex-row sm:items-center">
          <div>
            <p className="font-semibold">Unable to connect to StoryLoom API</p>
            <p className="text-xs text-red-700">{loadError}</p>
          </div>
          <button
            type="button"
            onClick={() => setReloadTick((t) => t + 1)}
            className="shrink-0 rounded-xl bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800"
          >
            Retry
          </button>
        </div>
      )}

      {/* Editorial Marketing Hero (Debate-Approved 320ms Staggered Entrance) */}
      <section className="animate-editorial-1 overflow-hidden rounded-2xl border border-stoneBorder bg-white shadow-xs">
        <div className="grid grid-cols-1 md:grid-cols-12 md:items-stretch">
          <div className="flex flex-col justify-center gap-6 p-6 sm:p-9 md:col-span-7">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-terracotta/10 px-3 py-1 text-xs font-semibold text-terracotta">
                  Serialized AI Cinema
                </span>
                <span className="rounded-full bg-sand px-3 py-1 text-xs font-medium text-inkMuted">
                  Pilot Episodes Free
                </span>
                {featured?.aiToolUsed && (
                  <span className="rounded-full border border-stoneBorder bg-alabaster px-3 py-1 text-xs font-medium text-petrol">
                    {featured.aiToolUsed}
                  </span>
                )}
              </div>

              <h1 className="mt-4 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-[42px] sm:leading-[1.12]">
                {featured ? featured.title : 'Original AI Webseries, Chapter by Chapter.'}
              </h1>

              <p className="mt-3 text-base leading-relaxed text-inkMuted">
                {featured
                  ? featured.synopsis
                  : 'No ₹199/mo paywall. Watch free with short creator-supporting ads or use your Daily Free Pass.'}
              </p>
              <p className="mt-2.5 text-xs font-medium text-inkLight">
                No subscription required • Watch free with short creator-supporting ads
              </p>
            </div>

            <div className="animate-editorial-2 flex flex-wrap items-center gap-3">
              {featured && (
                <>
                  <Link
                    href={`/series/${featured.slug}`}
                    className="inline-flex items-center gap-2 rounded-xl bg-terracotta px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-terracottaHover"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    Watch Episode 1 Free
                  </Link>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!token) {
                        queuePendingAction({
                          type: 'bookmark',
                          seriesId: featured._id,
                          returnTo: '/',
                        });
                        router.push('/auth');
                        return;
                      }
                      await apiFetch(`/api/series/${featured._id}/bookmark`, {
                        method: 'POST',
                        token,
                      });
                      await refreshUser();
                    }}
                    className="inline-flex items-center gap-2 rounded-xl border border-stoneBorder bg-alabaster px-4 py-3 text-sm font-semibold text-ink transition-colors hover:bg-sand"
                  >
                    <Bookmark className="h-4 w-4" />
                    {user?.bookmarks?.some((b) => b._id === featured._id)
                      ? 'Saved'
                      : 'Watchlist'}
                  </button>
                </>
              )}
              {isCreator ? (
                <Link
                  href="/creator"
                  className="inline-flex items-center gap-2 rounded-xl border border-stoneBorder bg-alabaster px-4 py-3 text-sm font-semibold text-petrol transition-colors hover:bg-sand"
                >
                  <Clapperboard className="h-4 w-4" />
                  Open Creator Studio
                </Link>
              ) : (
                <Link
                  href="/browse"
                  className="inline-flex items-center gap-2 rounded-xl border border-stoneBorder bg-alabaster px-4 py-3 text-sm font-semibold text-ink transition-colors hover:bg-sand"
                >
                  Browse All Series
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          </div>

          <div className="group relative h-[260px] overflow-hidden bg-sand sm:h-[320px] md:col-span-5 md:h-[360px]">
            {featured?.coverUrl ? (
              <>
                <img
                  src={resolveMediaUrl(featured.coverUrl)}
                  alt={featured.title}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between rounded-xl border border-stoneBorder bg-white/95 px-3.5 py-2 backdrop-blur-xs">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-terracotta">
                      {featured.genre} • Ep 1 Free
                    </p>
                    <p className="text-xs font-semibold text-ink">
                      {featured.creatorId?.creatorChannelName || featured.creatorId?.name}
                    </p>
                  </div>
                  <span className="rounded-lg bg-sand px-2.5 py-1 text-[11px] font-semibold text-inkMuted">
                    {featured.episodeCount || 0} Chapters
                  </span>
                </div>
              </>
            ) : (
              <div className="flex h-full items-center justify-center text-inkLight">
                <Film className="h-12 w-12" />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Interactive 3-Way Unlock Strip + 3s Live Preview */}
      <UnlockPreviewStrip />

      {/* Daylight Editorial Cinema Bento Grid */}
      <section className="mt-10 grid gap-4 md:grid-cols-12">
        <Link
          href="/browse"
          className="group rounded-2xl border border-stoneBorder bg-white p-6 transition-transform duration-300 hover:-translate-y-0.5 md:col-span-7"
        >
          <span className="inline-block rounded-full bg-terracottaSoft px-2.5 py-0.5 text-[11px] font-semibold text-terracotta">
            Zero-Login Episode 1
          </span>
          <h2 className="mt-3 font-serif text-2xl font-semibold tracking-tight text-ink">
            Press play in 1 tap—no signup wall
          </h2>
          <p className="mt-1.5 text-sm text-inkMuted">
            Every AI webseries opens with a free pilot episode in crisp 16:9 Cinema or 9:16
            Vertical Micro-Drama format.
          </p>
        </Link>

        <Link
          href="/reels"
          className="group rounded-2xl border border-stoneBorder bg-white p-6 transition-transform duration-300 hover:-translate-y-0.5 md:col-span-5"
        >
          <span className="inline-block rounded-full bg-amberSoft px-2.5 py-0.5 text-[11px] font-semibold text-amberReward">
            Reels + Scratch Cards
          </span>
          <h2 className="mt-3 font-serif text-xl font-semibold tracking-tight text-ink">
            Watch Reels, earn points &amp; scratch to win
          </h2>
          <p className="mt-1.5 text-sm text-inkMuted">
            Like, share &amp; comment on AI trailers to unlock brand coupons and Promo Coins.
          </p>
        </Link>

        <Link
          href="/rewards"
          className="group rounded-2xl border border-stoneBorder bg-sand p-6 transition-transform duration-300 hover:-translate-y-0.5 md:col-span-5"
        >
          <span className="inline-block rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-ink">
            3-Way Flexible Unlock
          </span>
          <h2 className="mt-3 font-serif text-xl font-semibold tracking-tight text-ink">
            Watch 1 ad, share with 1 friend, or use a pass
          </h2>
          <p className="mt-1.5 text-sm text-inkMuted">
            No forced monthly subscriptions—unlock chapters your way.
          </p>
        </Link>

        <Link
          href="/creator"
          className="group rounded-2xl border border-stoneBorder bg-white p-6 transition-transform duration-300 hover:-translate-y-0.5 md:col-span-7"
        >
          <span className="inline-block rounded-full bg-petrolSoft px-2.5 py-0.5 text-[11px] font-semibold text-petrol">
            Filmmaker Prompt Store • 80% Share
          </span>
          <h2 className="mt-3 font-serif text-2xl font-semibold tracking-tight text-ink">
            Sell your Director’s Prompt Notes alongside your series
          </h2>
          <p className="mt-1.5 text-sm text-inkMuted">
            Set your own price (₹29–₹999) for scene prompts, character seeds &amp; camera recipes.
          </p>
        </Link>
      </section>

      {/* Continue Watching Rail (for signed-in users) */}
      {user?.continueWatching && user.continueWatching.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 font-serif text-2xl font-semibold text-ink">Continue Watching</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {user.continueWatching.slice(0, 3).map((cw, idx) => (
              <Link
                key={`${cw.episodeId}-${idx}`}
                href={`/series/${cw.seriesId?.slug || ''}`}
                className="flex items-center justify-between rounded-2xl border border-stoneBorder bg-white p-4 hover:shadow-sm"
              >
                <div className="min-w-0 pr-3">
                  <p className="text-[11px] font-semibold uppercase text-terracotta">
                    S{cw.seasonNumber} • Ep {cw.episodeNumber}
                  </p>
                  <p className="mt-0.5 truncate font-serif text-lg font-semibold text-ink">
                    {cw.seriesId?.title || 'Resume Series'}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-terracotta/10 p-2 text-terracotta">
                  <Play className="h-4 w-4 fill-current" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* AdSense Display Banner */}
      <AdSenseBanner
        publisherId={adConfig?.adsensePublisherId}
        slotId={adConfig?.adsenseBannerSlotId}
      />

      {/* Filter & Search Bar */}
      <section className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {GENRES.map((genre) => (
            <button
              key={genre}
              onClick={() => setSelectedGenre(genre)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-all duration-150 ${
                selectedGenre === genre
                  ? 'bg-ink text-white shadow-xs'
                  : 'border border-stoneBorder bg-white text-inkMuted hover:bg-sand hover:text-ink'
              }`}
            >
              {genre}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-inkLight" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search webseries..."
            className="w-full rounded-xl border border-stoneBorder bg-white py-2 pl-9 pr-3 text-sm text-ink placeholder:text-inkLight focus:border-terracotta focus:outline-none"
          />
        </div>
      </section>

      {/* Series Catalog Grid */}
      <section className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Curated AI Webseries
            </h2>
            <span className="text-xs font-medium text-inkLight">
              {series.length} {series.length === 1 ? 'series' : 'series'} available
            </span>
          </div>
          <Link
            href="/browse"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stoneBorder bg-white px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-sand"
          >
            View All Webseries
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-80 animate-pulse rounded-2xl border border-stoneBorder bg-white"
              />
            ))}
          </div>
        ) : series.length === 0 ? (
          <div className="rounded-2xl border border-stoneBorder bg-white p-12 text-center">
            <p className="font-serif text-xl font-medium text-ink">No matching webseries found</p>
            <p className="mt-1 text-sm text-inkMuted">
              Try clearing your search or selecting another genre.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {series.map((item) => (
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
                    <h3 className="font-serif text-xl font-semibold text-ink transition-colors group-hover:text-terracotta">
                      {item.title}
                    </h3>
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
      </section>

      {/* Creator Studio Conversion Band */}
      <section className="mt-14 rounded-2xl border border-stoneBorder bg-white p-8 sm:p-10">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-petrol/10 px-3 py-1 text-xs font-semibold text-petrol">
              <Sparkles className="h-3.5 w-3.5" />
              For AI Storytellers & Filmmakers
            </div>
            <h2 className="mt-3 font-serif text-2xl font-semibold text-ink sm:text-3xl">
              Publish your AI video webseries & grow with ad-supported unlocks
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-inkMuted">
              Free series hosting • Real-time views &amp; ad-unlock analytics • Built for
              independent AI filmmakers.
            </p>
          </div>
          <Link
            href={isCreator ? '/creator' : user ? '/creator' : '/auth'}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-petrol px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-petrol/90"
          >
            {isCreator ? 'Open Creator Studio' : 'Become a Creator'}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Local Business & Brand Advertising Band — Phase 2 */}
      <section className="mt-6 rounded-2xl border border-stoneBorder/60 bg-gradient-to-br from-terracotta/5 via-alabaster to-alabaster p-8 sm:p-10">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-xl">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-sand px-3 py-1 text-xs font-semibold text-terracotta">
                For Local Businesses &amp; Brands
              </div>
              <span className="rounded-full bg-terracotta/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-terracotta">
                Phase 2
              </span>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700">
                Coming Soon
              </span>
            </div>
            <h2 className="mt-3 font-serif text-2xl font-semibold text-ink sm:text-3xl">
              Show your shop ad to 10,000 people for just ₹99
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-inkMuted">
              Simple packs (₹99 = 10,000 views • ₹249 = 25,000 views). Target your city or PIN code
              on StoryLoom Web &amp; App—no agency needed.
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            <span className="rounded-xl border border-stoneBorder bg-white px-5 py-3 text-sm font-semibold text-inkMuted">
              Notify me when live →
            </span>
            <p className="text-[11px] text-inkLight">Launching with Meta Ads integration</p>
          </div>
        </div>
      </section>
    </div>
  );
}

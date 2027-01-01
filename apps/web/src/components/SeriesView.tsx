'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bookmark, Flag, Lock, Plus } from 'lucide-react';
import Link from 'next/link';
import { AdConfig, ApiError, apiFetch, EpisodeItem, PromptPackItem, resolveMediaUrl, SeriesItem } from '@/lib/api';
import { episodeSlug, findEpisode, promptPath, videoPath } from '@/lib/paths';
import { PromptText } from '@/components/PromptText';
import { RefundNote } from '@/components/Refunds';
import { buyPromptPack } from '@/lib/razorpay';
import { useAuth } from '@/context/AuthContext';
import { LoadError } from '@/components/EmptyState';
import { SeriesSkeleton } from '@/components/Skeleton';
import { RewardedAdModal } from '@/components/RewardedAdModal';
import { AdSenseBanner } from '@/components/AdSenseBanner';
import { Menu } from '@/components/motion/Menu';
import { failed, Notice, NoticeValue } from '@/components/motion/Notice';
import { SharedPhoto } from '@/components/motion/SharedPhoto';
import { getPlayerAspectClass } from '@/components/AspectRatioSelector';

const REPORT_REASONS = [
  { value: 'inappropriate', label: 'Not appropriate' },
  { value: 'copyright', label: 'Copied from someone' },
  { value: 'misleading_ai', label: 'Misleading AI content' },
  { value: 'harassment', label: 'Harassment' },
  { value: 'spam', label: 'Spam' },
  { value: 'other', label: 'Something else' },
];

export interface SeriesViewData {
  series: SeriesItem;
  episodes: EpisodeItem[];
  seasons: number[];
  packs: PromptPackItem[];
}

/**
 * A series and its player. `initial` is what a signed-out visitor may see, already in the
 * page when it arrives; the browser then loads the visitor's own unlocks and the video link.
 */
export function SeriesView({
  slug,
  episode,
  initial,
}: {
  slug: string;
  /** From the address, such as "episode-2". Without it the first episode opens. */
  episode?: string;
  initial?: SeriesViewData;
}) {
  const firstEp = (initial && ((episode && findEpisode(initial.episodes, episode)) || initial.episodes[0])) || null;
  // The episode to stay on when the series is loaded again.
  const chosen = useRef(episode);
  const seasonShown = useRef(false);
  const router = useRouter();
  const { user, token, loading: authLoading, queuePendingAction, toggleBookmark } = useAuth();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playbackRate, setPlaybackRate] = useState(1);

  const [series, setSeries] = useState<SeriesItem | null>(initial?.series || null);
  const [episodes, setEpisodes] = useState<EpisodeItem[]>(initial?.episodes || []);
  const [seasons, setSeasons] = useState<number[]>(initial?.seasons || [1]);
  const [selectedSeason, setSelectedSeason] = useState<number>(firstEp?.seasonNumber || 1);
  const [activeEp, setActiveEp] = useState<EpisodeItem | null>(firstEp);
  const [adConfig, setAdConfig] = useState<AdConfig | null>(null);
  const [promptPacks, setPromptPacks] = useState<PromptPackItem[]>(initial?.packs || []);
  const [unlockingPackId, setUnlockingPackId] = useState<string | null>(null);
  const [unlockModalEp, setUnlockModalEp] = useState<EpisodeItem | null>(null);
  const [videoError, setVideoError] = useState(false);
  const [loading, setLoading] = useState(!initial);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState<NoticeValue | null>(null);

  // Loaded on its own, so buying a prompt doesn't restart the video.
  const loadPrompts = useCallback(
    async (seriesId: string) => {
      const res = await apiFetch<{ packs: PromptPackItem[] }>(`/api/prompts/series/${seriesId}`, {
        token,
      }).catch(() => null);
      if (res) setPromptPacks(res.packs);
    },
    [token],
  );

  // Only the first load shows the skeleton; after an unlock the page stays as it is.
  const loadSeries = useCallback(async () => {
    setLoadError('');
    try {
      const [detailRes, adRes] = await Promise.all([
        apiFetch<{ series: SeriesItem; episodes: EpisodeItem[]; seasons?: number[] }>(
          `/api/series/${encodeURIComponent(slug)}`,
          { token },
        ),
        apiFetch<{ config: AdConfig }>('/api/unlocks/config').catch(() => ({ config: null })),
      ]);
      setSeries(detailRes.series);
      setEpisodes(detailRes.episodes);
      const sList = detailRes.seasons && detailRes.seasons.length > 0 ? detailRes.seasons : [1];
      setSeasons(sList);
      if (adRes.config) setAdConfig(adRes.config);
      loadPrompts(detailRes.series._id);

      if (!chosen.current) {
        // Older links name the video as ?ep=, by its id or, in friend-unlock links, its number.
        const wanted = new URLSearchParams(window.location.search).get('ep');
        const linked = detailRes.episodes.find((e) => e._id === wanted || String(e.episodeNumber) === wanted);
        if (linked) chosen.current = episodeSlug(linked);
      }
      const current =
        (chosen.current && findEpisode(detailRes.episodes, chosen.current)) || detailRes.episodes[0] || null;
      setActiveEp(current);
      setSelectedSeason((prev) => {
        const season = seasonShown.current ? prev : current?.seasonNumber || 1;
        seasonShown.current = true;
        return sList.includes(season) ? season : sList[0];
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) setSeries(null);
      else setLoadError(err instanceof Error ? err.message : 'Could not load this series');
    } finally {
      setLoading(false);
    }
  }, [slug, token, loadPrompts]);

  useEffect(() => {
    if (!authLoading) loadSeries();
  }, [loadSeries, authLoading]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const shareToken = new URLSearchParams(window.location.search).get('share');
    if (!shareToken) return;
    let deviceHash = localStorage.getItem('storyloom_device_id') || '';
    if (!deviceHash) {
      deviceHash = Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem('storyloom_device_id', deviceHash);
    }
    apiFetch('/api/referrals/verify-click', {
      method: 'POST',
      token: token || undefined,
      body: JSON.stringify({ shareToken, deviceHash }),
    }).catch(() => {});
  }, [token]);

  const handleSelectEpisode = (ep: EpisodeItem) => {
    setVideoError(false);
    setActiveEp(ep);
    chosen.current = episodeSlug(ep);
    // The address follows the episode, so a refresh, a share or a sign-in comes back to it.
    if (series) window.history.replaceState(null, '', videoPath(series.slug, ep));
    if (!ep.isUnlocked) {
      setUnlockModalEp(ep);
    } else {
      apiFetch(`/api/episodes/${ep._id}/watch`, { token }).catch(() => {});
    }
  };

  if (loading) return <SeriesSkeleton />;

  if (loadError && !series) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <LoadError message={loadError} onRetry={loadSeries} />
      </div>
    );
  }

  if (!series) {
    return (
      <div className="wrap py-16">
        <h1 className="text-4xl">Series not found</h1>
        <Link href="/browse" className="link mt-4 inline-block">
          See all videos
        </Link>
      </div>
    );
  }

  const saved = user?.bookmarks?.some((b) => b._id === series._id);
  const studio = series.creatorId?.creatorChannelName || series.creatorId?.name;

  return (
    <div className="wrap pb-20 pt-6 sm:pb-28 sm:pt-8">
      <div className="grid grid-cols-1 gap-x-10 gap-y-10 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <div className="rounded-lg">
            <SharedPhoto
              id={`series:${series.slug}`}
              side="page"
              className={`relative overflow-hidden rounded-lg bg-sand ${
                activeEp?.isUnlocked ? '' : 'min-h-80'
              } ${getPlayerAspectClass(activeEp?.aspectRatio || series.aspectRatio)}`}
            >
              {activeEp && activeEp.isUnlocked ? (
                videoError || (loadError && !activeEp.videoUrl) ? (
                  <div role="alert" className="flex h-full flex-col items-start justify-end p-6 sm:p-10">
                    <p className="font-display text-2xl font-bold">The video did not load</p>
                    <button
                      type="button"
                      onClick={() => {
                        // Video links expire, so fetch a fresh one before trying again.
                        setVideoError(false);
                        loadSeries();
                      }}
                      className="btn mt-4"
                    >
                      Try again
                    </button>
                  </div>
                ) : !activeEp.videoUrl ? (
                  <img
                    src={resolveMediaUrl(activeEp.thumbnailUrl || series.coverUrl) || undefined}
                    alt={`${series.title}: ${activeEp.title}`}
                    className="h-full w-full bg-black object-contain"
                  />
                ) : (
                  <video
                    ref={videoRef}
                    key={activeEp._id}
                    controls
                    autoPlay
                    playsInline
                    poster={resolveMediaUrl(activeEp.thumbnailUrl || series.coverUrl) || undefined}
                    onError={() => setVideoError(true)}
                    className="h-full w-full bg-black object-contain"
                    src={resolveMediaUrl(activeEp.videoUrl)}
                  />
                )
              ) : (
                <div className="flex h-full flex-col items-start justify-end p-6 sm:p-10">
                  <Lock className="h-7 w-7 text-accent" aria-hidden />
                  <h2 className="mt-4 text-3xl sm:text-4xl">
                    {activeEp ? `Episode ${activeEp.episodeNumber}: ${activeEp.title}` : 'No episodes yet'}
                  </h2>
                  <p className="mt-2 max-w-[46ch] text-base text-inkMuted">
                    {activeEp
                      ? 'Watch a short ad or use your daily free pass to open this episode.'
                      : 'The creator is still working on the first episode.'}
                  </p>
                  {activeEp && (
                    <button type="button" onClick={() => setUnlockModalEp(activeEp)} className="btn btn-accent mt-5">
                      Unlock Episode {activeEp.episodeNumber}
                    </button>
                  )}
                </div>
              )}
            </SharedPhoto>
          </div>

          {activeEp?.isUnlocked && !videoError && (
            <div className="mt-2 flex gap-1 text-sm font-semibold">
              <button
                type="button"
                onClick={() => {
                  if (videoRef.current) videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 10);
                }}
                className="min-h-11 rounded-lg px-3 hover:bg-sand"
              >
                Back 10s
              </button>
              <button
                type="button"
                onClick={() => {
                  if (videoRef.current) videoRef.current.currentTime += 10;
                }}
                className="min-h-11 rounded-lg px-3 hover:bg-sand"
              >
                Forward 10s
              </button>
              <button
                type="button"
                onClick={() => {
                  const rates = [1, 1.25, 1.5, 2];
                  const next = rates[(rates.indexOf(playbackRate) + 1) % rates.length];
                  setPlaybackRate(next);
                  if (videoRef.current) videoRef.current.playbackRate = next;
                }}
                className="min-h-11 rounded-lg px-3 hover:bg-sand"
              >
                Speed {playbackRate}x
              </button>
            </div>
          )}

          <div className="mt-5">
            <h1 className="text-4xl sm:text-5xl">{series.title}</h1>
            {activeEp && (
              <p className="mt-2 text-lg font-semibold">
                Episode {activeEp.episodeNumber}: {activeEp.title}
              </p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-x-5 text-base text-inkMuted">
              {series.creatorId?._id && (
                <Link href={`/studios/${series.creatorId._id}`} className="link inline-flex min-h-11 items-center">
                  {studio}
                </Link>
              )}
              <span>{series.genre}</span>
              <span>{series.language}</span>
              {series.aiToolUsed && <span>Made with {series.aiToolUsed}</span>}
            </div>
            {activeEp?.description && <p className="mt-5 max-w-[65ch] text-base">{activeEp.description}</p>}
            <p className="mt-3 max-w-[65ch] text-base text-inkMuted">{series.synopsis}</p>
            <div className="mt-5 flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  if (!token) {
                    queuePendingAction({
                      type: 'bookmark',
                      seriesId: series._id,
                      returnTo: window.location.pathname,
                    });
                    router.push('/auth');
                    return;
                  }
                  setNotice(null);
                  await toggleBookmark(series).catch((err) => setNotice(failed(err, 'Could not save it')));
                }}
                className="btn btn-line px-4 text-sm"
              >
                <Bookmark className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} aria-hidden />
                {saved ? 'Saved' : 'Watchlist'}
              </button>
              <Menu
                label="Why are you reporting this?"
                options={REPORT_REASONS}
                onChoose={(reason) =>
                  apiFetch(`/api/series/${series._id}/report`, {
                    method: 'POST',
                    token,
                    body: JSON.stringify({ reason, episodeId: activeEp?._id }),
                  }).then(
                    () => setNotice({ tone: 'success', text: 'Report submitted. Our team will look at it.' }),
                    (err) => setNotice(failed(err, 'Could not send the report')),
                  )
                }
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-4 text-sm font-semibold text-inkMuted hover:bg-sand"
                trigger={
                  <>
                    <Flag className="h-4 w-4" aria-hidden />
                    Report
                  </>
                }
              />
            </div>
            <Notice value={notice} className="mt-4" />
            {promptPacks
              .filter((pack) => pack.episodeId === activeEp?._id)
              .map((pack) => (
                <section key={pack._id} className="mt-10 border-t-2 border-ink pt-5">
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <h2 className="text-2xl sm:text-3xl">The prompt behind this video</h2>
                      <Link href={promptPath(series.slug, activeEp!)} className="link mt-2 inline-block">
                        {pack.title}
                      </Link>
                    </div>
                    {!pack.unlocked && (
                      <button
                        type="button"
                        disabled={unlockingPackId === pack._id}
                        onClick={async () => {
                          if (!token) {
                            router.push(`/auth?redirect=${encodeURIComponent(window.location.pathname)}`);
                            return;
                          }
                          setUnlockingPackId(pack._id);
                          try {
                            if (pack.priceMinor === 0) {
                              await apiFetch(`/api/prompts/${pack._id}/unlock-coins`, {
                                method: 'POST',
                                token,
                              });
                            } else {
                              const paid = await buyPromptPack(pack, token, user);
                              if (!paid) return;
                            }
                            await loadPrompts(series._id);
                          } catch (err) {
                            setNotice(failed(err, 'Could not unlock the prompt pack'));
                          } finally {
                            setUnlockingPackId(null);
                          }
                        }}
                        className="btn btn-accent"
                      >
                        {unlockingPackId === pack._id
                          ? 'Please wait…'
                          : pack.priceMinor === 0
                            ? 'Get it free'
                            : `Buy prompt for ₹${(pack.priceMinor / 100).toFixed(0)}`}
                      </button>
                    )}
                  </div>
                  {pack.unlocked ? (
                    <PromptText prompt={pack} />
                  ) : (
                    <p className="script mt-4 max-w-[65ch] text-base text-inkMuted">{pack.previewText}</p>
                  )}
                  {!pack.unlocked && pack.priceMinor > 0 && <RefundNote className="mt-3" />}
                </section>
              ))}
            {series.behindThePrompt && (
              <details className="group mt-8 border-y border-stoneBorder">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between text-base font-semibold [&::-webkit-details-marker]:hidden">
                  How it was made
                  <Plus className="h-5 w-5 text-inkMuted transition-transform group-open:rotate-45" aria-hidden />
                </summary>
                <p className="max-w-[65ch] pb-5 text-base text-inkMuted">{series.behindThePrompt}</p>
              </details>
            )}
          </div>

          <AdSenseBanner publisherId={adConfig?.adsensePublisherId} slotId={adConfig?.adsenseBannerSlotId} />
        </div>

        {/* Episodes Sidebar with Season Dropdown */}
        <aside className="lg:col-span-4">
          <div className="flex items-center justify-between border-b-2 border-ink pb-3">
            <h2 className="text-2xl">Episodes</h2>
            {seasons.length > 1 && (
              <Menu
                label="Season"
                value={selectedSeason}
                options={seasons.map((n) => ({ value: n, label: `Season ${n}` }))}
                onChoose={setSelectedSeason}
                className="-mr-2 flex min-h-11 items-center gap-1 rounded-lg px-3 text-sm font-semibold text-ink hover:bg-sand"
              />
            )}
          </div>
          {episodes.length === 0 && (
            <p className="py-6 text-base text-inkMuted">
              The first episode is on its way. Save this series to your watchlist to find it again.
            </p>
          )}
          {episodes
            .filter((e) => (e.seasonNumber || 1) === selectedSeason)
            .map((ep) => {
              const isActive = activeEp?._id === ep._id;
              return (
                <Link
                  key={ep._id}
                  href={videoPath(series.slug, ep)}
                  prefetch={false}
                  aria-current={isActive ? 'true' : undefined}
                  onClick={(e) => {
                    // A new tab opens the episode's own page; a plain click changes the player here.
                    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                    e.preventDefault();
                    handleSelectEpisode(ep);
                  }}
                  className={`grid grid-cols-[2.5rem_1fr_auto] items-baseline gap-x-2 border-b border-stoneBorder py-4 transition-colors hover:bg-alabaster ${
                    isActive ? 'bg-alabaster' : ''
                  }`}
                >
                  <span className={`pl-2 font-display text-xl font-bold ${isActive ? 'text-accent' : 'text-inkLight'}`}>
                    {ep.episodeNumber}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-base font-semibold">{ep.title}</span>
                    {ep.description && (
                      <span className="mt-0.5 line-clamp-1 block text-sm text-inkMuted">{ep.description}</span>
                    )}
                  </span>
                  <span className="flex items-center gap-1 pr-2 text-sm text-inkMuted">
                    {ep.isUnlocked ? (
                      <span>{ep.accessType === 'free' ? 'Free' : 'Unlocked'}</span>
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5" aria-hidden />
                        Watch Ad
                      </>
                    )}
                  </span>
                </Link>
              );
            })}
        </aside>
      </div>

      {unlockModalEp && (
        <RewardedAdModal
          episode={unlockModalEp}
          token={token}
          adConfig={adConfig}
          onClose={() => setUnlockModalEp(null)}
          onRequireAuth={() => router.push(`/auth?redirect=${encodeURIComponent(window.location.pathname)}`)}
          onUnlocked={() => {
            setNotice({ tone: 'success', text: `Episode ${unlockModalEp.episodeNumber} is unlocked.` });
            loadSeries();
          }}
        />
      )}
    </div>
  );
}

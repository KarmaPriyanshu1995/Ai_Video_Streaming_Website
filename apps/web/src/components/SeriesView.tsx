'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Bookmark, CheckCircle2, Flag, Lock, Play, Sparkles } from 'lucide-react';
import Link from 'next/link';
import {
  AdConfig,
  ApiError,
  apiFetch,
  EpisodeItem,
  PromptPackItem,
  resolveMediaUrl,
  SeriesItem,
} from '@/lib/api';
import { episodeSlug, findEpisode, promptPath, videoPath } from '@/lib/paths';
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
  const firstEp =
    (initial && ((episode && findEpisode(initial.episodes, episode)) || initial.episodes[0])) || null;
  // The episode to stay on when the series is loaded again.
  const chosen = useRef(episode);
  const seasonShown = useRef(false);
  const router = useRouter();
  const { user, token, loading: authLoading, queuePendingAction, toggleBookmark } = useAuth();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [showPromptNote, setShowPromptNote] = useState(false);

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
    [token]
  );

  // Only the first load shows the skeleton; after an unlock the page stays as it is.
  const loadSeries = useCallback(async () => {
    setLoadError('');
    try {
      const [detailRes, adRes] = await Promise.all([
        apiFetch<{ series: SeriesItem; episodes: EpisodeItem[]; seasons?: number[] }>(
          `/api/series/${encodeURIComponent(slug)}`,
          { token }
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
        const linked = detailRes.episodes.find(
          (e) => e._id === wanted || String(e.episodeNumber) === wanted
        );
        if (linked) chosen.current = episodeSlug(linked);
      }
      const current =
        (chosen.current && findEpisode(detailRes.episodes, chosen.current)) ||
        detailRes.episodes[0] ||
        null;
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
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <LoadError message={loadError} onRetry={loadSeries} />
      </div>
    );
  }

  if (!series) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center sm:px-6">
        <h1 className="font-serif text-2xl font-semibold text-ink">Series not found</h1>
        <Link href="/" className="mt-4 inline-block text-sm font-semibold text-terracotta">
          ← Back to Browse
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-inkMuted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Webseries
      </Link>

      <div className="mt-2 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Video Player Area */}
        <div className="lg:col-span-8">
          <div className="rounded-2xl border border-stoneBorder bg-white">
            <SharedPhoto
              id={`series:${series.slug}`}
              side="page"
              className={`relative overflow-hidden rounded-t-[23px] bg-sand ${
                activeEp?.isUnlocked ? '' : 'min-h-72'
              } ${getPlayerAspectClass(
                activeEp?.aspectRatio || series.aspectRatio
              )}`}
            >
              {activeEp && activeEp.isUnlocked ? (
                videoError || (loadError && !activeEp.videoUrl) ? (
                  <div className="flex h-full flex-col items-center justify-center p-6 text-center bg-alabaster">
                    <p className="font-serif text-xl font-semibold text-ink">
                      Video failed to load
                    </p>
                    <button
                      onClick={() => {
                        // Video links expire, so fetch a fresh one before trying again.
                        setVideoError(false);
                        loadSeries();
                      }}
                      className="mt-4 rounded-xl bg-terracotta px-4 py-2 text-xs font-semibold text-white"
                    >
                      Retry Playback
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
                <div className="flex h-full flex-col items-center justify-center p-6 text-center bg-alabaster">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-terracotta/10 text-terracotta">
                    <Lock className="h-6 w-6" />
                  </div>
                  <h3 className="mt-4 font-serif text-2xl font-semibold text-ink">
                    {activeEp
                      ? `Episode ${activeEp.episodeNumber}: ${activeEp.title}`
                      : 'No episodes yet'}
                  </h3>
                  <p className="mt-1.5 max-w-md text-sm text-inkMuted">
                    {activeEp
                      ? 'Watch a short sponsored ad or use your daily free pass to unlock this episode instantly.'
                      : 'The creator is still working on the first episode.'}
                  </p>
                  {activeEp && (
                    <button
                      onClick={() => setUnlockModalEp(activeEp)}
                      className="mt-5 inline-flex items-center gap-2 rounded-xl bg-terracotta px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-terracottaHover"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      Unlock Episode {activeEp.episodeNumber}
                    </button>
                  )}
                </div>
              )}
            </SharedPhoto>

            {activeEp?.isUnlocked && !videoError && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stoneBorder bg-alabaster px-6 py-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (videoRef.current) {
                        videoRef.current.currentTime = Math.max(
                          0,
                          videoRef.current.currentTime - 10
                        );
                      }
                    }}
                    className="rounded-lg border border-stoneBorder bg-white px-2.5 py-1 font-semibold text-ink hover:bg-sand"
                  >
                    « 10s
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (videoRef.current) {
                        videoRef.current.currentTime += 10;
                      }
                    }}
                    className="rounded-lg border border-stoneBorder bg-white px-2.5 py-1 font-semibold text-ink hover:bg-sand"
                  >
                    10s »
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const rates = [1, 1.25, 1.5, 2];
                      const next = rates[(rates.indexOf(playbackRate) + 1) % rates.length];
                      setPlaybackRate(next);
                      if (videoRef.current) videoRef.current.playbackRate = next;
                    }}
                    className="rounded-lg border border-stoneBorder bg-white px-2.5 py-1 font-semibold text-petrol hover:bg-sand"
                  >
                    Speed: {playbackRate}x
                  </button>
                </div>

                {series.creatorId?._id && (
                  <Link
                    href={`/studios/${series.creatorId._id}`}
                    className="inline-flex min-h-11 items-center font-semibold text-petrol hover:underline"
                  >
                    Studio: {series.creatorId.creatorChannelName || series.creatorId.name} →
                  </Link>
                )}
              </div>
            )}

            <div className="p-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-terracotta/10 px-3 py-0.5 text-xs font-semibold text-terracotta">
                  {series.genre}
                </span>
                <span className="rounded-full bg-sand px-3 py-0.5 text-xs font-medium text-inkMuted">
                  {series.language}
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-inkLight">
                  <Sparkles className="h-3.5 w-3.5 text-petrol" />
                  {series.aiToolUsed}
                </span>
              </div>

              <h1 className="mt-3 font-serif text-3xl font-semibold text-ink">
                {series.title}
                {activeEp && (
                  <span className="mt-1 block font-sans text-sm font-semibold text-petrol">
                    Now Playing: Ep {activeEp.episodeNumber} — {activeEp.title}
                  </span>
                )}
              </h1>
              {activeEp?.description && (
                <p className="mt-3 text-sm leading-relaxed text-ink">{activeEp.description}</p>
              )}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm leading-relaxed text-inkMuted">{series.synopsis}</p>
                <div className="flex items-center gap-2">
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
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-stoneBorder bg-alabaster px-3.5 text-sm font-semibold text-ink hover:bg-sand"
                  >
                    <Bookmark
                      className={`h-4 w-4 text-terracotta ${user?.bookmarks?.some((b) => b._id === series._id) ? 'fill-current' : ''}`}
                      aria-hidden
                    />
                    {user?.bookmarks?.some((b) => b._id === series._id) ? 'Saved' : 'Watchlist'}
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
                        (err) => setNotice(failed(err, 'Could not send the report'))
                      )
                    }
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-stoneBorder px-3.5 text-sm font-medium text-inkMuted hover:bg-sand"
                    trigger={
                      <>
                        <Flag className="h-4 w-4" aria-hidden />
                        Report
                      </>
                    }
                  />
                </div>
              </div>
              <Notice value={notice} className="mt-4" />
              {promptPacks
                .filter((pack) => pack.episodeId === activeEp?._id)
                .map((pack) => (
                <div
                  key={pack._id}
                  className="mt-4 rounded-xl border border-petrol/30 bg-alabaster p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-petrol">
                        The prompt behind this video
                      </span>
                      <h3 className="font-serif text-base font-semibold text-ink">
                        <Link href={promptPath(series.slug, activeEp!)} className="hover:underline">
                          {pack.title}
                        </Link>
                      </h3>
                    </div>
                    {pack.unlocked ? (
                      <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-[11px] font-semibold text-green-800">
                        Unlocked
                      </span>
                    ) : (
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
                        className="rounded-lg bg-petrol px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-petrol/90 disabled:opacity-60"
                      >
                        {unlockingPackId === pack._id
                          ? 'Please wait...'
                          : pack.priceMinor === 0
                            ? 'Get free'
                            : `Buy prompt • ₹${(pack.priceMinor / 100).toFixed(0)}`}
                      </button>
                    )}
                  </div>

                  <p className="mt-1.5 text-xs text-inkMuted">{pack.previewText}</p>
                  {!pack.unlocked && pack.priceMinor > 0 && <RefundNote className="mt-2" />}

                  {pack.unlocked && pack.fullPromptText && (
                    <div className="mt-3 space-y-2 rounded-lg border border-stoneBorder bg-white p-3 text-xs">
                      <div>
                        <span className="font-semibold text-ink">Scene Prompt:</span>
                        <p className="mt-0.5 font-mono text-[11px] text-inkMuted">
                          {pack.fullPromptText}
                        </p>
                      </div>
                      {pack.negativePrompt && (
                        <p className="text-[11px] text-inkMuted">
                          <strong className="text-ink">Negative:</strong>{' '}
                          {pack.negativePrompt}
                        </p>
                      )}
                      {pack.characterSeed && (
                        <p className="text-[11px] text-inkMuted">
                          <strong className="text-ink">Seed:</strong> {pack.characterSeed}
                        </p>
                      )}
                      {pack.cameraSettings && (
                        <p className="font-mono text-[11px] text-inkMuted">
                          <strong className="font-sans text-ink">Camera:</strong>{' '}
                          {pack.cameraSettings}
                        </p>
                      )}
                      {pack.audioCue && (
                        <p className="text-[11px] text-inkMuted">
                          <strong className="text-ink">Audio Cue:</strong> {pack.audioCue}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ))}
              {series.behindThePrompt && (
                <div className="mt-4 border-t border-stoneBorder pt-3">
                  <button
                    type="button"
                    onClick={() => setShowPromptNote((p) => !p)}
                    className="text-xs font-semibold text-petrol hover:underline"
                  >
                    {showPromptNote ? 'Hide Behind the Prompt ▲' : 'Behind the Prompt & AI Stack ▼'}
                  </button>
                  {showPromptNote && (
                    <div className="mt-3 space-y-3">
                      <p className="text-xs leading-relaxed text-inkMuted">
                        {series.behindThePrompt}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <AdSenseBanner
            publisherId={adConfig?.adsensePublisherId}
            slotId={adConfig?.adsenseBannerSlotId}
          />
        </div>

        {/* Episodes Sidebar with Season Dropdown */}
        <aside className="lg:col-span-4">
          <div className="rounded-2xl border border-stoneBorder bg-white p-5">
            <div className="flex items-center justify-between border-b border-stoneBorder pb-3">
              <h2 className="font-serif text-xl font-semibold text-ink">Episodes</h2>
              {seasons.length > 1 && (
                <Menu
                  label="Season"
                  value={selectedSeason}
                  options={seasons.map((n) => ({ value: n, label: `Season ${n}` }))}
                  onChoose={setSelectedSeason}
                  className="-mr-2 flex min-h-11 items-center gap-1 rounded-full px-3 text-sm font-semibold text-ink hover:bg-sand"
                />
              )}
            </div>

            <div className="mt-4 space-y-2.5">
              {episodes.length === 0 && (
                <p className="py-6 text-center text-sm text-inkMuted">
                  The first episode is on its way. Save this series to your watchlist to find it
                  again.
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
                    className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                      isActive
                        ? 'border-terracotta bg-terracotta/5'
                        : 'border-stoneBorder bg-alabaster/60 hover:bg-sand'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-inkLight">
                          EP {ep.episodeNumber}
                        </span>
                        {ep.isUnlocked ? (
                          <span className="inline-flex items-center gap-1 rounded bg-green-100 px-1.5 py-0.5 text-[10px] font-semibold text-green-800">
                            <CheckCircle2 className="h-3 w-3" />
                            {ep.accessType === 'free' ? 'Free' : 'Unlocked'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                            <Lock className="h-3 w-3" />
                            Watch Ad
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-sm font-semibold text-ink">{ep.title}</p>
                      {ep.description && (
                        <p className="mt-0.5 line-clamp-1 text-xs text-inkMuted">
                          {ep.description}
                        </p>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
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

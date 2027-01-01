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
import { buyPromptPack } from '@/lib/razorpay';
import { useAuth } from '@/context/AuthContext';
import { LoadError } from '@/components/EmptyState';
import { SeriesSkeleton } from '@/components/Skeleton';
import { RewardedAdModal } from '@/components/RewardedAdModal';
import { AdSenseBanner } from '@/components/AdSenseBanner';
import { getPlayerAspectClass } from '@/components/AspectRatioSelector';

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
  const [notice, setNotice] = useState('');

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
      <div className="wrap py-16 sm:px-6">
        <LoadError message={loadError} onRetry={loadSeries} />
      </div>
    );
  }

  if (!series) {
    return (
      <div className="wrap py-16 text-center sm:px-6">
        <h1 className="font-display text-title font-semibold text-surface">Series not found</h1>
        <Link href="/" className="mt-4 inline-block text-ui font-semibold text-accent">
          ← Back to Browse
        </Link>
      </div>
    );
  }

  return (
    <div className="wrap py-12">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-ui font-medium text-muted hover:text-surface"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Webseries
      </Link>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Video Player Area */}
        <div className="lg:col-span-8">
          <div className="overflow-hidden rounded border border-line bg-panel">
            <div
              className={`relative bg-raised ${getPlayerAspectClass(
                activeEp?.aspectRatio || series.aspectRatio
              )}`}
            >
              {activeEp && activeEp.isUnlocked ? (
                videoError || (loadError && !activeEp.videoUrl) ? (
                  <div className="flex h-full flex-col items-center justify-center p-6 text-center bg-ink">
                    <p className="font-display text-title font-semibold text-surface">
                      Video failed to load
                    </p>
                    <button
                      onClick={() => {
                        // Video links expire, so fetch a fresh one before trying again.
                        setVideoError(false);
                        loadSeries();
                      }}
                      className="mt-4 rounded bg-accent px-4 py-2 text-label font-semibold text-ink"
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
                    poster={resolveMediaUrl(activeEp.thumbnailUrl || series.coverUrl) || undefined}
                    onError={() => setVideoError(true)}
                    className="h-full w-full bg-black object-contain"
                    src={resolveMediaUrl(activeEp.videoUrl)}
                  />
                )
              ) : (
                <div className="flex h-full flex-col items-center justify-center p-6 text-center bg-ink">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-accent/10 text-accent">
                    <Lock className="h-6 w-6" />
                  </div>
                  <h3 className="mt-4 font-display text-title font-semibold text-surface">
                    {activeEp
                      ? `Episode ${activeEp.episodeNumber}: ${activeEp.title}`
                      : 'No episodes yet'}
                  </h3>
                  <p className="mt-2 max-w-md text-ui text-muted">
                    {activeEp
                      ? 'Watch a short sponsored ad or use your daily free pass to unlock this episode instantly.'
                      : 'The creator is still working on the first episode.'}
                  </p>
                  {activeEp && (
                    <button
                      onClick={() => setUnlockModalEp(activeEp)}
                      className="mt-6 inline-flex items-center gap-2 rounded bg-accent px-6 py-4 text-ui font-semibold text-ink transition-colors hover:bg-accentLit"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      Unlock Episode {activeEp.episodeNumber}
                    </button>
                  )}
                </div>
              )}
            </div>

            {activeEp?.isUnlocked && !videoError && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-ink px-6 py-2 text-label">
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
                    className="rounded border border-line bg-panel px-2 py-2 font-semibold text-surface hover:bg-raised"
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
                    className="rounded border border-line bg-panel px-2 py-2 font-semibold text-surface hover:bg-raised"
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
                    className="rounded border border-line bg-panel px-2 py-2 font-semibold text-surface hover:bg-raised"
                  >
                    Speed: {playbackRate}x
                  </button>
                </div>

                {series.creatorId?._id && (
                  <Link
                    href={`/studios/${series.creatorId._id}`}
                    className="font-semibold text-surface hover:underline"
                  >
                    Studio: {series.creatorId.creatorChannelName || series.creatorId.name} →
                  </Link>
                )}
              </div>
            )}

            <div className="p-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-accent/10 px-4 py-0 text-label font-semibold text-accent">
                  {series.genre}
                </span>
                <span className="rounded bg-raised px-4 py-0 text-label font-medium text-muted">
                  {series.language}
                </span>
                <span className="inline-flex items-center gap-2 text-label text-soft">
                  <Sparkles className="h-3.5 w-3.5 text-surface" />
                  {series.aiToolUsed}
                </span>
              </div>

              <h1 className="mt-4 font-display text-section font-semibold text-surface">
                {series.title}
                {activeEp && (
                  <span className="mt-2 block font-sans text-ui font-semibold text-surface">
                    Now Playing: Ep {activeEp.episodeNumber} — {activeEp.title}
                  </span>
                )}
              </h1>
              {activeEp?.description && (
                <p className="mt-4 text-ui leading-relaxed text-surface">{activeEp.description}</p>
              )}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                <p className="text-ui leading-relaxed text-muted">{series.synopsis}</p>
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
                      setNotice('');
                      await toggleBookmark(series).catch((err) => setNotice(err.message));
                    }}
                    className="inline-flex items-center gap-2 rounded border border-line bg-ink px-2 py-2 text-label font-semibold text-surface hover:bg-raised"
                  >
                    <Bookmark className="h-3.5 w-3.5 text-accent" />
                    {user?.bookmarks?.some((b) => b._id === series._id) ? 'Saved' : 'Watchlist'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const reason = window.prompt(
                        'Report reason (inappropriate, copyright, misleading_ai, harassment, spam):',
                        'inappropriate'
                      );
                      if (!reason) return;
                      await apiFetch(`/api/series/${series._id}/report`, {
                        method: 'POST',
                        token,
                        body: JSON.stringify({
                          reason: ['inappropriate', 'copyright', 'misleading_ai', 'harassment', 'spam'].includes(
                            reason.trim()
                          )
                            ? reason.trim()
                            : 'other',
                          episodeId: activeEp?._id,
                        }),
                      }).then(
                        () => setNotice('Report submitted for moderation review.'),
                        (err) => setNotice(err.message)
                      );
                    }}
                    className="inline-flex items-center gap-2 rounded border border-line px-2 py-2 text-label font-medium text-muted hover:bg-raised"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    Report
                  </button>
                </div>
              </div>
              {notice && (
                <p role="status" className="mt-4 rounded bg-raised px-4 py-4 text-ui text-surface">
                  {notice}
                </p>
              )}
              {promptPacks
                .filter((pack) => pack.episodeId === activeEp?._id)
                .map((pack) => (
                <div
                  key={pack._id}
                  className="mt-4 rounded border border-surface/30 bg-ink p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-label font-bold uppercase tracking-wider text-surface">
                        The prompt behind this video
                      </span>
                      <h3 className="font-display text-body font-semibold text-surface">
                        <Link href={promptPath(series.slug, activeEp!)} className="hover:underline">
                          {pack.title}
                        </Link>
                      </h3>
                    </div>
                    {pack.unlocked ? (
                      <span className="rounded bg-surface/10 px-2 py-0 text-label font-semibold text-surface">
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
                            setNotice(err instanceof Error ? err.message : 'Could not unlock the prompt pack');
                          } finally {
                            setUnlockingPackId(null);
                          }
                        }}
                        className="rounded bg-accent px-4 py-2 text-label font-semibold text-ink hover:bg-accentLit disabled:opacity-60"
                      >
                        {unlockingPackId === pack._id
                          ? 'Please wait...'
                          : pack.priceMinor === 0
                            ? 'Get free'
                            : `Buy prompt • ₹${(pack.priceMinor / 100).toFixed(0)}`}
                      </button>
                    )}
                  </div>

                  <p className="mt-2 text-label text-muted">{pack.previewText}</p>

                  {pack.unlocked && pack.fullPromptText && (
                    <div className="mt-4 space-y-2 rounded border border-line bg-panel p-4 text-label">
                      <div>
                        <span className="font-semibold text-surface">Scene Prompt:</span>
                        <p className="mt-0 tabular-nums text-label text-muted">
                          {pack.fullPromptText}
                        </p>
                      </div>
                      {pack.negativePrompt && (
                        <p className="text-label text-muted">
                          <strong className="text-surface">Negative:</strong>{' '}
                          {pack.negativePrompt}
                        </p>
                      )}
                      {pack.characterSeed && (
                        <p className="text-label text-muted">
                          <strong className="text-surface">Seed:</strong> {pack.characterSeed}
                        </p>
                      )}
                      {pack.cameraSettings && (
                        <p className="tabular-nums text-label text-muted">
                          <strong className="font-sans text-surface">Camera:</strong>{' '}
                          {pack.cameraSettings}
                        </p>
                      )}
                      {pack.audioCue && (
                        <p className="text-label text-muted">
                          <strong className="text-surface">Audio Cue:</strong> {pack.audioCue}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ))}
              {series.behindThePrompt && (
                <div className="mt-4 border-t border-line pt-4">
                  <button
                    type="button"
                    onClick={() => setShowPromptNote((p) => !p)}
                    className="text-label font-semibold text-surface hover:underline"
                  >
                    {showPromptNote ? 'Hide Behind the Prompt ▲' : 'Behind the Prompt & AI Stack ▼'}
                  </button>
                  {showPromptNote && (
                    <div className="mt-4 space-y-4">
                      <p className="text-label leading-relaxed text-muted">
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
            label="Episode Page AdSense Slot"
          />
        </div>

        {/* Episodes Sidebar with Season Dropdown */}
        <aside className="lg:col-span-4">
          <div className="rounded border border-line bg-panel p-6">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <h2 className="font-display text-title font-semibold text-surface">Episodes</h2>
              <select
                value={selectedSeason}
                onChange={(e) => setSelectedSeason(Number(e.target.value))}
                className="rounded border border-line bg-ink px-2 py-2 text-label font-semibold text-surface"
              >
                {seasons.map((sNum) => (
                  <option key={sNum} value={sNum}>
                    Season {sNum}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4 space-y-2">
              {episodes.length === 0 && (
                <p className="py-6 text-center text-ui text-muted">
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
                    className={`flex w-full items-start justify-between gap-4 rounded border p-4 text-left transition-colors ${
                      isActive
                        ? 'border-accent bg-accent/5'
                        : 'border-line bg-ink/60 hover:bg-raised'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-label font-bold text-soft">
                          EP {ep.episodeNumber}
                        </span>
                        {ep.isUnlocked ? (
                          <span className="inline-flex items-center gap-2 rounded bg-surface/10 px-2 py-0 text-label font-semibold text-surface">
                            <CheckCircle2 className="h-3 w-3" />
                            {ep.accessType === 'free' ? 'Free' : 'Unlocked'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-2 rounded bg-accent/10 px-2 py-0 text-label font-semibold text-accent">
                            <Lock className="h-3 w-3" />
                            Watch Ad
                          </span>
                        )}
                      </div>
                      <p className="mt-2 truncate text-ui font-semibold text-surface">{ep.title}</p>
                      {ep.description && (
                        <p className="mt-0 line-clamp-1 text-label text-muted">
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
          onRequireAuth={() => router.push('/auth')}
          onUnlocked={() => {
            setUnlockModalEp(null);
            loadSeries();
          }}
        />
      )}
    </div>
  );
}

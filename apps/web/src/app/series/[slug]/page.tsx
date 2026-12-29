'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Bookmark, CheckCircle2, Flag, Lock, Play, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { AdConfig, apiFetch, EpisodeItem, resolveMediaUrl, SeriesItem } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { RewardedAdModal } from '@/components/RewardedAdModal';
import { AdSenseBanner } from '@/components/AdSenseBanner';
import { getPlayerAspectClass } from '@/components/AspectRatioSelector';

export default function SeriesDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { user, token, queuePendingAction, refreshUser } = useAuth();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [showPromptNote, setShowPromptNote] = useState(false);

  const [series, setSeries] = useState<SeriesItem | null>(null);
  const [episodes, setEpisodes] = useState<EpisodeItem[]>([]);
  const [seasons, setSeasons] = useState<number[]>([1]);
  const [selectedSeason, setSelectedSeason] = useState<number>(1);
  const [activeEp, setActiveEp] = useState<EpisodeItem | null>(null);
  const [adConfig, setAdConfig] = useState<AdConfig | null>(null);
  const [promptPacks, setPromptPacks] = useState<
    Array<{
      _id: string;
      title: string;
      aiTools: string[];
      previewText: string;
      priceMinor: number;
      unlocked: boolean;
      fullPromptText?: string;
      negativePrompt?: string;
      characterSeed?: string;
      cameraSettings?: string;
      audioCue?: string;
    }>
  >([]);
  const [unlockingPackId, setUnlockingPackId] = useState<string | null>(null);
  const [unlockModalEp, setUnlockModalEp] = useState<EpisodeItem | null>(null);
  const [videoError, setVideoError] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadSeries = useCallback(async () => {
    setLoading(true);
    try {
      const [detailRes, adRes] = await Promise.all([
        apiFetch<{ series: SeriesItem; episodes: EpisodeItem[]; seasons?: number[] }>(
          `/api/series/${params.slug}`,
          { token }
        ),
        apiFetch<{ config: AdConfig }>('/api/unlocks/config').catch(() => ({ config: null })),
      ]);
      setSeries(detailRes.series);
      setEpisodes(detailRes.episodes);
      const sList = detailRes.seasons && detailRes.seasons.length > 0 ? detailRes.seasons : [1];
      setSeasons(sList);
      setSelectedSeason((prev) => (sList.includes(prev) ? prev : sList[0]));
      if (adRes.config) setAdConfig(adRes.config);
      apiFetch<{ packs: typeof promptPacks }>(`/api/prompts/series/${detailRes.series._id}`, {
        token,
      })
        .then((pRes) => setPromptPacks(pRes.packs || []))
        .catch(() => setPromptPacks([]));

      setActiveEp((prev) => {
        if (prev) {
          const updated = detailRes.episodes.find((e) => e._id === prev._id);
          if (updated) return updated;
        }
        return detailRes.episodes[0] || null;
      });
    } catch {
      setSeries(null);
    } finally {
      setLoading(false);
    }
  }, [params.slug, token]);

  useEffect(() => {
    loadSeries();
  }, [loadSeries]);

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
    setActiveEp(ep);
    if (!ep.isUnlocked) {
      setUnlockModalEp(ep);
    } else {
      apiFetch(`/api/episodes/${ep._id}/watch`, { token }).catch(() => {});
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="h-96 animate-pulse rounded-2xl border border-stoneBorder bg-white" />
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
        className="inline-flex items-center gap-1.5 text-sm font-medium text-inkMuted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Webseries
      </Link>

      <div className="mt-5 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Video Player Area */}
        <div className="lg:col-span-8">
          <div className="overflow-hidden rounded-2xl border border-stoneBorder bg-white shadow-xs">
            <div
              className={`relative bg-sand ${getPlayerAspectClass(
                activeEp?.aspectRatio || series.aspectRatio
              )}`}
            >
              {activeEp && activeEp.isUnlocked ? (
                videoError ? (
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
                ) : (
                  <video
                    ref={videoRef}
                    key={activeEp._id}
                    controls
                    autoPlay
                    poster={resolveMediaUrl(series.coverUrl)}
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
                      : 'Select an episode'}
                  </h3>
                  <p className="mt-1.5 max-w-md text-sm text-inkMuted">
                    Watch a short sponsored ad or use your daily free pass to unlock this episode
                    instantly.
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
            </div>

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
                    className="font-semibold text-petrol hover:underline"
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
              </h1>
              {activeEp && (
                <p className="mt-1 text-sm font-semibold text-petrol">
                  Now Playing: Ep {activeEp.episodeNumber} — {activeEp.title}
                </p>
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
                          returnTo: `/series/${series.slug}`,
                        });
                        router.push('/auth');
                        return;
                      }
                      await apiFetch(`/api/series/${series._id}/bookmark`, {
                        method: 'POST',
                        token,
                      });
                      await refreshUser();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-stoneBorder bg-alabaster px-2.5 py-1 text-xs font-semibold text-ink hover:bg-sand"
                  >
                    <Bookmark className="h-3.5 w-3.5 text-terracotta" />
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
                      }).catch(() => {});
                      window.alert('Report submitted for moderation review.');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-stoneBorder px-2.5 py-1 text-xs font-medium text-inkMuted hover:bg-sand"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    Report
                  </button>
                </div>
              </div>
              {(series.behindThePrompt || promptPacks.length > 0) && (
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
                      {series.behindThePrompt && (
                        <p className="text-xs leading-relaxed text-inkMuted">
                          {series.behindThePrompt}
                        </p>
                      )}
                      {promptPacks.map((pack) => (
                        <div
                          key={pack._id}
                          className="rounded-xl border border-stoneBorder bg-alabaster p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-petrol">
                                Director’s Prompt Notes
                              </span>
                              <h3 className="font-serif text-base font-semibold text-ink">
                                {pack.title}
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
                                    router.push(`/auth?redirect=/series/${series.slug}`);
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
                                      const { order } = await apiFetch<{
                                        order: { razorpayOrderId: string };
                                      }>('/api/payments/razorpay/create-order', {
                                        method: 'POST',
                                        token,
                                        body: JSON.stringify({
                                          purpose: 'prompt_pack',
                                          promptPackId: pack._id,
                                          amountMinor: pack.priceMinor,
                                        }),
                                      });
                                      await apiFetch('/api/payments/razorpay/verify', {
                                        method: 'POST',
                                        token,
                                        body: JSON.stringify({
                                          razorpay_order_id: order.razorpayOrderId,
                                        }),
                                      });
                                    }
                                    await loadSeries();
                                  } catch (err) {
                                    window.alert(err instanceof Error ? err.message : 'Could not unlock the prompt pack');
                                  } finally {
                                    setUnlockingPackId(null);
                                  }
                                }}
                                className="rounded-lg bg-petrol px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-petrol/90 disabled:opacity-60"
                              >
                                {unlockingPackId === pack._id
                                  ? 'Unlocking...'
                                  : pack.priceMinor === 0
                                    ? 'Unlock Free'
                                    : `Unlock Director’s Pack • ₹${(pack.priceMinor / 100).toFixed(0)}`}
                              </button>
                            )}
                          </div>

                          <p className="mt-1.5 text-xs text-inkMuted">{pack.previewText}</p>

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
          <div className="rounded-2xl border border-stoneBorder bg-white p-5">
            <div className="flex items-center justify-between border-b border-stoneBorder pb-3">
              <h2 className="font-serif text-xl font-semibold text-ink">Episodes</h2>
              <select
                value={selectedSeason}
                onChange={(e) => setSelectedSeason(Number(e.target.value))}
                className="rounded-lg border border-stoneBorder bg-alabaster px-2.5 py-1 text-xs font-semibold text-ink"
              >
                {seasons.map((sNum) => (
                  <option key={sNum} value={sNum}>
                    Season {sNum}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4 space-y-2.5">
              {episodes
                .filter((e) => (e.seasonNumber || 1) === selectedSeason)
                .map((ep) => {
                const isActive = activeEp?._id === ep._id;
                return (
                  <button
                    key={ep._id}
                    onClick={() => handleSelectEpisode(ep)}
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
                  </button>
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

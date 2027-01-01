'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Gift, PlayCircle, Share2, Sparkles, X } from 'lucide-react';
import { AdConfig, apiFetch, EpisodeItem } from '@/lib/api';
import { SITE_NAME } from '@/lib/site';

interface RewardedAdModalProps {
  episode: EpisodeItem;
  token: string | null;
  adConfig: AdConfig | null;
  onClose: () => void;
  onUnlocked: () => void;
  onRequireAuth: () => void;
}

export function RewardedAdModal({
  episode,
  token,
  adConfig,
  onClose,
  onUnlocked,
  onRequireAuth,
}: RewardedAdModalProps) {
  const [watchingAd, setWatchingAd] = useState(false);
  const [countdown, setCountdown] = useState(adConfig?.mvpDemoAdDurationSec || 5);
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!shareToken || !token) return;
    const interval = setInterval(async () => {
      try {
        const res = await apiFetch<{ verified: boolean }>(`/api/referrals/status/${shareToken}`, {
          token,
        });
        if (res.verified) {
          clearInterval(interval);
          onUnlocked();
        }
      } catch {
        // ignore transient polling errors
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [shareToken, token, onUnlocked]);

  const handleShareToUnlock = async () => {
    if (!token) {
      onRequireAuth();
      return;
    }
    setLoading(true);
    setError('');
    try {
      let deviceHash = localStorage.getItem('storyloom_device_id') || '';
      if (!deviceHash) {
        deviceHash = Math.random().toString(36).slice(2) + Date.now().toString(36);
        localStorage.setItem('storyloom_device_id', deviceHash);
      }
      const res = await apiFetch<{
        shareToken?: string;
        sharePath?: string;
        alreadyUnlocked?: boolean;
      }>('/api/referrals/create-share', {
        method: 'POST',
        token,
        body: JSON.stringify({ episodeId: episode._id, deviceHash }),
      });
      if (res.alreadyUnlocked) {
        onUnlocked();
        return;
      }
      const fullUrl = `${window.location.origin}${res.sharePath}`;
      setShareToken(res.shareToken || null);
      setShareUrl(fullUrl);
      if (navigator.share) {
        await navigator.share({
          title: `Watch Episode 1 free on ${SITE_NAME}`,
          text: `I'm watching this AI webseries on ${SITE_NAME} — open Ep 1 free here:`,
          url: fullUrl,
        }).catch(() => {});
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(fullUrl).catch(() => {});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create share link');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!watchingAd) return;
    if (countdown <= 0) {
      completeUnlock('ad_reward', adConfig?.adsensePublisherId ? 'adsense' : 'mvp_demo');
      return;
    }
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchingAd, countdown]);

  const completeUnlock = async (
    method: 'ad_reward' | 'daily_pass' | 'timer',
    adProvider: 'adsense' | 'mvp_demo' | 'none' = 'none'
  ) => {
    if (!token) {
      onRequireAuth();
      return;
    }
    setLoading(true);
    setError('');
    try {
      await apiFetch(`/api/unlocks/${episode._id}/unlock`, {
        method: 'POST',
        token,
        body: JSON.stringify({ method, adProvider }),
      });
      onUnlocked();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not unlock episode');
      setWatchingAd(false);
    } finally {
      setLoading(false);
    }
  };

  const handleStartRewardedAd = () => {
    if (!token) {
      onRequireAuth();
      return;
    }
    setError('');
    setCountdown(adConfig?.mvpDemoAdDurationSec || 5);
    setWatchingAd(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded border border-line bg-panel p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="inline-block rounded bg-raised px-2 py-0 text-label font-semibold text-accent">
              Episode {episode.episodeNumber}
            </span>
            <h3 className="mt-2 font-display text-title font-semibold text-surface">
              Unlock “{episode.title}”
            </h3>
          </div>
          <button
            onClick={onClose}
            className="rounded p-2 text-muted hover:bg-raised hover:text-surface"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded border border-accent/40 bg-accent/10 px-4 py-2 text-ui text-accent">
            {error}
          </div>
        )}

        {watchingAd ? (
          <div className="mt-6 rounded border border-line bg-ink p-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent/10 text-accent">
              <PlayCircle className="h-6 w-6" />
            </div>
            <p className="mt-4 text-ui font-semibold text-surface">
              {adConfig?.adsensePublisherId
                ? 'Sponsored Ad Playing (Google AdSense)'
                : 'Sponsored Ad Preview (MVP Mode)'}
            </p>
            <p className="mt-2 text-label text-muted">
              Your episode unlocks automatically when the countdown finishes.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded bg-panel px-4 py-2 text-ui font-bold text-surface border border-line">
              {countdown > 0 ? `Unlocking in ${countdown}s...` : 'Unlocking episode...'}
            </div>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            <button
              onClick={handleStartRewardedAd}
              disabled={loading}
              className="flex w-full items-center justify-between rounded bg-accent px-4 py-4 text-left text-ink transition-colors hover:bg-accentLit disabled:opacity-60"
            >
              <div className="flex items-center gap-4">
                <PlayCircle className="h-5 w-5 shrink-0" />
                <div>
                  <p className="text-ui font-semibold">Watch Short Ad to Unlock</p>
                  <p className="text-label text-ink/80">
                    Supports the creator & unlocks Episode {episode.episodeNumber} instantly
                  </p>
                </div>
              </div>
              <span className="rounded bg-ink/20 px-2 py-2 text-label font-semibold">
                Free
              </span>
            </button>

            <button
              onClick={handleShareToUnlock}
              disabled={loading}
              className="flex w-full items-center justify-between rounded border border-line bg-panel px-4 py-4 text-left transition-colors hover:bg-raised disabled:opacity-60"
            >
              <div className="flex items-center gap-4">
                <Share2 className="h-5 w-5 shrink-0 text-accent" />
                <div>
                  <p className="text-ui font-semibold text-surface">Share with 1 Friend to Unlock</p>
                  <p className="text-label text-muted">
                    Unlocks as soon as 1 friend opens your link (2 / day)
                  </p>
                </div>
              </div>
              <span className="rounded bg-raised px-2 py-2 text-label font-semibold text-accent">
                Free
              </span>
            </button>

            {shareUrl && (
              <div className="rounded border border-surface/20 bg-ink p-4 text-label">
                <div className="flex items-center gap-2 font-semibold text-surface">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Link ready — waiting for friend to open...</span>
                </div>
                <p className="mt-2 truncate text-muted">{shareUrl}</p>
                <div className="mt-2 flex gap-2">
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(`Watch Episode 1 free on ${SITE_NAME}: ${shareUrl}`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded bg-accent px-4 py-2 font-semibold text-ink"
                  >
                    Send on WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard?.writeText(shareUrl)}
                    className="rounded border border-line bg-panel px-4 py-2 font-semibold text-surface"
                  >
                    Copy Link
                  </button>
                </div>
              </div>
            )}

            <button
              onClick={() => completeUnlock('daily_pass', 'none')}
              disabled={loading}
              className="flex w-full items-center justify-between rounded border border-line bg-ink px-4 py-4 text-left transition-colors hover:bg-raised disabled:opacity-60"
            >
              <div className="flex items-center gap-4">
                <Gift className="h-5 w-5 shrink-0 text-surface" />
                <div>
                  <p className="text-ui font-semibold text-surface">Use Daily Free Pass</p>
                  <p className="text-label text-muted">1 ad-free episode unlock every 24 hours</p>
                </div>
              </div>
              <span className="text-label font-semibold text-surface">1 / day</span>
            </button>

            {episode.accessType === 'timer_locked' && (
              <button
                onClick={() => completeUnlock('timer', 'none')}
                disabled={loading}
                className="flex w-full items-center justify-between rounded border border-line bg-panel px-4 py-4 text-left transition-colors hover:bg-raised disabled:opacity-60"
              >
                <div className="flex items-center gap-4">
                  <Clock className="h-5 w-5 shrink-0 text-muted" />
                  <div>
                    <p className="text-ui font-semibold text-surface">
                      Claim Timed Release ({episode.timerHours}h Window)
                    </p>
                    <p className="text-label text-muted">Scheduled free unlock</p>
                  </div>
                </div>
                <span className="text-label font-medium text-muted">Claim</span>
              </button>
            )}

            <div className="flex items-center gap-2 pt-2 text-label text-soft">
              <Sparkles className="h-3.5 w-3.5 text-accent" />
              <span>Phase 2 will also add instant Season Passes & Coin Bundles.</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

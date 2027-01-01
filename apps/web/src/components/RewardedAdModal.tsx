'use client';

import { useCallback, useEffect, useState } from 'react';
import { AdConfig, apiFetch, EpisodeItem } from '@/lib/api';
import { SITE_NAME } from '@/lib/site';
import { failed, Notice, NoticeValue } from './motion/Notice';
import { Sheet } from './motion/Sheet';

interface RewardedAdModalProps {
  episode: EpisodeItem;
  token: string | null;
  adConfig: AdConfig | null;
  onClose: () => void;
  /** The episode is open now; `onClose` follows when the panel has gone. */
  onUnlocked: () => void;
  onRequireAuth: () => void;
}

export function RewardedAdModal({
  episode,
  token,
  adConfig,
  onClose,
  onUnlocked: unlocked,
  onRequireAuth,
}: RewardedAdModalProps) {
  const [watchingAd, setWatchingAd] = useState(false);
  const [countdown, setCountdown] = useState(adConfig?.mvpDemoAdDurationSec || 5);
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<NoticeValue | null>(null);
  const [done, setDone] = useState(false);

  const onUnlocked = useCallback(() => {
    setDone(true);
    unlocked();
  }, [unlocked]);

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
    setError(null);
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
          text: `I'm watching this AI webseries on ${SITE_NAME}, open Ep 1 free here:`,
          url: fullUrl,
        }).catch(() => {});
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(fullUrl).catch(() => {});
      }
    } catch (err) {
      setError(failed(err, 'Could not create share link'));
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
    setError(null);
    try {
      await apiFetch(`/api/unlocks/${episode._id}/unlock`, {
        method: 'POST',
        token,
        body: JSON.stringify({ method, adProvider }),
      });
      onUnlocked();
    } catch (err) {
      setError(failed(err, 'Could not unlock episode'));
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
    setError(null);
    setCountdown(adConfig?.mvpDemoAdDurationSec || 5);
    setWatchingAd(true);
  };

  const option = (title: string, text: string, onClick: () => void, main = false) => (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className={
        main
          ? 'block w-full rounded-lg bg-accent px-4 py-3.5 text-left text-white transition-colors hover:bg-accentHover disabled:opacity-60'
          : 'block w-full border-b border-stoneBorder py-3.5 text-left transition-colors hover:bg-alabaster disabled:opacity-60'
      }
    >
      <span className="block text-lg font-semibold">{title}</span>
      <span className={`block text-sm ${main ? '' : 'text-inkMuted'}`}>{text}</span>
    </button>
  );

  return (
    <Sheet label={`Unlock ${episode.title}`} onClose={onClose} done={done}>
        <p className="text-base text-inkMuted">Episode {episode.episodeNumber}</p>
        <h2 className="mt-1 pr-10 text-3xl">Unlock “{episode.title}”</h2>

        <Notice value={error} className="mt-4" />

        {watchingAd ? (
          <div className="mt-5 border-t-2 border-ink pt-5">
            <p className="text-base font-semibold">{adConfig?.adsensePublisherId ? 'Ad playing' : 'Ad preview'}</p>
            <p role="status" className="mt-2 font-display text-3xl font-bold">
              {countdown > 0 ? `Unlocking in ${countdown}s…` : 'Unlocking episode…'}
            </p>
            <p className="mt-2 text-base text-inkMuted">The episode opens by itself when the time is up.</p>
          </div>
        ) : (
          <div className="mt-5">
            {option('Watch Short Ad to Unlock', 'Free, opens the episode right away', handleStartRewardedAd, true)}
            {option('Ask one friend to open your link', 'Free, up to 2 times a day', handleShareToUnlock)}

            {shareUrl && (
              <div className="border-b border-stoneBorder py-3.5 text-sm">
                <p className="font-semibold">Link ready. Waiting for your friend to open it.</p>
                <p className="mt-1 truncate text-inkMuted">{shareUrl}</p>
                <div className="mt-2 flex gap-2">
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(`Watch Episode 1 free on ${SITE_NAME}: ${shareUrl}`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn"
                  >
                    Send on WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard?.writeText(shareUrl)}
                    className="btn btn-line"
                  >
                    Copy Link
                  </button>
                </div>
              </div>
            )}

            {option('Use Daily Free Pass', 'One episode without an ad every 24 hours', () => completeUnlock('daily_pass'))}
            {episode.accessType === 'timer_locked' &&
              option('Open the timed release', `Free within ${episode.timerHours} hours`, () => completeUnlock('timer'))}
          </div>
        )}
    </Sheet>
  );
}

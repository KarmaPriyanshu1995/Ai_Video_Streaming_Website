'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Coins, ExternalLink, Gift, Sparkles, Ticket } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useIdempotencyKey } from '@/lib/hooks';
import { useAuth } from '@/context/AuthContext';
import { EmptyState, LoadError } from '@/components/EmptyState';
import { LoadingRegion, Skeleton } from '@/components/Skeleton';
import { SITE_NAME } from '@/lib/site';

interface ScratchCardItem {
  _id: string;
  brandName: string;
  foilTheme: string;
  status: 'unscratched' | 'revealed' | 'claimed' | 'expired';
  sourceTier: 'direct_brand' | 'affiliate_fallback' | 'house_reward';
  rewardType?: 'coupon' | 'promo_coins' | 'ep_unlock';
  rewardTitle?: string;
  couponCode?: string;
  redemptionUrl?: string;
  coinsAwarded?: number;
}

export default function RewardsScratchPage() {
  const { user, token, loading: authLoading } = useAuth();
  const redeemKey = useIdempotencyKey();
  const [redeeming, setRedeeming] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [viewerPoints, setViewerPoints] = useState(0);
  const [coinBalance, setCoinBalance] = useState(0);
  const [costPts, setCostPts] = useState(50);
  const [cards, setCards] = useState<ScratchCardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadWallet = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setLoadError('');
    try {
      const res = await apiFetch<{
        viewerPoints: number;
        coinBalance: number;
        scratchCardCostPts: number;
        scratchCards: ScratchCardItem[];
      }>('/api/rewards/wallet', { token });
      setViewerPoints(res.viewerPoints);
      setCoinBalance(res.coinBalance);
      setCostPts(res.scratchCardCostPts || 50);
      setCards(res.scratchCards || []);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load your rewards');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadWallet();
  }, [loadWallet]);

  const handleRedeem = async () => {
    if (!token || redeeming) return;
    setError('');
    setMessage('');
    setRedeeming(true);
    // Take the points off at once; they come back if the server refuses.
    setViewerPoints((p) => p - costPts);
    try {
      const res = await apiFetch<{ viewerPoints: number; card: ScratchCardItem }>(
        '/api/rewards/scratch-cards/redeem',
        {
          method: 'POST',
          token,
          idempotencyKey: redeemKey.keyFor('redeem'),
          body: JSON.stringify({}),
        }
      );
      redeemKey.settle();
      setViewerPoints(res.viewerPoints);
      setCards((prev) => [res.card, ...prev]);
      setMessage('New Scratch Card unlocked! Tap it below to scratch & reveal.');
    } catch (err) {
      redeemKey.settleUnlessUnanswered(err);
      setViewerPoints((p) => p + costPts);
      setError(err instanceof Error ? err.message : 'Could not redeem points');
    } finally {
      setRedeeming(false);
    }
  };

  const handleReveal = async (cardId: string) => {
    if (!token) return;
    setError('');
    try {
      const res = await apiFetch<{ coinBalance: number; card: ScratchCardItem }>(
        `/api/rewards/scratch-cards/${cardId}/reveal`,
        { method: 'POST', token }
      );
      setCoinBalance(res.coinBalance);
      setCards((prev) => prev.map((c) => (c._id === cardId ? res.card : c)));
      setMessage(`Revealed: ${res.card.rewardTitle}!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reveal scratch card');
    }
  };

  return (
    <div className="wrap max-w-5xl py-12">
      <section className="rounded border border-line bg-panel p-6 sm:p-8">
        <span className="inline-flex items-center gap-2 rounded bg-raised px-4 py-2 text-label font-semibold text-accent">
          <Gift className="h-3.5 w-3.5" />
          {SITE_NAME} Rewards Hub
        </span>
        <h1 className="mt-4 font-display text-section font-semibold text-surface">
          Redeem Points for Scratch Cards
        </h1>
        <p className="mt-2 text-ui text-muted">
          Earn Viewer Points by liking, sharing, and commenting on {SITE_NAME} Reels—then scratch to
          win local brand coupons &amp; bonus Promo Coins!
        </p>
      </section>

      {authLoading || (token && loading) ? (
        <LoadingRegion label="Loading your rewards" className="mt-6">
          <div className="grid gap-4 sm:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <Skeleton key={n} className="h-28 rounded" />
            ))}
          </div>
          <Skeleton className="mt-8 h-8 w-56" />
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <Skeleton key={n} className="h-48 rounded" />
            ))}
          </div>
        </LoadingRegion>
      ) : user && loadError ? (
        <div className="mt-6">
          <LoadError message={loadError} onRetry={loadWallet} />
        </div>
      ) : !user ? (
        <div className="mt-6 rounded border border-line bg-panel p-8 text-center">
          <h2 className="font-display text-title font-semibold text-surface">
            Sign in to view your Points &amp; Scratch Cards
          </h2>
          <Link
            href="/auth?redirect=/rewards"
            className="mt-4 inline-flex rounded bg-accent px-6 py-2 text-ui font-semibold text-ink"
          >
            Sign In / Create Account
          </Link>
        </div>
      ) : (
        <>
          {error && (
            <div className="mt-6 rounded border border-accent/40 bg-accent/10 px-4 py-4 text-ui text-accent">
              {error}
            </div>
          )}
          {message && (
            <div className="mt-6 rounded border border-surface/25 bg-panel px-4 py-4 text-ui font-medium text-surface">
              {message}
            </div>
          )}

          {/* Wallet Strip */}
          <section className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded border border-line bg-panel p-6">
              <p className="text-label font-medium text-muted">Viewer Points</p>
              <p className="mt-2 text-title font-bold text-surface">{viewerPoints} pts</p>
            </div>
            <div className="rounded border border-line bg-panel p-6">
              <p className="text-label font-medium text-muted">Promo Coins</p>
              <p className="mt-2 flex items-center gap-2 text-title font-bold text-surface">
                <Coins className="h-6 w-6" />
                <span>{coinBalance}</span>
              </p>
            </div>
            <div className="flex flex-col justify-between rounded border border-line bg-ink p-6">
              <p className="text-label font-semibold text-surface">
                Unlock a Scratch Card ({costPts} pts)
              </p>
              <button
                onClick={handleRedeem}
                disabled={redeeming || viewerPoints < costPts}
                className="mt-4 rounded bg-accent px-4 py-2 text-label font-semibold text-ink hover:bg-accentLit disabled:opacity-50"
              >
                {viewerPoints >= costPts
                  ? `Get Scratch Card (${costPts} pts)`
                  : `Need ${costPts - viewerPoints} more pts`}
              </button>
            </div>
          </section>

          {/* Scratch Cards Grid */}
          <section className="mt-8">
            <h2 className="font-display text-title font-semibold text-surface">My Scratch Cards</h2>
            {cards.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  icon={Ticket}
                  title="No scratch cards yet"
                  text={`Like, share and comment on Reels. ${costPts} points get you a card.`}
                  action={{ label: 'Go to Reels', href: '/reels' }}
                />
              </div>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {cards.map((c) =>
                  c.status === 'unscratched' ? (
                    <button
                      key={c._id}
                      onClick={() => handleReveal(c._id)}
                      className="flex h-48 flex-col items-center justify-center rounded border-2 border-dashed border-accent bg-gradient-to-br from-accent to-surface p-6 text-center text-ink transition-transform hover:scale-[1.02]"
                    >
                      <Sparkles className="h-8 w-8" />
                      <p className="mt-2 font-display text-title font-semibold">{c.brandName}</p>
                      <span className="mt-2 rounded bg-ink/20 px-4 py-2 text-label font-bold">
                        Tap to Scratch &amp; Reveal
                      </span>
                    </button>
                  ) : (
                    <div
                      key={c._id}
                      className="flex h-48 flex-col justify-between rounded border border-line bg-panel p-6"
                    >
                      <div>
                        <div className="flex items-center justify-between text-label font-semibold uppercase text-surface">
                          <span>{c.brandName}</span>
                          <Ticket className="h-4 w-4" />
                        </div>
                        <p className="mt-2 font-display text-title font-semibold text-surface">
                          {c.rewardTitle}
                        </p>
                      </div>
                      {c.couponCode ? (
                        <div className="flex items-center justify-between rounded border border-line bg-ink px-4 py-2">
                          <span className="tabular-nums text-label font-bold text-surface">
                            {c.couponCode}
                          </span>
                          {c.redemptionUrl && (
                            <a
                              href={c.redemptionUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-2 text-label font-semibold text-accent"
                            >
                              Use <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      ) : (
                        <span className="text-label font-semibold text-surface">
                          Credited to your Promo Coins!
                        </span>
                      )}
                    </div>
                  )
                )}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

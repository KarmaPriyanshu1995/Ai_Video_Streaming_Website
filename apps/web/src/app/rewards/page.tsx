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
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <section className="rounded-3xl border border-stoneBorder bg-white p-6 sm:p-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sand px-3 py-1 text-xs font-semibold text-terracotta">
          <Gift className="h-3.5 w-3.5" />
          {SITE_NAME} Rewards Hub
        </span>
        <h1 className="mt-3 font-serif text-3xl font-semibold text-ink">
          Redeem Points for Scratch Cards
        </h1>
        <p className="mt-1 text-sm text-inkMuted">
          Earn Viewer Points by liking, sharing, and commenting on {SITE_NAME} Reels—then scratch to
          win local brand coupons &amp; bonus Promo Coins!
        </p>
      </section>

      {authLoading || (token && loading) ? (
        <LoadingRegion label="Loading your rewards" className="mt-6">
          <div className="grid gap-4 sm:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <Skeleton key={n} className="h-28 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="mt-8 h-8 w-56" />
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <Skeleton key={n} className="h-48 rounded-2xl" />
            ))}
          </div>
        </LoadingRegion>
      ) : user && loadError ? (
        <div className="mt-6">
          <LoadError message={loadError} onRetry={loadWallet} />
        </div>
      ) : !user ? (
        <div className="mt-6 rounded-2xl border border-stoneBorder bg-white p-8 text-center">
          <h2 className="font-serif text-xl font-semibold text-ink">
            Sign in to view your Points &amp; Scratch Cards
          </h2>
          <Link
            href="/auth?redirect=/rewards"
            className="mt-4 inline-flex rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-white"
          >
            Sign In / Create Account
          </Link>
        </div>
      ) : (
        <>
          {error && (
            <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}
          {message && (
            <div className="mt-5 rounded-xl border border-petrol/25 bg-white px-4 py-3 text-sm font-medium text-petrol">
              {message}
            </div>
          )}

          {/* Wallet Strip */}
          <section className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-stoneBorder bg-white p-5">
              <p className="text-xs font-medium text-inkMuted">Viewer Points</p>
              <p className="mt-1 text-3xl font-bold text-ink">{viewerPoints} pts</p>
            </div>
            <div className="rounded-2xl border border-stoneBorder bg-white p-5">
              <p className="text-xs font-medium text-inkMuted">Promo Coins</p>
              <p className="mt-1 flex items-center gap-1.5 text-3xl font-bold text-petrol">
                <Coins className="h-6 w-6" />
                <span>{coinBalance}</span>
              </p>
            </div>
            <div className="flex flex-col justify-between rounded-2xl border border-stoneBorder bg-alabaster p-5">
              <p className="text-xs font-semibold text-ink">
                Unlock a Scratch Card ({costPts} pts)
              </p>
              <button
                onClick={handleRedeem}
                disabled={redeeming || viewerPoints < costPts}
                className="mt-3 rounded-xl bg-terracotta px-4 py-2.5 text-xs font-semibold text-white hover:bg-terracottaHover disabled:opacity-50"
              >
                {viewerPoints >= costPts
                  ? `Get Scratch Card (${costPts} pts)`
                  : `Need ${costPts - viewerPoints} more pts`}
              </button>
            </div>
          </section>

          {/* Scratch Cards Grid */}
          <section className="mt-8">
            <h2 className="font-serif text-2xl font-semibold text-ink">My Scratch Cards</h2>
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
                      className="flex h-48 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-terracotta bg-gradient-to-br from-terracotta to-petrol p-6 text-center text-white shadow-sm transition-transform hover:scale-[1.02]"
                    >
                      <Sparkles className="h-8 w-8" />
                      <p className="mt-2 font-serif text-lg font-semibold">{c.brandName}</p>
                      <span className="mt-2 rounded-full bg-white/20 px-3 py-1 text-xs font-bold">
                        Tap to Scratch &amp; Reveal
                      </span>
                    </button>
                  ) : (
                    <div
                      key={c._id}
                      className="flex h-48 flex-col justify-between rounded-2xl border border-stoneBorder bg-white p-5"
                    >
                      <div>
                        <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-petrol">
                          <span>{c.brandName}</span>
                          <Ticket className="h-4 w-4" />
                        </div>
                        <p className="mt-2 font-serif text-xl font-semibold text-ink">
                          {c.rewardTitle}
                        </p>
                      </div>
                      {c.couponCode ? (
                        <div className="flex items-center justify-between rounded-xl border border-stoneBorder bg-alabaster px-3 py-2">
                          <span className="font-mono text-xs font-bold text-ink">
                            {c.couponCode}
                          </span>
                          {c.redemptionUrl && (
                            <a
                              href={c.redemptionUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-terracotta"
                            >
                              Use <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs font-semibold text-petrol">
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

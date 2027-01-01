'use client';

import { useCallback, useEffect, useState } from 'react';
import { Mark } from '@/components/brand/Mark';
import { apiFetch } from '@/lib/api';
import { useIdempotencyKey } from '@/lib/hooks';
import { useAuth } from '@/context/AuthContext';
import { EmptyState, LoadError } from '@/components/EmptyState';
import { Notice } from '@/components/motion/Notice';
import { NumberMorph } from '@/components/motion/NumberMorph';
import { LoadingRegion, Skeleton } from '@/components/Skeleton';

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
    <div className="wrap pb-20 pt-10 sm:pb-28 sm:pt-14">
      <h1 className="text-4xl sm:text-5xl">Turn points into scratch cards</h1>
      <p className="mt-3 max-w-[56ch] text-lg text-inkMuted">
        Like, share and comment on Reels to earn points. Scratch a card to win coupons from local shops and
        bonus coins.
      </p>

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
        <div className="mt-10">
          <EmptyState
            title="Sign in to see your points and cards"
            text="They are kept in your account, on every phone you use."
            action={{ label: 'Sign in', href: '/auth?redirect=/rewards' }}
          />
        </div>
      ) : (
        <>
          <Notice
            className="mt-5"
            value={error ? { tone: 'error', text: error } : message ? { tone: 'success', text: message } : null}
          />

          <section className="mt-10 grid gap-x-10 border-t-2 border-ink sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            {[
              ['Viewer points', viewerPoints],
              ['Promo coins', coinBalance],
            ].map(([label, value]) => (
              <div key={label} className="flex items-baseline justify-between border-b border-stoneBorder py-4 sm:block sm:border-0">
                <p className="text-base text-inkMuted">{label}</p>
                <p className="font-display text-4xl font-bold sm:mt-1 sm:text-5xl">
                  <NumberMorph value={value} />
                </p>
              </div>
            ))}
            <div className="py-4">
              <p className="text-base text-inkMuted">One scratch card costs {costPts} points</p>
              <button
                type="button"
                onClick={handleRedeem}
                disabled={redeeming || viewerPoints < costPts}
                className="btn btn-accent mt-2 w-full"
              >
                {viewerPoints >= costPts ? 'Get a scratch card' : `${costPts - viewerPoints} more points to go`}
              </button>
            </div>
          </section>

          {/* Scratch Cards Grid */}
          <section className="mt-14">
            <h2 className="text-3xl">Your scratch cards</h2>
            {cards.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  title="No scratch cards yet"
                  text={`Like, share and comment on Reels. ${costPts} points get you a card.`}
                  action={{ label: 'Go to Reels', href: '/reels' }}
                />
              </div>
            ) : (
              <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {cards.map((c) =>
                  c.status === 'unscratched' ? (
                    <button
                      key={c._id}
                      type="button"
                      onClick={() => handleReveal(c._id)}
                      className="relative isolate flex h-52 flex-col justify-end overflow-hidden rounded-lg bg-accent p-5 text-left text-white transition-colors hover:bg-accentHover"
                    >
                      <Mark className="absolute right-5 top-5 -z-10 h-24 w-auto opacity-30" />
                      <span className="font-display text-2xl font-bold">{c.brandName}</span>
                      <span className="text-base font-semibold">Scratch to see what you won</span>
                    </button>
                  ) : (
                    <div key={c._id} className="flex min-h-52 flex-col justify-between border-t-2 border-ink pt-4">
                      <div>
                        <p className="text-base text-inkMuted">{c.brandName}</p>
                        <p className="mt-1 font-display text-2xl font-bold">{c.rewardTitle}</p>
                      </div>
                      {c.couponCode ? (
                        <div className="flex min-h-11 items-center justify-between gap-4 rounded-lg bg-sand px-4">
                          <span className="font-script text-lg text-ink">
                            {c.couponCode}
                          </span>
                          {c.redemptionUrl && (
                            <a
                              href={c.redemptionUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="link inline-flex min-h-11 items-center"
                            >
                              Use it
                            </a>
                          )}
                        </div>
                      ) : (
                        <span className="text-base text-inkMuted">
                          Added to your promo coins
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

'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Film, Gift, Heart, MessageCircle, Play, Share2, Sparkles } from 'lucide-react';
import { apiFetch, resolveMediaUrl } from '@/lib/api';
import { RefundNote } from '@/components/Refunds';
import { buyPromptPack } from '@/lib/razorpay';
import { usePagedList } from '@/lib/hooks';
import { useAuth } from '@/context/AuthContext';
import { EmptyState, LoadError, LoadMoreButton } from '@/components/EmptyState';
import { failed, Notice, NoticeValue } from '@/components/motion/Notice';
import { NumberMorph } from '@/components/motion/NumberMorph';
import { LoadingRegion, Skeleton } from '@/components/Skeleton';
import { SITE_NAME } from '@/lib/site';

interface ReelPromptPack {
  _id: string;
  title: string;
  aiTools: string[];
  previewText: string;
  priceMinor: number;
  unlocked: boolean;
  fullPromptText?: string;
  characterSeed?: string;
  cameraSettings?: string;
}

interface ReelItem {
  _id: string;
  title: string;
  caption: string;
  videoUrl: string;
  posterUrl?: string;
  likesCount: number;
  sharesCount: number;
  commentsCount: number;
  likedByMe?: boolean;
  seriesId?: { _id: string; title: string; slug: string; genre?: string; coverUrl?: string };
  creatorId?: { _id: string; name: string; creatorChannelName?: string };
  promptPack?: ReelPromptPack | null;
}

export default function ReelsPage() {
  const router = useRouter();
  const { user, token, loading: authLoading } = useAuth();
  const feed = usePagedList<ReelItem>('/api/reels?limit=8', 'reels', token);
  const { items: reels, setItems: setReels } = feed;
  const [viewerPoints, setViewerPoints] = useState<number>(0);
  const [toast, setToast] = useState<NoticeValue | null>(null);
  const [commentReelId, setCommentReelId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [openPromptReelId, setOpenPromptReelId] = useState<string | null>(null);
  const [buyingPromptId, setBuyingPromptId] = useState<string | null>(null);
  const [mountedAt] = useState(() => Date.now());

  useEffect(() => {
    if (!token) return;
    apiFetch<{ viewerPoints: number }>('/api/rewards/wallet', { token })
      .then((w) => setViewerPoints(w.viewerPoints || 0))
      .catch(() => {});
  }, [token]);

  const handleEngage = async (reel: ReelItem, action: 'like' | 'share' | 'comment', text = '') => {
    if (!token) {
      setToast({ tone: 'success', text: 'Sign in to claim Viewer Points & save your progress!' });
      router.push('/auth?redirect=/reels');
      return;
    }

    // Show it as done right away; the server's answer confirms it or takes it back.
    const countKey = {
      like: 'likesCount',
      share: 'sharesCount',
      comment: 'commentsCount',
    } as const;
    const change = (by: 1 | -1) =>
      setReels((prev) =>
        prev.map((r) =>
          r._id === reel._id
            ? {
                ...r,
                [countKey[action]]: r[countKey[action]] + by,
                ...(action === 'like' ? { likedByMe: by === 1 } : {}),
              }
            : r,
        ),
      );
    if (action === 'like' && reel.likedByMe) return;
    change(1);

    const watchMs = Math.max(3500, Date.now() - mountedAt);
    try {
      const res = await apiFetch<{
        ok: boolean;
        pointsAwarded: number;
        viewerPoints: number;
        alreadyEngaged?: boolean;
      }>(`/api/reels/${reel._id}/engage`, {
        method: 'POST',
        token,
        body: JSON.stringify({ action, watchMs, commentText: text }),
      });

      setViewerPoints(res.viewerPoints);
      if (res.alreadyEngaged) {
        change(-1);
        // The like itself stands: it was given earlier.
        if (action === 'like') {
          setReels((prev) => prev.map((r) => (r._id === reel._id ? { ...r, likedByMe: true } : r)));
        }
      }

      if (action === 'share' && navigator.share) {
        navigator
          .share({
            title: reel.title,
            url: `${window.location.origin}/series/${reel.seriesId?.slug || ''}`,
          })
          .catch(() => {});
      }

      if (res.pointsAwarded > 0) {
        setToast({ tone: 'success', text: `+${res.pointsAwarded} Viewer Points earned! (${res.viewerPoints} pts total)` });
      } else if (res.alreadyEngaged) {
        setToast({ tone: 'success', text: 'Already engaged on this Reel.' });
      }
      if (action === 'comment') {
        setCommentReelId(null);
        setCommentText('');
      }
    } catch (err) {
      change(-1);
      setToast(failed(err, 'Engagement failed'));
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6">
      {/* Top Rewards Bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stoneBorder bg-white px-4 py-3">
        <div>
          <h1 className="font-serif text-xl font-semibold text-ink">{SITE_NAME} Reels</h1>
          <p className="text-xs text-inkMuted">
            Watch trailers, earn points on likes/shares/comments, unlock Scratch Cards!
          </p>
        </div>
        <Link
          href="/rewards"
          className="inline-flex items-center min-h-11 gap-1.5 rounded-xl bg-sand px-3.5 text-sm font-semibold text-ink hover:border-terracotta border border-stoneBorder"
        >
          <Gift className="h-3.5 w-3.5 text-terracotta" />
          {user && <NumberMorph value={`${viewerPoints} pts`} />}
          <span>{user ? 'Scratch Cards' : 'Rewards & Scratch Cards'}</span>
        </Link>
      </div>

      <Notice value={toast} className="mb-4" />

      {feed.error ? (
        <LoadError message={feed.error} onRetry={feed.reload} />
      ) : authLoading || feed.loading ? (
        <LoadingRegion label="Loading reels" className="space-y-6">
          {[1, 2].map((n) => (
            <div key={n} className="overflow-hidden rounded-3xl border border-stoneBorder bg-white">
              <Skeleton className="h-[540px] rounded-none" />
              <div className="p-5">
                <Skeleton className="h-6 w-2/3" />
                <Skeleton className="mt-3 h-4 w-full" />
                <Skeleton className="mt-5 h-8 w-3/4" />
              </div>
            </div>
          ))}
        </LoadingRegion>
      ) : reels.length === 0 ? (
        <EmptyState
          icon={Film}
          title="No reels yet"
          text="Short trailers will show up here as creators publish them."
          action={{ label: 'Browse webseries', href: '/browse' }}
        />
      ) : (
        <div className="space-y-6">
          {reels.map((reel, index) => (
            <article
              key={reel._id}
              className="overflow-hidden rounded-3xl border border-stoneBorder bg-white shadow-xs"
            >
              <div className="relative h-[540px] w-full bg-black">
                <video
                  src={resolveMediaUrl(reel.videoUrl)}
                  poster={resolveMediaUrl(reel.posterUrl || reel.seriesId?.coverUrl) || undefined}
                  preload={index === 0 ? 'metadata' : 'none'}
                  controls
                  playsInline
                  loop
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-sand px-2.5 py-0.5 text-[11px] font-semibold text-terracotta">
                    <Sparkles className="h-3 w-3" />
                    {reel.seriesId?.genre || 'AI Original'} •{' '}
                    {reel.creatorId?.creatorChannelName || reel.creatorId?.name}
                  </span>

                  {reel.seriesId?.slug && (
                    <Link
                      href={`/series/${reel.seriesId.slug}`}
                      className="inline-flex items-center min-h-11 gap-1.5 rounded-xl bg-terracotta px-3.5 text-sm font-semibold text-white hover:bg-terracottaHover"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Watch Full Ep 1 Free</span>
                    </Link>
                  )}
                </div>

                <h2 className="mt-2.5 font-serif text-xl font-semibold text-ink">{reel.title}</h2>
                <p className="mt-1 text-sm text-inkMuted">{reel.caption}</p>

                {/* Engagement Actions (+Viewer Points) */}
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-stoneBorder pt-3.5">
                  <button
                    onClick={() => handleEngage(reel, 'like')}
                    className={`inline-flex items-center gap-1.5 min-h-11 rounded-xl border px-3.5 text-sm font-semibold transition-colors ${
                      reel.likedByMe
                        ? 'border-terracotta bg-terracotta/10 text-terracotta'
                        : 'border-stoneBorder bg-alabaster text-ink hover:bg-sand'
                    }`}
                  >
                    <Heart
                      className={`h-4 w-4 transition-transform ${reel.likedByMe ? 'scale-110 fill-current' : ''}`}
                      aria-hidden
                    />
                    <NumberMorph value={reel.likesCount} />
                    <span>Like (+2 pts)</span>
                  </button>

                  <button
                    onClick={() =>
                      setCommentReelId((prev) => (prev === reel._id ? null : reel._id))
                    }
                    className="inline-flex items-center gap-1.5 min-h-11 rounded-xl border border-stoneBorder bg-alabaster px-3.5 text-sm font-semibold text-ink hover:bg-sand"
                  >
                    <MessageCircle className="h-3.5 w-3.5 text-petrol" />
                    <NumberMorph value={reel.commentsCount} />
                    <span>Comment (+10 pts)</span>
                  </button>

                  <button
                    onClick={() => handleEngage(reel, 'share')}
                    className="inline-flex items-center gap-1.5 min-h-11 rounded-xl border border-stoneBorder bg-alabaster px-3.5 text-sm font-semibold text-ink hover:bg-sand"
                  >
                    <Share2 className="h-3.5 w-3.5 text-terracotta" />
                    <NumberMorph value={reel.sharesCount} />
                    <span>Share (+5 pts)</span>
                  </button>

                  {reel.promptPack && (
                    <button
                      onClick={() =>
                        setOpenPromptReelId((prev) => (prev === reel._id ? null : reel._id))
                      }
                      className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-petrol/30 bg-petrol/5 px-3 py-1.5 text-xs font-semibold text-petrol hover:bg-petrol/10"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>
                        {reel.promptPack.unlocked
                          ? 'View Director’s Prompt'
                          : reel.promptPack.priceMinor === 0
                            ? 'Director’s Prompt • Free'
                            : `Director’s Prompt • ₹${(reel.promptPack.priceMinor / 100).toFixed(0)}`}
                      </span>
                    </button>
                  )}
                </div>

                {openPromptReelId === reel._id && reel.promptPack && (
                  <div className="mt-3 rounded-2xl border border-stoneBorder bg-alabaster p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-petrol">
                          Director’s Prompt Notes
                        </span>
                        <h3 className="font-serif text-base font-semibold text-ink">
                          {reel.promptPack.title}
                        </h3>
                      </div>
                      {!reel.promptPack.unlocked && (
                        <button
                          disabled={buyingPromptId === reel.promptPack._id}
                          onClick={async () => {
                            if (!token) {
                              router.push('/auth?redirect=/reels');
                              return;
                            }
                            const pack = reel.promptPack!;
                            setBuyingPromptId(pack._id);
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
                              const { packs } = await apiFetch<{ packs: ReelPromptPack[] }>(
                                `/api/prompts/series/${reel.seriesId?._id}`,
                                { token },
                              );
                              const bought = packs.find((p) => p._id === pack._id);
                              if (bought) {
                                setReels((prev) =>
                                  prev.map((r) =>
                                    r._id === reel._id ? { ...r, promptPack: bought } : r,
                                  ),
                                );
                              }
                              setToast({ tone: 'success', text: 'Director’s Prompt unlocked! You can copy it below.' });
                            } catch (err) {
                              setToast(failed(err, 'Purchase failed'));
                            } finally {
                              setBuyingPromptId(null);
                            }
                          }}
                          className="rounded-xl bg-petrol px-3.5 py-2 text-xs font-semibold text-white hover:bg-petrol/90 disabled:opacity-60"
                        >
                          {buyingPromptId === reel.promptPack._id
                            ? 'Unlocking...'
                            : reel.promptPack.priceMinor === 0
                              ? 'Unlock Free'
                              : `Buy Prompt • ₹${(reel.promptPack.priceMinor / 100).toFixed(0)}`}
                        </button>
                      )}
                    </div>
                    <p className="mt-1.5 text-inkMuted">{reel.promptPack.previewText}</p>
                    {!reel.promptPack.unlocked && reel.promptPack.priceMinor > 0 && (
                      <RefundNote className="mt-2" />
                    )}
                    {reel.promptPack.unlocked && reel.promptPack.fullPromptText && (
                      <div className="mt-3 rounded-xl border border-stoneBorder bg-white p-3 font-mono text-[11px] text-ink">
                        {reel.promptPack.fullPromptText}
                        {reel.promptPack.characterSeed ? (
                          <p className="mt-2 font-sans text-inkMuted">
                            <strong>Seed:</strong> {reel.promptPack.characterSeed}
                          </p>
                        ) : null}
                      </div>
                    )}
                  </div>
                )}

                {commentReelId === reel._id && (
                  <div className="mt-3 flex gap-2">
                    <input
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      aria-label="Comment"
                      placeholder="Write a genuine comment (min 15 chars) for +10 pts..."
                      className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-xs text-ink"
                    />
                    <button
                      onClick={() => handleEngage(reel, 'comment', commentText)}
                      className="shrink-0 rounded-xl bg-petrol px-4 py-2 text-xs font-semibold text-white"
                    >
                      Post
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
          {feed.hasMore && <LoadMoreButton loading={feed.loadingMore} onClick={feed.loadMore} />}
        </div>
      )}
    </div>
  );
}

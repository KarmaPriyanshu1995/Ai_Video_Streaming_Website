'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Film, Gift, Heart, MessageCircle, Play, Share2, Sparkles } from 'lucide-react';
import { apiFetch, resolveMediaUrl } from '@/lib/api';
import { buyPromptPack } from '@/lib/razorpay';
import { usePagedList } from '@/lib/hooks';
import { useAuth } from '@/context/AuthContext';
import { EmptyState, LoadError, LoadMoreButton } from '@/components/EmptyState';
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
  const [toast, setToast] = useState('');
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
      setToast('Sign in to claim Viewer Points & save your progress!');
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
        setToast(`+${res.pointsAwarded} Viewer Points earned! (${res.viewerPoints} pts total)`);
      } else if (res.alreadyEngaged) {
        setToast('Already engaged on this Reel.');
      }
      if (action === 'comment') {
        setCommentReelId(null);
        setCommentText('');
      }
    } catch (err) {
      change(-1);
      setToast(err instanceof Error ? err.message : 'Engagement failed');
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6">
      {/* Top Rewards Bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded border border-line bg-panel px-4 py-4">
        <div>
          <h1 className="font-display text-title font-semibold text-surface">{SITE_NAME} Reels</h1>
          <p className="text-label text-muted">
            Watch trailers, earn points on likes/shares/comments, unlock Scratch Cards!
          </p>
        </div>
        <Link
          href="/rewards"
          className="inline-flex items-center gap-2 rounded bg-raised px-4 py-2 text-label font-semibold text-surface hover:border-accent border border-line"
        >
          <Gift className="h-3.5 w-3.5 text-accent" />
          <span>{user ? `${viewerPoints} pts • Scratch Cards` : 'Rewards & Scratch Cards'}</span>
        </Link>
      </div>

      {toast && (
        <div className="mb-4 flex items-center justify-between rounded border border-surface/25 bg-panel px-4 py-2 text-label font-semibold text-surface">
          <span>{toast}</span>
          <button onClick={() => setToast('')} className="text-muted">
            Dismiss
          </button>
        </div>
      )}

      {feed.error ? (
        <LoadError message={feed.error} onRetry={feed.reload} />
      ) : authLoading || feed.loading ? (
        <LoadingRegion label="Loading reels" className="space-y-6">
          {[1, 2].map((n) => (
            <div key={n} className="overflow-hidden rounded border border-line bg-panel">
              <Skeleton className="h-[540px] rounded-none" />
              <div className="p-6">
                <Skeleton className="h-6 w-2/3" />
                <Skeleton className="mt-4 h-4 w-full" />
                <Skeleton className="mt-6 h-8 w-3/4" />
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
              className="overflow-hidden rounded border border-line bg-panel"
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

              <div className="p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 rounded bg-raised px-2 py-0 text-label font-semibold text-accent">
                    <Sparkles className="h-3 w-3" />
                    {reel.seriesId?.genre || 'AI Original'} •{' '}
                    {reel.creatorId?.creatorChannelName || reel.creatorId?.name}
                  </span>

                  {reel.seriesId?.slug && (
                    <Link
                      href={`/series/${reel.seriesId.slug}`}
                      className="inline-flex items-center gap-2 rounded bg-accent px-4 py-2 text-label font-semibold text-ink hover:bg-accentLit"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Watch Full Ep 1 Free</span>
                    </Link>
                  )}
                </div>

                <h2 className="mt-2 font-display text-title font-semibold text-surface">{reel.title}</h2>
                <p className="mt-2 text-ui text-muted">{reel.caption}</p>

                {/* Engagement Actions (+Viewer Points) */}
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                  <button
                    onClick={() => handleEngage(reel, 'like')}
                    className={`inline-flex items-center gap-2 rounded border px-4 py-2 text-label font-semibold ${
                      reel.likedByMe
                        ? 'border-accent bg-accent/10 text-accent'
                        : 'border-line bg-ink text-surface hover:bg-raised'
                    }`}
                  >
                    <Heart className="h-3.5 w-3.5" />
                    <span>{reel.likesCount} • Like (+2 pts)</span>
                  </button>

                  <button
                    onClick={() =>
                      setCommentReelId((prev) => (prev === reel._id ? null : reel._id))
                    }
                    className="inline-flex items-center gap-2 rounded border border-line bg-ink px-4 py-2 text-label font-semibold text-surface hover:bg-raised"
                  >
                    <MessageCircle className="h-3.5 w-3.5 text-surface" />
                    <span>{reel.commentsCount} • Comment (+10 pts)</span>
                  </button>

                  <button
                    onClick={() => handleEngage(reel, 'share')}
                    className="inline-flex items-center gap-2 rounded border border-line bg-ink px-4 py-2 text-label font-semibold text-surface hover:bg-raised"
                  >
                    <Share2 className="h-3.5 w-3.5 text-accent" />
                    <span>{reel.sharesCount} • Share (+5 pts)</span>
                  </button>

                  {reel.promptPack && (
                    <button
                      onClick={() =>
                        setOpenPromptReelId((prev) => (prev === reel._id ? null : reel._id))
                      }
                      className="ml-auto inline-flex items-center gap-2 rounded border border-surface/30 bg-surface/5 px-4 py-2 text-label font-semibold text-surface hover:bg-surface/10"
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
                  <div className="mt-4 rounded border border-line bg-ink p-4 text-label">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-label font-bold uppercase tracking-wider text-surface">
                          Director’s Prompt Notes
                        </span>
                        <h3 className="font-display text-body font-semibold text-surface">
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
                              setToast('Director’s Prompt unlocked! You can copy it below.');
                            } catch (err) {
                              setToast(err instanceof Error ? err.message : 'Purchase failed');
                            } finally {
                              setBuyingPromptId(null);
                            }
                          }}
                          className="rounded bg-accent px-4 py-2 text-label font-semibold text-ink hover:bg-accentLit disabled:opacity-60"
                        >
                          {buyingPromptId === reel.promptPack._id
                            ? 'Unlocking...'
                            : reel.promptPack.priceMinor === 0
                              ? 'Unlock Free'
                              : `Buy Prompt • ₹${(reel.promptPack.priceMinor / 100).toFixed(0)}`}
                        </button>
                      )}
                    </div>
                    <p className="mt-2 text-muted">{reel.promptPack.previewText}</p>
                    {reel.promptPack.unlocked && reel.promptPack.fullPromptText && (
                      <div className="mt-4 rounded border border-line bg-panel p-4 tabular-nums text-label text-surface">
                        {reel.promptPack.fullPromptText}
                        {reel.promptPack.characterSeed ? (
                          <p className="mt-2 font-sans text-muted">
                            <strong>Seed:</strong> {reel.promptPack.characterSeed}
                          </p>
                        ) : null}
                      </div>
                    )}
                  </div>
                )}

                {commentReelId === reel._id && (
                  <div className="mt-4 flex gap-2">
                    <input
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      aria-label="Comment"
                      placeholder="Write a genuine comment (min 15 chars) for +10 pts..."
                      className="w-full rounded border border-line bg-ink px-4 py-2 text-label text-surface"
                    />
                    <button
                      onClick={() => handleEngage(reel, 'comment', commentText)}
                      className="shrink-0 rounded bg-accent px-4 py-2 text-label font-semibold text-ink"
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

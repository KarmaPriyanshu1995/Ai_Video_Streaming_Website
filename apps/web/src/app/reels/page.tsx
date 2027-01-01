'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Heart, MessageCircle, Share2 } from 'lucide-react';
import { apiFetch, resolveMediaUrl } from '@/lib/api';
import { PromptText } from '@/components/PromptText';
import { RefundNote } from '@/components/Refunds';
import { buyPromptPack } from '@/lib/razorpay';
import { usePagedList } from '@/lib/hooks';
import { useAuth } from '@/context/AuthContext';
import { EmptyState, LoadError, LoadMoreButton } from '@/components/EmptyState';
import { failed, Notice, NoticeValue } from '@/components/motion/Notice';
import { NumberMorph } from '@/components/motion/NumberMorph';
import { LoadingRegion, Skeleton } from '@/components/Skeleton';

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
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8 sm:pb-28 sm:pt-14">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl sm:text-5xl">Reels</h1>
          <p className="mt-2 max-w-[46ch] text-lg text-inkMuted">
            Short AI videos. Like, share or comment to earn points for scratch cards.
          </p>
        </div>
        <Link href="/rewards" className="btn btn-line">
          {user && <NumberMorph value={`${viewerPoints} pts`} />}
          <span>{user ? 'Scratch cards' : 'See the rewards'}</span>
        </Link>
      </div>

      <Notice value={toast} className="mb-4" />

      {feed.error ? (
        <LoadError message={feed.error} onRetry={feed.reload} />
      ) : authLoading || feed.loading ? (
        <LoadingRegion label="Loading reels" className="space-y-20">
          {[1, 2].map((n) => (
            <div key={n} className="grid gap-8 md:grid-cols-2">
              <Skeleton className="aspect-[9/16] max-h-[680px] w-full" />
              <div>
                <Skeleton className="h-8 w-2/3" />
                <Skeleton className="mt-3 h-4 w-full" />
                <Skeleton className="mt-5 h-11 w-3/4" />
              </div>
            </div>
          ))}
        </LoadingRegion>
      ) : reels.length === 0 ? (
        <EmptyState
          title="No reels yet"
          text="Short trailers will show up here as creators publish them."
          action={{ label: 'Browse webseries', href: '/browse' }}
        />
      ) : (
        <div className="space-y-20">
          {reels.map((reel, index) => (
            <article key={reel._id} className="grid gap-x-10 gap-y-5 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
              <div className="aspect-[9/16] max-h-[680px] w-full overflow-hidden rounded-lg bg-black">
                <video
                  src={resolveMediaUrl(reel.videoUrl)}
                  poster={resolveMediaUrl(reel.posterUrl || reel.seriesId?.coverUrl) || undefined}
                  preload={index === 0 ? 'metadata' : 'none'}
                  aria-label={reel.title}
                  controls
                  playsInline
                  loop
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="self-end">
                <h2 className="text-3xl sm:text-4xl">{reel.title}</h2>
                <p className="mt-2 text-base text-inkMuted">
                  {reel.creatorId?.creatorChannelName || reel.creatorId?.name}
                  {reel.seriesId?.genre && `, ${reel.seriesId.genre}`}
                </p>
                <p className="mt-3 text-base">{reel.caption}</p>
                {reel.seriesId?.slug && (
                  <Link href={`/series/${reel.seriesId.slug}`} className="link mt-2 inline-flex min-h-11 items-center">
                    Watch the full video
                  </Link>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-x-6 border-y border-stoneBorder py-1">
                  <button
                    type="button"
                    aria-pressed={Boolean(reel.likedByMe)}
                    onClick={() => handleEngage(reel, 'like')}
                    className={`inline-flex min-h-11 items-center gap-2 text-base font-semibold transition-colors hover:text-accent ${
                      reel.likedByMe ? 'text-accent' : ''
                    }`}
                  >
                    <Heart className={`h-5 w-5 ${reel.likedByMe ? 'fill-current' : ''}`} aria-hidden />
                    <span>Like</span>
                    <NumberMorph value={reel.likesCount} />
                  </button>
                  <button
                    type="button"
                    aria-expanded={commentReelId === reel._id}
                    onClick={() => setCommentReelId((prev) => (prev === reel._id ? null : reel._id))}
                    className="inline-flex min-h-11 items-center gap-2 text-base font-semibold transition-colors hover:text-accent"
                  >
                    <MessageCircle className="h-5 w-5" aria-hidden />
                    <span>Comment</span>
                    <NumberMorph value={reel.commentsCount} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEngage(reel, 'share')}
                    className="inline-flex min-h-11 items-center gap-2 text-base font-semibold transition-colors hover:text-accent"
                  >
                    <Share2 className="h-5 w-5" aria-hidden />
                    <span>Share</span>
                    <NumberMorph value={reel.sharesCount} />
                  </button>
                </div>

                  {reel.promptPack && (
                    <button
                      onClick={() =>
                        setOpenPromptReelId((prev) => (prev === reel._id ? null : reel._id))
                      }
                      className="btn btn-line px-4 text-sm ml-auto"
                    >
                      <span>
                        {reel.promptPack.unlocked
                          ? 'View Director’s Prompt'
                          : reel.promptPack.priceMinor === 0
                            ? 'Director’s Prompt, free'
                            : `Director’s Prompt, ₹${(reel.promptPack.priceMinor / 100).toFixed(0)}`}
                      </span>
                    </button>
                  )}

                {openPromptReelId === reel._id && reel.promptPack && (
                  <div className="mt-5 border-t-2 border-ink pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="text-2xl">{reel.promptPack.title}</h3>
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
                              setToast({ tone: 'success', text: 'The prompt is yours. You can copy it below.' });
                            } catch (err) {
                              setToast(failed(err, 'Purchase failed'));
                            } finally {
                              setBuyingPromptId(null);
                            }
                          }}
                          className="rounded-xl bg-ink px-3.5 py-2 text-xs font-semibold text-white hover:bg-ink/85 disabled:opacity-60"
                        >
                          {buyingPromptId === reel.promptPack._id
                            ? 'Unlocking…'
                            : reel.promptPack.priceMinor === 0
                              ? 'Get it free'
                              : `Buy prompt for ₹${(reel.promptPack.priceMinor / 100).toFixed(0)}`}
                        </button>
                      )}
                    </div>
                    {!reel.promptPack.unlocked && <p className="script mt-3 text-inkMuted">{reel.promptPack.previewText}</p>}
                    {!reel.promptPack.unlocked && reel.promptPack.priceMinor > 0 && (
                      <RefundNote className="mt-2" />
                    )}
                    {reel.promptPack.unlocked && <PromptText prompt={reel.promptPack} />}
                  </div>
                )}

                {commentReelId === reel._id && (
                  <div className="mt-4 flex gap-2">
                    <input
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      aria-label="Comment"
                      placeholder="What did you like? (15 letters or more)"
                      className="field"
                    />
                    <button
                      onClick={() => handleEngage(reel, 'comment', commentText)}
                      className="btn px-4 text-sm shrink-0"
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

'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShoppingBag, Sparkles } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { FirstPage, usePagedList } from '@/lib/hooks';
import { promptPath, promptPhotoId, videoPath } from '@/lib/paths';
import { buyPromptPack } from '@/lib/razorpay';
import { useAuth } from '@/context/AuthContext';
import { CoverImage } from '@/components/CoverImage';
import { EmptyState, LoadError, LoadMoreButton } from '@/components/EmptyState';
import { RefundList, RefundNote, RefundRequest, useRefunds } from '@/components/Refunds';
import { HoldButton } from '@/components/motion/HoldButton';
import { failed, Notice, NoticeValue } from '@/components/motion/Notice';
import { SharedPhoto } from '@/components/motion/SharedPhoto';
import { PromptText } from '@/components/PromptText';
import { CARD_GRID, CardGridSkeleton } from '@/components/Skeleton';

export interface StorePack {
  _id: string;
  title: string;
  aiTools: string[];
  previewText: string;
  priceMinor: number;
  salesCount: number;
  seriesId: { title: string; slug: string; coverUrl?: string; genre?: string };
  episodeId: { _id: string; title: string; seasonNumber?: number; episodeNumber: number };
  creatorId?: { _id: string; name: string; creatorChannelName?: string };
}

interface Purchase {
  _id: string;
  paymentMethod?: string;
  createdAt?: string;
  promptPackId: {
    _id: string;
    title: string;
    fullPromptText: string;
    negativePrompt?: string;
    characterSeed?: string;
    cameraSettings?: string;
    audioCue?: string;
    seriesId?: { title: string; slug: string };
  } | null;
}

export function PromptStore({ initial }: { initial: FirstPage<StorePack> | null }) {
  const { user, token } = useAuth();
  const router = useRouter();
  const store = usePagedList<StorePack>('/api/prompts?limit=12', 'packs', null, initial);
  const packs = store.items;
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const { refunds, reload: reloadRefunds } = useRefunds(token);
  const [tab, setTab] = useState<'store' | 'mine'>('store');
  const [buyingId, setBuyingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<NoticeValue | null>(null);

  const loadPurchases = useCallback(async () => {
    if (!token) {
      // Signed out: the next person at this screen must not read them.
      setPurchases([]);
      return;
    }
    try {
      const mine = await apiFetch<{ purchases: Purchase[] }>('/api/prompts/my-purchases', {
        token,
      });
      setPurchases(mine.purchases.filter((p) => p.promptPackId));
    } catch (err) {
      setNotice(failed(err, 'Failed to load your prompts'));
    }
  }, [token]);

  useEffect(() => {
    loadPurchases();
  }, [loadPurchases]);

  const owned = new Set(purchases.map((p) => p.promptPackId?._id));

  const buy = async (pack: StorePack) => {
    if (!token) {
      router.push('/auth?redirect=/prompts');
      return;
    }
    setBuyingId(pack._id);
    setNotice(null);
    try {
      if (pack.priceMinor === 0) {
        await apiFetch(`/api/prompts/${pack._id}/unlock-coins`, { method: 'POST', token });
      } else if (!(await buyPromptPack(pack, token, user))) {
        return;
      }
      await Promise.all([loadPurchases(), reloadRefunds()]);
      setTab('mine');
      setNotice({ tone: 'success', text: 'Unlocked! Your prompt is below.' });
    } catch (err) {
      setNotice(failed(err, 'Purchase failed'));
    } finally {
      setBuyingId(null);
    }
  };

  const remove = async (pack: StorePack) => {
    setNotice(null);
    // Gone from the screen at once; it comes back if the server refuses.
    store.setItems((prev) => prev.filter((p) => p._id !== pack._id));
    try {
      await apiFetch(`/api/prompts/${pack._id}/archive`, { method: 'POST', token });
      setNotice({
        tone: 'success',
        text: 'Removed from the store. People who bought it can still see it.',
      });
    } catch (err) {
      store.reload();
      setNotice(failed(err, 'Could not remove the prompt'));
    }
  };

  const tabClass = (active: boolean) =>
    `h-11 rounded-full px-4 text-sm font-medium transition-colors ${
      active
        ? 'bg-ink text-white'
        : 'border border-stoneBorder bg-white text-inkMuted hover:bg-sand'
    }`;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="font-serif text-3xl font-semibold text-ink sm:text-4xl">Prompt Store</h1>
      <p className="mt-2 text-sm text-inkMuted">
        Liked a video? Buy the exact prompt that made it. Creators keep 80% of every sale.
      </p>
      <div className="mt-6 flex gap-2">
        <button type="button" onClick={() => setTab('store')} className={tabClass(tab === 'store')}>
          All prompts
        </button>
        <button type="button" onClick={() => setTab('mine')} className={tabClass(tab === 'mine')}>
          My prompts ({purchases.length})
        </button>
      </div>
      <Notice value={notice} className="mt-4" />

      {tab === 'store' ? (
        <div className="mt-8">
          <RefundNote className="mb-5 max-w-2xl" />
          {store.error ? (
            <LoadError message={store.error} onRetry={store.reload} />
          ) : store.loading ? (
            <CardGridSkeleton label="Loading prompts" />
          ) : packs.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title="No prompts are on sale yet"
              text="Made an AI video? Upload it with its prompt and be the first to sell one."
              action={{ label: 'Open Creator Studio', href: '/creator' }}
            />
          ) : (
            <div className={CARD_GRID}>
              {packs.map((pack) => (
                <article
                  key={pack._id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-stoneBorder bg-white"
                >
                  {/* The title below is the same link, so screen readers and the Tab key skip this one. */}
                  <Link
                    href={promptPath(pack.seriesId.slug, pack.episodeId)}
                    tabIndex={-1}
                    aria-hidden
                    className="block rounded-t-2xl"
                  >
                    <SharedPhoto
                      id={promptPhotoId(pack.seriesId.slug, pack.episodeId)}
                      side="card"
                      className="aspect-[16/10] overflow-hidden bg-sand"
                    >
                      <CoverImage src={pack.seriesId.coverUrl} alt="" />
                    </SharedPhoto>
                  </Link>
                  <div className="flex flex-1 flex-col p-5">
                    <h2 className="font-serif text-lg font-semibold text-ink">
                      <Link
                        href={promptPath(pack.seriesId.slug, pack.episodeId)}
                        className="hover:text-terracotta"
                      >
                        {pack.title}
                      </Link>
                    </h2>
                    <p className="mt-1 text-xs text-inkLight">
                      {pack.creatorId?.creatorChannelName || pack.creatorId?.name}
                      {' • '}
                      <Link
                        href={videoPath(pack.seriesId.slug, pack.episodeId)}
                        className="text-petrol hover:underline"
                      >
                        Watch the video: {pack.seriesId.title}, Ep {pack.episodeId.episodeNumber}
                      </Link>
                    </p>
                    <p className="mt-2 flex-1 text-sm text-inkMuted">{pack.previewText}</p>
                    {pack.aiTools.length > 0 && (
                      <p className="mt-2 text-xs text-inkLight">{pack.aiTools.join(', ')}</p>
                    )}
                    {owned.has(pack._id) ? (
                      <button
                        type="button"
                        onClick={() => setTab('mine')}
                        className="mt-4 min-h-11 rounded-xl border border-stoneBorder text-sm font-semibold text-petrol"
                      >
                        View prompt
                      </button>
                    ) : user && pack.creatorId?._id === user.id ? (
                      <p className="mt-4 py-2 text-center text-sm font-semibold text-inkMuted">
                        Your prompt • {pack.salesCount} sold
                      </p>
                    ) : (
                      <button
                        type="button"
                        disabled={buyingId === pack._id}
                        onClick={() => buy(pack)}
                        className="mt-4 min-h-11 rounded-xl bg-petrol text-sm font-semibold text-white hover:bg-petrol/90 disabled:opacity-60"
                      >
                        {buyingId === pack._id
                          ? 'Please wait...'
                          : pack.priceMinor === 0
                            ? 'Get free'
                            : `Buy • ₹${(pack.priceMinor / 100).toFixed(0)}`}
                      </button>
                    )}
                    {user && (user.role === 'admin' || pack.creatorId?._id === user.id) && (
                      <div className="mt-2 grid">
                        <HoldButton label="Hold to remove from store" onConfirm={() => remove(pack)} />
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
          {store.hasMore && !store.loading && (
            <LoadMoreButton loading={store.loadingMore} onClick={store.loadMore} />
          )}
        </div>
      ) : purchases.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon={ShoppingBag}
            title={user ? 'No prompts yet' : 'Sign in to see your prompts'}
            text="Every prompt you buy stays here, ready to copy."
            action={
              user
                ? { label: 'See all prompts', onClick: () => setTab('store') }
                : { label: 'Sign in', href: '/auth?redirect=/prompts' }
            }
          />
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {purchases.map(({ promptPackId: pack, ...purchase }) =>
            pack ? (
              <article key={purchase._id} className="rounded-2xl border border-stoneBorder bg-white p-5">
                <h2 className="font-serif text-lg font-semibold text-ink">{pack.title}</h2>
                <PromptText prompt={pack} />
                <RefundRequest
                  token={token}
                  purchase={purchase}
                  refunds={refunds}
                  onDone={async () => {
                    await Promise.all([loadPurchases(), reloadRefunds()]);
                  }}
                />
              </article>
            ) : null,
          )}
        </div>
      )}
      {tab === 'mine' && <RefundList refunds={refunds} />}
    </div>
  );
}

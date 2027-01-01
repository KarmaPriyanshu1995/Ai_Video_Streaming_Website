'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShoppingBag, Sparkles } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { FirstPage, usePagedList } from '@/lib/hooks';
import { promptPath, videoPath } from '@/lib/paths';
import { buyPromptPack } from '@/lib/razorpay';
import { useAuth } from '@/context/AuthContext';
import { CoverImage } from '@/components/CoverImage';
import { EmptyState, LoadError, LoadMoreButton } from '@/components/EmptyState';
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
  const [tab, setTab] = useState<'store' | 'mine'>('store');
  const [buyingId, setBuyingId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  const loadPurchases = useCallback(async () => {
    if (!token) return;
    try {
      const mine = await apiFetch<{ purchases: Purchase[] }>('/api/prompts/my-purchases', {
        token,
      });
      setPurchases(mine.purchases.filter((p) => p.promptPackId));
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to load your prompts');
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
    setNotice('');
    try {
      if (pack.priceMinor === 0) {
        await apiFetch(`/api/prompts/${pack._id}/unlock-coins`, { method: 'POST', token });
      } else if (!(await buyPromptPack(pack, token, user))) {
        return;
      }
      await loadPurchases();
      setTab('mine');
      setNotice('Unlocked! Your prompt is below.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Purchase failed');
    } finally {
      setBuyingId(null);
    }
  };

  const remove = async (pack: StorePack) => {
    setNotice('');
    // Gone from the screen at once; it comes back if the server refuses.
    store.setItems((prev) => prev.filter((p) => p._id !== pack._id));
    try {
      await apiFetch(`/api/prompts/${pack._id}/archive`, { method: 'POST', token });
      setNotice('Removed from the store. People who bought it can still see it.');
    } catch (err) {
      store.reload();
      setNotice(err instanceof Error ? err.message : 'Could not remove the prompt');
    }
  };

  const tabClass = (active: boolean) =>
    `rounded px-4 py-2 text-ui font-medium ${
      active
        ? 'bg-surface text-ink'
        : 'border border-line bg-panel text-muted hover:bg-raised'
    }`;

  return (
    <div className="wrap py-12">
      <h1 className="font-display text-section font-semibold text-surface">Prompt Store</h1>
      <p className="mt-2 text-ui text-muted">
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
      {notice && (
        <p role="status" className="mt-4 rounded bg-raised px-4 py-4 text-ui text-surface">
          {notice}
        </p>
      )}

      {tab === 'store' ? (
        <div className="mt-8">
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
                  className="group flex flex-col overflow-hidden rounded border border-line bg-panel transition duration-200 hover:-translate-y-2 hover:border-surface/40"
                >
                  <div className="aspect-[16/10] overflow-hidden bg-raised">
                    <CoverImage src={pack.seriesId.coverUrl} alt={pack.seriesId.title} className="group-hover:scale-105" />
                  </div>
                  <div className="flex flex-1 flex-col p-6">
                    <h2 className="font-display text-title font-semibold text-surface">
                      <Link
                        href={promptPath(pack.seriesId.slug, pack.episodeId)}
                        className="hover:text-accent"
                      >
                        {pack.title}
                      </Link>
                    </h2>
                    <p className="mt-2 text-label text-soft">
                      {pack.creatorId?.creatorChannelName || pack.creatorId?.name}
                      {' • '}
                      <Link
                        href={videoPath(pack.seriesId.slug, pack.episodeId)}
                        className="text-surface hover:underline"
                      >
                        Watch the video: {pack.seriesId.title}, Ep {pack.episodeId.episodeNumber}
                      </Link>
                    </p>
                    <p className="mt-2 flex-1 text-ui text-muted">{pack.previewText}</p>
                    {pack.aiTools.length > 0 && (
                      <p className="mt-2 text-label text-soft">{pack.aiTools.join(', ')}</p>
                    )}
                    {owned.has(pack._id) ? (
                      <button
                        type="button"
                        onClick={() => setTab('mine')}
                        className="mt-4 rounded border border-line py-2 text-ui font-semibold text-surface"
                      >
                        View prompt
                      </button>
                    ) : user && pack.creatorId?._id === user.id ? (
                      <p className="mt-4 py-2 text-center text-ui font-semibold text-muted">
                        Your prompt • {pack.salesCount} sold
                      </p>
                    ) : (
                      <button
                        type="button"
                        disabled={buyingId === pack._id}
                        onClick={() => buy(pack)}
                        className="mt-4 rounded bg-accent py-2 text-ui font-semibold text-ink hover:bg-accentLit disabled:opacity-60"
                      >
                        {buyingId === pack._id
                          ? 'Please wait...'
                          : pack.priceMinor === 0
                            ? 'Get free'
                            : `Buy • ₹${(pack.priceMinor / 100).toFixed(0)}`}
                      </button>
                    )}
                    {user && (user.role === 'admin' || pack.creatorId?._id === user.id) && (
                      <button
                        type="button"
                        onClick={() => remove(pack)}
                        className="mt-2 text-label font-medium text-accent hover:underline"
                      >
                        Remove from store
                      </button>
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
          {purchases.map(({ _id, promptPackId: pack }) =>
            pack ? (
              <article key={_id} className="rounded border border-line bg-panel p-6">
                <h2 className="font-display text-title font-semibold text-surface">{pack.title}</h2>
                <PromptText prompt={pack} />
              </article>
            ) : null,
          )}
        </div>
      )}
    </div>
  );
}

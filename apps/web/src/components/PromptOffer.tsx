'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch, PromptPackItem } from '@/lib/api';
import { buyPromptPack } from '@/lib/razorpay';
import { useAuth } from '@/context/AuthContext';
import { RefundNote } from '@/components/Refunds';
import { failed, Notice, NoticeValue } from '@/components/motion/Notice';
import { PromptText } from '@/components/PromptText';

/** The price and buy button of one prompt, or the prompt itself once the visitor may read it. */
export function PromptOffer({
  seriesId,
  path,
  initial,
}: {
  seriesId: string;
  path: string;
  initial: PromptPackItem;
}) {
  const { user, token } = useAuth();
  const router = useRouter();
  const [pack, setPack] = useState(initial);
  const [buying, setBuying] = useState(false);
  const [notice, setNotice] = useState<NoticeValue | null>(null);

  const load = useCallback(async () => {
    const { packs } = await apiFetch<{ packs: PromptPackItem[] }>(`/api/prompts/series/${seriesId}`, {
      token,
    });
    const mine = packs.find((p) => p.episodeId === initial.episodeId);
    if (mine) setPack(mine);
  }, [seriesId, token, initial.episodeId]);

  useEffect(() => {
    // Signed-out visitors already have everything they may see.
    if (token) load().catch(() => {});
    else setPack(initial);
  }, [token, load, initial]);

  const buy = async () => {
    if (!token) {
      router.push(`/auth?redirect=${encodeURIComponent(path)}`);
      return;
    }
    setBuying(true);
    setNotice(null);
    try {
      if (!(await buyPromptPack(pack, token, user))) return;
      setNotice({
        tone: 'success',
        text: 'Unlocked. It is also saved under My prompts in the Prompt Store.',
      });
      await load();
    } catch (err) {
      setNotice(failed(err, 'Purchase failed'));
    } finally {
      setBuying(false);
    }
  };

  return (
    <div className="mt-6">
      {pack.unlocked ? (
        <PromptText prompt={pack} />
      ) : (
        <button
          type="button"
          disabled={buying}
          onClick={buy}
          className="rounded-xl bg-petrol px-6 py-3 text-sm font-semibold text-white hover:bg-petrol/90 disabled:opacity-60"
        >
          {buying ? 'Please wait...' : `Buy this prompt • ₹${(pack.priceMinor / 100).toFixed(0)}`}
        </button>
      )}
      {!pack.unlocked && pack.priceMinor > 0 && <RefundNote className="mt-3 max-w-xl" />}
      <Notice value={notice} className="mt-4" />
    </div>
  );
}

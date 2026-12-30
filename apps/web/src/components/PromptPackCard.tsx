'use client';

import { FormEvent, useEffect, useState } from 'react';
import { apiFetch, EpisodeItem } from '@/lib/api';
import { EMPTY_PROMPT, PromptDraft, PromptFields } from '@/components/PromptFields';

/** Lets a creator change the prompt on sale for one of a collection's uploaded videos. */
export function PromptPackCard({
  token,
  seriesId,
  itemName,
  uploads,
}: {
  token: string | null;
  seriesId: string;
  /** What this collection holds, such as "part" or "reel". */
  itemName: string;
  /** Goes up after each upload, so the new video appears in the list. */
  uploads: number;
}) {
  const [open, setOpen] = useState(false);
  const [videos, setVideos] = useState<EpisodeItem[]>([]);
  const [episodeId, setEpisodeId] = useState('');
  const [prompt, setPrompt] = useState<PromptDraft>(EMPTY_PROMPT);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!open || !token || !seriesId) {
      setVideos([]);
      setEpisodeId('');
      return;
    }
    let current = true;
    apiFetch<{ episodes: EpisodeItem[] }>(`/api/series/${seriesId}`, { token })
      .then(({ episodes }) => {
        if (!current) return;
        setVideos(episodes);
        setEpisodeId((id) => (episodes.some((v) => v._id === id) ? id : episodes[0]?._id || ''));
      })
      .catch((err) => {
        if (current) setNote({ ok: false, text: err instanceof Error ? err.message : 'Could not load your videos' });
      });
    return () => {
      current = false;
    };
  }, [open, token, seriesId, uploads]);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !episodeId || saving) return;
    setSaving(true);
    setNote(null);
    try {
      await apiFetch('/api/prompts', {
        method: 'POST',
        token,
        body: JSON.stringify({ ...prompt, episodeId }),
      });
      setPrompt(EMPTY_PROMPT);
      setNote({ ok: true, text: 'Prompt saved. New buyers will get this version.' });
    } catch (err) {
      setNote({ ok: false, text: err instanceof Error ? err.message : 'Failed to save the prompt' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl border-2 border-terracotta/30 bg-gradient-to-br from-terracotta/5 to-alabaster p-6">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between text-left"
      >
        <div>
          <span className="inline-flex items-center rounded-full bg-terracotta/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-terracotta">
            💰 You Keep 80%
          </span>
          <h2 className="mt-1 font-serif text-xl font-semibold text-ink">
            Sell Your Director&apos;s Prompt
          </h2>
          <p className="text-xs text-inkMuted">
            Each {itemName} goes on sale with the prompt you add at upload. Change it here any time.
          </p>
        </div>
        <span className="ml-4 shrink-0 rounded-lg border border-stoneBorder bg-white px-3 py-1.5 text-xs font-semibold text-ink">
          {open ? 'Hide' : 'Configure'}
        </span>
      </button>

      {open && (
        <form onSubmit={save} className="mt-5 space-y-4 border-t border-terracotta/20 pt-5">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-inkMuted">Choose the {itemName}</span>
            <select
              required
              value={episodeId}
              onChange={(e) => setEpisodeId(e.target.value)}
              className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-sm"
            >
              {videos.length === 0 && <option value="">Upload a {itemName} first</option>}
              {videos.map((v) => (
                <option key={v._id} value={v._id}>
                  {v.episodeNumber}. {v.title}
                </option>
              ))}
            </select>
          </label>
          <PromptFields value={prompt} onChange={setPrompt} />
          <p className="text-xs text-inkMuted">
            This replaces the current prompt. People who already bought it keep the old version.
          </p>
          <button
            type="submit"
            disabled={!episodeId || saving}
            className="w-full rounded-xl bg-terracotta py-2.5 text-sm font-semibold text-white hover:bg-terracottaHover disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save prompt'}
          </button>
        </form>
      )}
      {note && (
        <p role="status" className={`mt-3 text-sm ${note.ok ? 'text-green-800' : 'text-red-700'}`}>
          {note.text}
        </p>
      )}
    </div>
  );
}

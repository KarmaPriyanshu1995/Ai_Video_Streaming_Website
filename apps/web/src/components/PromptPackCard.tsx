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
    <div className="rounded border-2 border-accent/30 bg-gradient-to-br from-accent/5 to-ink p-6">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between text-left"
      >
        <div>
          <span className="inline-flex items-center rounded bg-accent/10 px-2 py-0 text-label font-bold uppercase tracking-wider text-accent">
            You Keep 80%
          </span>
          <h2 className="mt-2 font-display text-title font-semibold text-surface">
            Sell Your Director&apos;s Prompt
          </h2>
          <p className="text-label text-muted">
            Each {itemName} goes on sale with the prompt you add at upload. Change it here any time.
          </p>
        </div>
        <span className="ml-4 shrink-0 rounded border border-line bg-panel px-4 py-2 text-label font-semibold text-surface">
          {open ? 'Hide' : 'Configure'}
        </span>
      </button>

      {open && (
        <form onSubmit={save} className="mt-6 space-y-4 border-t border-accent/20 pt-6">
          <label className="block">
            <span className="mb-2 block text-label font-semibold text-muted">Choose the {itemName}</span>
            <select
              required
              value={episodeId}
              onChange={(e) => setEpisodeId(e.target.value)}
              className="w-full rounded border border-line bg-ink px-4 py-2 text-ui"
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
          <p className="text-label text-muted">
            This replaces the current prompt. People who already bought it keep the old version.
          </p>
          <button
            type="submit"
            disabled={!episodeId || saving}
            className="w-full rounded bg-accent py-2 text-ui font-semibold text-ink hover:bg-accentLit disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save prompt'}
          </button>
        </form>
      )}
      {note && (
        <p role="status" className={`mt-4 text-ui ${note.ok ? 'text-surface' : 'text-accent'}`}>
          {note.text}
        </p>
      )}
    </div>
  );
}

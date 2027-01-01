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
    <div className="border-t-2 border-ink pt-5">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between text-left"
      >
        <div>
          <h2 className="text-2xl">
            Change the prompt on sale
          </h2>
          <p className="text-base text-inkMuted">
            Each {itemName} goes on sale with the prompt you add at upload. Change it here any time.
          </p>
        </div>
        <span className="link ml-4 shrink-0">
          {open ? 'Hide' : 'Open'}
        </span>
      </button>

      {open && (
        <form onSubmit={save} className="mt-5 space-y-4 border-t border-stoneBorder pt-5">
          <label className="block">
            <span className="mb-1 block text-base font-semibold">Choose the {itemName}</span>
            <select
              required
              value={episodeId}
              onChange={(e) => setEpisodeId(e.target.value)}
              className="field"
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
          <p className="text-base text-inkMuted">
            This replaces the current prompt. People who already bought it keep the old version.
          </p>
          <button
            type="submit"
            disabled={!episodeId || saving}
            className="btn btn-accent w-full"
          >
            {saving ? 'Saving…' : 'Save prompt'}
          </button>
        </form>
      )}
      {note && (
        <p role="status" className={`mt-3 text-sm ${note.ok ? 'text-ink' : 'text-danger'}`}>
          {note.text}
        </p>
      )}
    </div>
  );
}

import { PromptPack } from './models/PromptPack.js';

const text = (value, max = 20000) => String(value || '').trim().slice(0, max);

const words = new Intl.Segmenter('en', { granularity: 'word' });

/** Why this can't be a real prompt, or '' if it reads like one. Works in any language. */
export function promptProblem(value) {
  const plain = String(value || '').replace(/https?:\/\/\S+/gi, ' ').trim();
  if (plain.length < 20) return 'Enter the prompt you used to make this video (at least 20 characters).';
  const found = new Set();
  for (const { segment, isWordLike } of words.segment(plain)) {
    if (isWordLike) found.add(segment.toLowerCase());
  }
  return found.size < 5 ? 'Write the full prompt in words, not a link or repeated text.' : '';
}

// Reads the prompt a creator enters for a video. Returns { error } or { fields }.
export function readPromptFields(body = {}) {
  const fullPromptText = text(body.fullPromptText);
  const problem = promptProblem(fullPromptText);
  if (problem) return { error: problem };
  const priceMinor = Math.round(Number(body.priceMinor ?? 4900));
  if (!Number.isInteger(priceMinor) || (priceMinor !== 0 && (priceMinor < 2900 || priceMinor > 99900))) {
    return { error: 'Prompt price must be Free (₹0) or between ₹29 and ₹999.' };
  }
  return {
    fields: {
      fullPromptText,
      priceMinor,
      previewText: text(body.previewText, 300) || 'The exact prompt used to make this video.',
      negativePrompt: text(body.negativePrompt),
      characterSeed: text(body.characterSeed),
      cameraSettings: text(body.cameraSettings),
      audioCue: text(body.audioCue),
    },
  };
}

// Each video has one prompt on sale. A new version replaces the old one in the store,
// while people who bought the old version keep it.
export async function savePromptForEpisode(series, episode, fields) {
  await PromptPack.updateMany(
    { episodeId: episode._id, status: 'active' },
    { $set: { status: 'archived' } }
  );
  return PromptPack.create({
    ...fields,
    title: text(`${episode.title} — Prompt`, 120),
    aiTools: series.aiStack || [],
    seriesId: series._id,
    episodeId: episode._id,
    creatorId: series.creatorId,
  });
}

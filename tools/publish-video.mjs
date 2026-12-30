#!/usr/bin/env node
// Publishes one finished video, with the prompt that made it, to the website.
//
//   node publish-video.mjs video.json --check   checks the file and sends nothing
//   node publish-video.mjs video.json           publishes it
//
// Needs Node 20 or later and two environment variables: STORYLOOM_API_URL and PUBLISH_KEY.
// Running it again with the same "id" is safe: the video is never published twice.
import { execFileSync } from 'node:child_process';
import { openAsBlob, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const VIDEO_TYPES = { '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm' };
const COVER_TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};
const RATIOS = { '16:9': 16 / 9, '9:16': 9 / 16, '21:9': 21 / 9, '4:5': 4 / 5, '1:1': 1 };

const fail = (message) => {
  console.error(`Not published: ${message}`);
  process.exit(1);
};

const [manifestPath, flag] = process.argv.slice(2);
if (!manifestPath) fail('give the path of the video.json file.');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const { id, video, title, description = '', prompt, priceRupees, series, accessType = 'free' } = manifest;
const fromManifest = (file) => path.resolve(path.dirname(manifestPath), file);

if (!/^[\w-]{3,80}$/.test(id || '')) fail('"id" must be 3 to 80 letters, digits, - or _.');
if (!title) fail('"title" is missing.');
if (String(prompt || '').trim().length < 20) fail('"prompt" must hold the prompt that made the video.');
if (!(priceRupees === 0 || (Number.isInteger(priceRupees) && priceRupees >= 29 && priceRupees <= 999))) {
  fail('"priceRupees" must be 0, or a whole number from 29 to 999.');
}
if (!series?.title) fail('"series.title" is missing.');
if (!['free', 'ad_locked', 'timer_locked'].includes(accessType)) fail('"accessType" is not valid.');
const videoType = VIDEO_TYPES[path.extname(video || '').toLowerCase()];
if (!videoType) fail('"video" must be an .mp4, .mov or .webm file.');
const videoPath = fromManifest(video);
if (statSync(videoPath).size > 250 * 1024 * 1024) fail('the video is over 250 MB.');

// Read the real size and length, so the website shows the right player.
function probe() {
  const { width, height, durationSec } = manifest;
  if (width && height && durationSec) return { width, height, durationSec };
  try {
    const out = JSON.parse(
      execFileSync('ffprobe', [
        '-v', 'error', '-select_streams', 'v:0',
        '-show_entries', 'stream=width,height:format=duration', '-of', 'json', videoPath,
      ], { encoding: 'utf8' })
    );
    const stream = out.streams[0];
    return {
      width: stream.width,
      height: stream.height,
      durationSec: Math.round(Number(out.format.duration)),
    };
  } catch {
    return fail('ffprobe could not read the video. Add "width", "height" and "durationSec" to the file.');
  }
}
const size = probe();
const aspectRatio = Object.keys(RATIOS).reduce((best, name) =>
  Math.abs(RATIOS[name] - size.width / size.height) < Math.abs(RATIOS[best] - size.width / size.height)
    ? name
    : best
);

if (flag === '--check') {
  console.log(`OK: "${title}", ${size.durationSec} s, ${aspectRatio}, prompt at ₹${priceRupees}. Nothing was sent.`);
  process.exit(0);
}

const base = (process.env.STORYLOOM_API_URL || '').replace(/\/$/, '');
const key = process.env.PUBLISH_KEY || '';
if (!base || !key) fail('set STORYLOOM_API_URL and PUBLISH_KEY first.');
if (!/^https:\/\//.test(base) && !/^http:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(base)) {
  fail('STORYLOOM_API_URL must start with https://');
}

async function api(route, options = {}) {
  const res = await fetch(`${base}${route}`, { ...options, headers: { 'X-Publish-Key': key } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) fail(`${body.error || 'the website answered with an error'} (${res.status})`);
  return body;
}

function form(fields) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    if (value !== undefined && value !== '') data.append(name, String(value));
  }
  return data;
}

const mine = (await api('/api/series/creator/mine')).series;
let target = mine.find((s) => s.title.trim().toLowerCase() === series.title.trim().toLowerCase());
if (!target) {
  if (!series.synopsis || !series.genre) {
    fail(`the series "${series.title}" is new, so it needs "synopsis" and "genre".`);
  }
  const data = form({
    title: series.title,
    synopsis: series.synopsis,
    genre: series.genre,
    language: series.language || 'Hindi',
    aiStack: (series.aiTools || []).join(','),
    aspectRatio,
  });
  if (series.cover) {
    const type = COVER_TYPES[path.extname(series.cover).toLowerCase()];
    if (!type) fail('"series.cover" must be a .jpg, .png or .webp file.');
    data.append('cover', await openAsBlob(fromManifest(series.cover), { type }), path.basename(series.cover));
  }
  target = (await api('/api/series', { method: 'POST', body: data })).series;
}

const data = form({
  sourceId: id,
  seriesId: target._id,
  title,
  description,
  accessType,
  aspectRatio,
  videoWidth: size.width,
  videoHeight: size.height,
  durationSec: size.durationSec,
  fullPromptText: prompt,
  priceMinor: priceRupees * 100,
  previewText: manifest.promptTeaser,
});
data.append('video', await openAsBlob(videoPath, { type: videoType }), path.basename(videoPath));
const result = await api('/api/episodes', { method: 'POST', body: data });

console.log(
  JSON.stringify(
    {
      published: true,
      alreadyThere: Boolean(result.alreadyPublished),
      visibleToViewers: target.status === 'approved',
      note:
        target.status === 'approved'
          ? undefined
          : 'The series is waiting for approval in the admin panel. Approve it once; later videos in it appear at once.',
      path: `/series/${target.slug}?ep=${result.episode._id}`,
    },
    null,
    2
  )
);

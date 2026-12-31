import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import sharp from 'sharp';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { seedDatabaseIfEmpty } from '../src/seed.js';
import { replaceDeadSampleLinks } from '../src/sampleVideos.js';
import { VIDEOS_DIR } from '../src/middleware/upload.js';
import { Episode } from '../src/models/Episode.js';
import { ReelItem } from '../src/models/ReelItem.js';
import { Series } from '../src/models/Series.js';

const VIDEO = Buffer.from('not a real video, but enough bytes to follow around');
const PICTURE = await sharp({
  create: { width: 1600, height: 900, channels: 3, background: '#884422' },
})
  .png()
  .toBuffer();
const R2 = {
  r2AccountId: 'test-account',
  r2AccessKeyId: 'test-key',
  r2SecretAccessKey: 'test-secret',
  r2Bucket: 'media',
};

let server;
let baseUrl;
let bucketServer;
let bucketFails = false;
const bucket = new Map();
let creatorToken;
let seriesId;
let slug;
let nextEpisode = 50;

async function listen(handler) {
  const srv = http.createServer(handler);
  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
  return srv;
}

// Stands in for R2: stores objects and serves only signed reads.
function bucketHandler(req, res) {
  const url = new URL(req.url, 'http://bucket');
  const key = decodeURIComponent(url.pathname).replace('/media/', '');
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    if (bucketFails) return res.writeHead(403).end();
    if (req.method === 'PUT') {
      bucket.set(key, { body: Buffer.concat(chunks), type: req.headers['content-type'] });
      return res.writeHead(200).end();
    }
    if (req.method === 'DELETE') {
      bucket.delete(key);
      return res.writeHead(204).end();
    }
    if (!url.searchParams.get('X-Amz-Signature')) return res.writeHead(403).end();
    const object = bucket.get(key);
    if (!object) return res.writeHead(404).end();
    return res.writeHead(200, { 'Content-Type': object.type }).end(object.body);
  });
}

async function withEnv(overrides, fn) {
  const saved = { ...env };
  Object.assign(env, overrides);
  try {
    await fn();
  } finally {
    Object.assign(env, saved);
  }
}

const withR2 = (fn) =>
  withEnv({ ...R2, r2Endpoint: `http://127.0.0.1:${bucketServer.address().port}` }, fn);

const auth = (token) => (token ? { Authorization: `Bearer ${token}` } : {});

async function login(email) {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'Demo@1234' }),
  });
  assert.equal(res.status, 200);
  return (await res.json()).token;
}

function uploadEpisode(episodeNumber, accessType = 'ad_locked') {
  const form = new FormData();
  form.append('seriesId', seriesId);
  form.append('episodeNumber', String(episodeNumber));
  form.append('title', `Upload ${episodeNumber}`);
  form.append('accessType', accessType);
  form.append('fullPromptText', 'Slow push-in on a rain-soaked station at dawn.');
  form.append('video', new Blob([VIDEO], { type: 'video/mp4' }), 'clip.mp4');
  return fetch(`${baseUrl}/api/episodes`, {
    method: 'POST',
    headers: auth(creatorToken),
    body: form,
  });
}

async function loadEpisode(id, token) {
  const res = await fetch(`${baseUrl}/api/series/${slug}`, { headers: auth(token) });
  const text = await res.text();
  return { episode: JSON.parse(text).episodes.find((ep) => ep._id === id), text };
}

// The staged file is removed as the response closes, which can be just after fetch returns.
async function assertNoLocalCopy(filename) {
  const file = path.join(VIDEOS_DIR, filename);
  for (let i = 0; i < 40 && fs.existsSync(file); i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  assert.equal(fs.existsSync(file), false);
}

test.before(async () => {
  await connectDatabase();
  await seedDatabaseIfEmpty();
  server = await listen(createApp());
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  bucketServer = await listen(bucketHandler);
  creatorToken = await login('creator@storyloom.in');
  const series = await Series.findOne({ slug: 'the-monsoon-postman' }).lean();
  seriesId = String(series._id);
  slug = series.slug;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await new Promise((resolve) => bucketServer.close(resolve));
  await disconnectDatabase();
});

test('uploaded videos go to R2 and only viewers who may watch get a working link', async () => {
  await withR2(async () => {
    const res = await uploadEpisode(nextEpisode++);
    assert.equal(res.status, 201);
    const { episode } = await res.json();
    const key = `videos/${episode.videoFilename}`;
    assert.deepEqual(bucket.get(key).body, VIDEO);
    assert.equal(bucket.get(key).type, 'video/mp4');
    await assertNoLocalCopy(episode.videoFilename);

    // Guests and viewers without an unlock learn nothing about where the video is
    const viewerToken = await login('viewer@storyloom.in');
    for (const token of [undefined, viewerToken]) {
      const { episode: locked, text } = await loadEpisode(episode._id, token);
      assert.equal(locked.isUnlocked, false);
      assert.equal('videoUrl' in locked, false);
      assert.equal(text.includes(episode.videoFilename), false);
      const watch = await fetch(`${baseUrl}/api/episodes/${episode._id}/watch`, {
        headers: auth(token),
      });
      assert.equal(watch.status, 403);
    }
    // Knowing the file name does not help either
    const streamPath = `/api/episodes/stream/${episode.videoFilename}`;
    assert.equal((await fetch(baseUrl + streamPath)).status, 404);
    assert.equal((await fetch(`${baseUrl}/uploads/${key}`)).status, 404);

    const unlock = await fetch(`${baseUrl}/api/unlocks/${episode._id}/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...auth(viewerToken) },
      body: JSON.stringify({ method: 'ad_reward' }),
    });
    assert.ok(unlock.ok);

    const { episode: unlocked } = await loadEpisode(episode._id, viewerToken);
    const link = new URL(unlocked.videoUrl);
    const expires = Number(link.searchParams.get('X-Amz-Expires'));
    assert.ok(expires > 0 && expires <= 12 * 60 * 60);
    const played = await fetch(link);
    assert.equal(played.status, 200);
    assert.deepEqual(Buffer.from(await played.arrayBuffer()), VIDEO);
    assert.equal((await fetch(link.origin + link.pathname)).status, 403);

    // The stored address never carries a signature
    assert.equal((await Episode.findById(episode._id).lean()).videoUrl, streamPath);
  });
});

test('covers and ad creatives are stored in R2 and load from their usual address', async () => {
  await withR2(async () => {
    const form = new FormData();
    form.append('file', new Blob([PICTURE], { type: 'image/png' }), 'ad.png');
    const res = await fetch(`${baseUrl}/api/ads/upload-creative`, {
      method: 'POST',
      headers: auth(creatorToken),
      body: form,
    });
    assert.equal(res.status, 201);
    const { mediaUrl } = await res.json();
    assert.ok(bucket.has(mediaUrl.replace('/uploads/', '')));
    const shown = await fetch(baseUrl + mediaUrl);
    assert.equal(shown.status, 200);
    assert.equal(shown.headers.get('content-type'), 'image/webp');
    const small = await sharp(bucket.get(mediaUrl.replace('/uploads/', '').replace('.v2.webp', '-640.v2.webp')).body).metadata();
    assert.deepEqual([small.format, small.width], ['webp', 640]);

    const bad = new FormData();
    bad.append('file', new Blob([VIDEO], { type: 'image/png' }), 'fake.png');
    const refused = await fetch(`${baseUrl}/api/ads/upload-creative`, {
      method: 'POST',
      headers: auth(creatorToken),
      body: bad,
    });
    assert.equal(refused.status, 400);

    const cover = new FormData();
    for (const [k, v] of Object.entries({ title: 'Cover test', synopsis: 'x', genre: 'Drama' })) {
      cover.append(k, v);
    }
    cover.append('cover', new Blob([PICTURE], { type: 'image/jpeg' }), 'cover.jpg');
    const seriesRes = await fetch(`${baseUrl}/api/series`, {
      method: 'POST',
      headers: auth(creatorToken),
      body: cover,
    });
    assert.equal(seriesRes.status, 201);
    const { series } = await seriesRes.json();
    assert.equal((await fetch(baseUrl + series.coverUrl)).status, 200);
  });
});

test('a failed upload saves no episode, and a rejected episode leaves no file behind', async () => {
  await withR2(async () => {
    const number = nextEpisode++;
    bucketFails = true;
    try {
      const failed = await uploadEpisode(number);
      assert.equal(failed.status, 502);
      assert.equal(await Episode.countDocuments({ seriesId, episodeNumber: number }), 0);
    } finally {
      bucketFails = false;
    }

    assert.equal((await uploadEpisode(number)).status, 201);
    const before = bucket.size;
    assert.equal((await uploadEpisode(number)).status, 409);
    assert.equal(bucket.size, before);
  });
});

test('an uploaded reel is kept in R2, sells its own prompt, and needs one', async () => {
  const uploadReel = async (fields, withFile = true) => {
    const login = await fetch(`${baseUrl}/api/auth/upload-token`, {
      method: 'POST',
      headers: auth(creatorToken),
    });
    const { uploadToken } = await login.json();
    const form = new FormData();
    Object.entries(fields).forEach(([key, value]) => form.append(key, value));
    if (withFile) form.append('video', new Blob([VIDEO], { type: 'video/mp4' }), 'reel.mp4');
    return fetch(`${baseUrl}/api/reels`, { method: 'POST', headers: auth(uploadToken), body: form });
  };
  const fullPromptText = 'Handheld shot of a chai stall at sunrise, steam in the light.';

  await withR2(async () => {
    const before = bucket.size;
    assert.equal((await uploadReel({ title: 'No prompt' })).status, 400);
    assert.equal((await uploadReel({ title: 'Bad link', fullPromptText, videoUrl: 'javascript:1' }, false)).status, 400);
    assert.equal(bucket.size, before);
    bucketFails = true;
    try {
      assert.equal((await uploadReel({ title: 'Lost', fullPromptText })).status, 502);
    } finally {
      bucketFails = false;
    }
    assert.equal(await ReelItem.countDocuments({ title: 'Lost' }), 0);

    const res = await uploadReel({ title: 'Chai at Sunrise', fullPromptText });
    assert.equal(res.status, 201);
    const { reel } = await res.json();
    assert.ok(bucket.has(`media/videos/${reel.videoFilename}`) || bucket.has(`videos/${reel.videoFilename}`));
    await assertNoLocalCopy(reel.videoFilename);
    assert.equal((await uploadReel({ title: 'Second reel', fullPromptText })).status, 201);

    // A guest can play it, and sees that its prompt is for sale but not the prompt itself.
    const text = await (await fetch(`${baseUrl}/api/reels`)).text();
    const listed = JSON.parse(text).reels.find((r) => r._id === reel._id);
    const played = await fetch(listed.videoUrl);
    assert.deepEqual(Buffer.from(await played.arrayBuffer()), VIDEO);
    assert.equal(listed.promptPack.unlocked, false);
    assert.ok(!text.includes(fullPromptText));
  });
  await Promise.all([
    ReelItem.deleteMany({ title: { $in: ['Chai at Sunrise', 'Second reel'] } }),
    Episode.deleteMany({ title: { $in: ['Chai at Sunrise', 'Second reel'] } }),
  ]);
});

test('production without R2 refuses uploads instead of losing them', async () => {
  await withEnv({ isProd: true }, async () => {
    const number = nextEpisode++;
    assert.equal((await uploadEpisode(number)).status, 503);
    assert.equal(await Episode.countDocuments({ seriesId, episodeNumber: number }), 0);
  });
});

test('development without R2 keeps files on local disk and still plays them', async () => {
  const res = await uploadEpisode(nextEpisode++, 'free');
  assert.equal(res.status, 201);
  const { episode } = await res.json();
  const file = path.join(VIDEOS_DIR, episode.videoFilename);
  try {
    assert.ok(fs.existsSync(file));
    const { episode: listed } = await loadEpisode(episode._id);
    const played = await fetch(baseUrl + listed.videoUrl);
    assert.deepEqual(Buffer.from(await played.arrayBuffer()), VIDEO);
  } finally {
    fs.rmSync(file, { force: true });
  }
});

test('sample episodes play, and old dead sample links are replaced', async () => {
  const dead =
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4';
  const [ep, reel] = await Promise.all([Episode.findOne(), ReelItem.findOne()]);
  await Episode.updateOne({ _id: ep._id }, { videoUrl: dead });
  await ReelItem.updateOne({ _id: reel._id }, { videoUrl: dead });
  await replaceDeadSampleLinks();

  const items = [
    ...(await Episode.find({ videoFilename: '' }).lean()),
    ...(await ReelItem.find().lean()),
  ];
  const urls = new Set(items.map((i) => i.videoUrl));
  assert.ok(urls.size >= 3);
  for (const url of urls) {
    const res = await fetch(baseUrl + url, { headers: { Range: 'bytes=0-99' } });
    assert.equal(res.status, 206, url);
    assert.equal(res.headers.get('content-type'), 'video/mp4');
  }
});

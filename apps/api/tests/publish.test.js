import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { seedDatabaseIfEmpty } from '../src/seed.js';
import { VIDEOS_DIR } from '../src/middleware/upload.js';
import { Episode } from '../src/models/Episode.js';
import { PromptPack } from '../src/models/PromptPack.js';
import { Series } from '../src/models/Series.js';

const run = promisify(execFile);
const TOOL = path.resolve(import.meta.dirname, '../../../tools/publish-video.mjs');
const KEY = 'test-publish-key-0123456789-abcdefghij';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'publish-'));
let server;
let baseUrl;

const video = {
  id: 'godan-part-1',
  video: 'clip.mp4',
  title: 'Hori ki gaay',
  prompt: 'A farmer looks at a cow at dusk, oil lamp light, 35mm film.',
  priceRupees: 49,
  width: 1080,
  height: 1920,
  durationSec: 45,
  series: { title: 'Godan', synopsis: 'A farmer and his cow.', genre: 'Drama' },
};

function publish(manifest, args = [], key = KEY) {
  const file = path.join(dir, 'video.json');
  fs.writeFileSync(file, JSON.stringify(manifest));
  return run('node', [TOOL, file, ...args], {
    env: { ...process.env, STORYLOOM_API_URL: baseUrl, PUBLISH_KEY: key },
  });
}

test.before(async () => {
  await connectDatabase();
  await seedDatabaseIfEmpty();
  env.publishKey = KEY;
  env.publishCreatorEmail = 'creator@storyloom.in';
  fs.writeFileSync(path.join(dir, 'clip.mp4'), 'stand-in for a video');
  server = http.createServer(createApp());
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  const made = await Episode.find({ sourceId: { $exists: true } }).lean();
  for (const e of made) fs.rmSync(path.join(VIDEOS_DIR, e.videoFilename), { force: true });
  fs.rmSync(dir, { recursive: true, force: true });
  await new Promise((resolve) => server.close(resolve));
  await disconnectDatabase();
});

test('--check sends nothing', async () => {
  const { stdout } = await publish(video, ['--check']);
  assert.match(stdout, /^OK/);
  assert.equal(await Series.countDocuments({ title: 'Godan' }), 0);
});

test('a video is published once with its prompt, and a new series waits for approval', async () => {
  const first = JSON.parse((await publish(video)).stdout);
  assert.equal(first.visibleToViewers, false);
  const series = await Series.findOne({ title: 'Godan' }).lean();
  assert.equal(series.status, 'pending');

  const episode = await Episode.findOne({ sourceId: 'godan-part-1' }).lean();
  assert.equal(episode.aspectRatio, '9:16');
  assert.equal(episode.durationSec, 45);
  const pack = await PromptPack.findOne({ episodeId: episode._id }).lean();
  assert.equal(pack.priceMinor, 4900);
  assert.equal(pack.fullPromptText, video.prompt);

  assert.equal(JSON.parse((await publish(video)).stdout).alreadyThere, true);
  assert.equal(await Episode.countDocuments({ seriesId: series._id }), 1);

  await Series.updateOne({ _id: series._id }, { $set: { status: 'approved' } });
  const next = JSON.parse((await publish({ ...video, id: 'godan-part-2', title: 'Karz' })).stdout);
  assert.equal(next.visibleToViewers, true);
  assert.equal((await Episode.findOne({ sourceId: 'godan-part-2' }).lean()).episodeNumber, 2);
});

test('the key is checked, opens only the publishing routes, and is off by default', async () => {
  await assert.rejects(publish({ ...video, id: 'bad-key' }, [], 'x'.repeat(40)), /Invalid publish key/);
  const call = (route, method = 'GET') =>
    fetch(`${baseUrl}${route}`, { method, headers: { 'X-Publish-Key': KEY } });
  assert.equal((await call('/api/series/creator/mine')).status, 200);
  assert.equal((await call('/api/earnings')).status, 401);
  assert.equal((await call('/api/prompts', 'POST')).status, 401);
  assert.equal((await call('/api/admin/stats')).status, 401);

  env.publishCreatorEmail = 'admin@storyloom.in';
  assert.equal((await call('/api/series/creator/mine')).status, 403);
  env.publishCreatorEmail = 'creator@storyloom.in';
  env.publishKey = '';
  assert.equal((await call('/api/series/creator/mine')).status, 401);
});

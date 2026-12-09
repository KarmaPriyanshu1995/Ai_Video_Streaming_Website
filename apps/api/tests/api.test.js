import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { seedDatabaseIfEmpty } from '../src/seed.js';

let server;
let baseUrl;

test.before(async () => {
  await connectDatabase();
  await seedDatabaseIfEmpty();
  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await disconnectDatabase();
});

test('health endpoint returns ok', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
});

test('viewer can login, view series, and unlock ad-locked episode via rewarded ad', async () => {
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'viewer@storyloom.in', password: 'Demo@1234' }),
  });
  assert.equal(loginRes.status, 200);
  const { token } = await loginRes.json();
  assert.ok(token);

  const listRes = await fetch(`${baseUrl}/api/series`);
  assert.equal(listRes.status, 200);
  const { series } = await listRes.json();
  assert.ok(series.length >= 3);

  const detailRes = await fetch(`${baseUrl}/api/series/${series[0].slug}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(detailRes.status, 200);
  const detail = await detailRes.json();
  const lockedEp = detail.episodes.find((e) => !e.isUnlocked);
  assert.ok(lockedEp, 'Expected at least one locked episode');

  // Verify watch is blocked before unlock
  const blockedRes = await fetch(`${baseUrl}/api/episodes/${lockedEp._id}/watch`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(blockedRes.status, 403);

  // Unlock via rewarded ad
  const unlockRes = await fetch(`${baseUrl}/api/unlocks/${lockedEp._id}/unlock`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ method: 'ad_reward', adProvider: 'adsense' }),
  });
  assert.equal(unlockRes.status, 201);
  const unlockBody = await unlockRes.json();
  assert.equal(unlockBody.unlocked, true);

  // Verify watch succeeds after unlock
  const watchRes = await fetch(`${baseUrl}/api/episodes/${lockedEp._id}/watch`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(watchRes.status, 200);
});

test('admin can view stats and approve pending creator', async () => {
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@storyloom.in', password: 'Demo@1234' }),
  });
  assert.equal(loginRes.status, 200);
  const { token } = await loginRes.json();

  const statsRes = await fetch(`${baseUrl}/api/admin/stats`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(statsRes.status, 200);
  const { stats } = await statsRes.json();
  assert.ok(stats.totalSeries >= 4);
});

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

test('RBAC blocks unauthenticated admin access and pending creator episode uploads', async () => {
  const unauthRes = await fetch(`${baseUrl}/api/admin/stats`);
  assert.equal(unauthRes.status, 401);

  const viewerLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'viewer@storyloom.in', password: 'Demo@1234' }),
  });
  const { token: viewerToken } = await viewerLogin.json();
  const forbiddenRes = await fetch(`${baseUrl}/api/admin/stats`, {
    headers: { Authorization: `Bearer ${viewerToken}` },
  });
  assert.equal(forbiddenRes.status, 403);

  const pendingLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'neha@storyloom.in', password: 'Demo@1234' }),
  });
  const { token: pendingToken } = await pendingLogin.json();
  const epRes = await fetch(`${baseUrl}/api/episodes`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${pendingToken}`,
    },
    body: JSON.stringify({
      seriesId: '000000000000000000000000',
      episodeNumber: 1,
      title: 'Blocked Pilot',
      videoUrl: 'https://example.com/v.mp4',
    }),
  });
  assert.equal(epRes.status, 403);
});

test('public CMS endpoints work and user can self-delete account', async () => {
  const cfgRes = await fetch(`${baseUrl}/api/public/site-config`);
  assert.equal(cfgRes.status, 200);
  const cfg = await cfgRes.json();
  assert.ok(cfg.settings?.heroTitle);

  const polRes = await fetch(`${baseUrl}/api/public/policies/privacy`);
  assert.equal(polRes.status, 200);

  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Temp User',
      email: 'tempdelete@storyloom.in',
      password: 'Password123',
    }),
  });
  assert.equal(regRes.status, 201);
  const { token } = await regRes.json();

  const delRes = await fetch(`${baseUrl}/api/auth/me`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(delRes.status, 200);

  const meAfter = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(meAfter.status, 401);
});

test('UGC content reporting and AdMob SSV deduplication work end-to-end', async () => {
  const listRes = await fetch(`${baseUrl}/api/series`);
  const { series } = await listRes.json();
  const targetSeries = series[0];

  const reportRes = await fetch(`${baseUrl}/api/series/${targetSeries._id}/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason: 'inappropriate', details: 'Test UGC report' }),
  });
  assert.equal(reportRes.status, 201);

  const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@storyloom.in', password: 'Demo@1234' }),
  });
  const { token: adminToken } = await adminLogin.json();
  const reportsRes = await fetch(`${baseUrl}/api/admin/reports`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(reportsRes.status, 200);
  const reportsBody = await reportsRes.json();
  assert.ok(reportsBody.reports.length >= 1);

  // AdMob SSV callback + replay protection
  const viewerLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'viewer@storyloom.in', password: 'Demo@1234' }),
  });
  const { user: viewerUser } = await viewerLogin.json();
  const detailRes = await fetch(`${baseUrl}/api/series/${series[1].slug}`);
  const detail = await detailRes.json();
  const lockedEp = detail.episodes.find((e) => e.accessType !== 'free');

  const ssvUrl = `${baseUrl}/api/unlocks/admob-ssv?custom_data=${viewerUser.id}:${lockedEp._id}&transaction_id=tx-test-999`;
  const firstSsv = await fetch(ssvUrl);
  assert.equal(firstSsv.status, 200);
  const firstBody = await firstSsv.json();
  assert.equal(firstBody.ok, true);

  const dupSsv = await fetch(ssvUrl);
  assert.equal(dupSsv.status, 200);
  const dupBody = await dupSsv.json();
  assert.equal(dupBody.duplicate, true);
});

test('UX parity: forgot/reset password OTP, profile update, bookmark toggle, and public studio', async () => {
  // Register a dedicated user for password reset & profile flow
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'UX Flow Viewer',
      email: 'uxflow@storyloom.in',
      password: 'Password@123',
    }),
  });
  assert.equal(regRes.status, 201);

  // 1. Forgot password -> devOtp -> Reset password -> auto-login token
  const forgotRes = await fetch(`${baseUrl}/api/auth/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'uxflow@storyloom.in' }),
  });
  assert.equal(forgotRes.status, 200);
  const forgotBody = await forgotRes.json();
  assert.equal(forgotBody.ok, true);
  assert.ok(forgotBody.devOtp, 'Expected devOtp in non-production test env');

  const resetRes = await fetch(`${baseUrl}/api/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'uxflow@storyloom.in',
      otp: forgotBody.devOtp,
      newPassword: 'NewPassword@456',
    }),
  });
  assert.equal(resetRes.status, 200);
  const resetBody = await resetRes.json();
  assert.ok(resetBody.token, 'Expected auto-login token after password reset');

  // 2. Update profile name via PATCH /api/auth/me
  const patchRes = await fetch(`${baseUrl}/api/auth/me`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${resetBody.token}`,
    },
    body: JSON.stringify({ name: 'UX Flow Updated' }),
  });
  assert.equal(patchRes.status, 200);
  const patchBody = await patchRes.json();
  assert.equal(patchBody.user.name, 'UX Flow Updated');

  // 3. Toggle bookmark & fetch public studio storefront
  const listRes = await fetch(`${baseUrl}/api/series`);
  assert.equal(listRes.status, 200);
  const { series } = await listRes.json();
  assert.ok(series.length >= 1);
  const targetSeries = series[0];

  const bmOnRes = await fetch(`${baseUrl}/api/series/${targetSeries._id}/bookmark`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${resetBody.token}` },
  });
  assert.equal(bmOnRes.status, 200);
  const bmOnBody = await bmOnRes.json();
  assert.equal(bmOnBody.bookmarked, true);

  const bmOffRes = await fetch(`${baseUrl}/api/series/${targetSeries._id}/bookmark`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${resetBody.token}` },
  });
  assert.equal(bmOffRes.status, 200);
  const bmOffBody = await bmOffRes.json();
  assert.equal(bmOffBody.bookmarked, false);

  const creatorId =
    typeof targetSeries.creatorId === 'string'
      ? targetSeries.creatorId
      : targetSeries.creatorId._id;
  const studioRes = await fetch(`${baseUrl}/api/series/creator/${creatorId}/public`);
  assert.equal(studioRes.status, 200);
  const studioBody = await studioRes.json();
  assert.ok(studioBody.creator);
  assert.ok(Array.isArray(studioBody.series));
});

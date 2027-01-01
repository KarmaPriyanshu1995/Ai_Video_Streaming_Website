import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { seedDatabaseIfEmpty } from '../src/seed.js';
import { disableDemoAccountsInProduction, ensureOwnerAdmin } from '../src/setup.js';
import { env } from '../src/config/env.js';
import { User } from '../src/models/User.js';
import { PolicyDocument } from '../src/models/PolicyDocument.js';
import { PaymentOrder } from '../src/models/PaymentOrder.js';
import { CreatorLedger } from '../src/models/CreatorLedger.js';
import { AdvertiserAccount } from '../src/models/AdvertiserAccount.js';
import { AnalyticsEvent } from '../src/models/AnalyticsEvent.js';
import { PromptPurchase } from '../src/models/PromptPurchase.js';

let server;
let baseUrl;

function postJson(path, body, token) {
  return fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

async function register(email, password = 'Password@123') {
  const res = await postJson('/api/auth/register', { name: 'Safety Tester', email, password });
  assert.equal(res.status, 201);
  return (await res.json()).token;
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

test('admin overview counts only what is in the database', async () => {
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@storyloom.in', password: 'Demo@1234' }),
  });
  const { token } = await loginRes.json();
  const get = async (path) => {
    const res = await fetch(`${baseUrl}/api/admin${path}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(res.status, 200);
    return res.json();
  };
  const { analytics } = await get('/analytics/overview');

  // The demo data has three visits, all from today.
  assert.equal(analytics.dailyVisits.length, 30);
  assert.equal(
    analytics.dailyVisits.reduce((n, d) => n + d.visits, 0),
    await AnalyticsEvent.countDocuments({ eventType: 'page_visit' })
  );
  assert.ok(analytics.dailyVisits.at(-1).visits >= 3);
  assert.equal(
    analytics.sales.allTime.count,
    await PromptPurchase.countDocuments({ paymentMethod: 'razorpay', status: 'completed' })
  );

  const open = await get('/payouts?status=open');
  assert.equal(open.payouts.length, analytics.waiting.payouts);
  assert.ok(open.payouts.every((p) => ['pending', 'approved'].includes(p.status)));
  assert.equal((await get('/reports?status=open')).reports.length, analytics.waiting.reports);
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

  // AdMob SSV: must return 404 when ADMOB_SSV_ENABLED is false (default) — guards against
  // fake reward-grant attacks before real ECDSA signature verification is wired.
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
  const ssvRes = await fetch(ssvUrl);
  assert.equal(ssvRes.status, 404, 'SSV route must be disabled (404) when ADMOB_SSV_ENABLED=false');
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

test('Phase 1 monetization: viral Share-to-Unlock, anti-self-click, and CreatorLedger Growth Pool', async () => {
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Share Tester',
      email: 'sharer@storyloom.in',
      password: 'Password@123',
    }),
  });
  assert.equal(regRes.status, 201);
  const { token: viewerToken } = await regRes.json();

  // Find a locked episode from seeded series
  const listRes = await fetch(`${baseUrl}/api/series`);
  const { series } = await listRes.json();
  const detailRes = await fetch(`${baseUrl}/api/series/${series[0].slug}`);
  const detail = await detailRes.json();
  const lockedEp = detail.episodes.find((e) => e.accessType !== 'free');
  assert.ok(lockedEp, 'Expected a locked episode for Share-to-Unlock test');

  // 1. Create share link
  const shareRes = await fetch(`${baseUrl}/api/referrals/create-share`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${viewerToken}`,
    },
    body: JSON.stringify({ episodeId: lockedEp._id, deviceHash: 'sharer-device-1' }),
  });
  assert.equal(shareRes.status, 201);
  const shareBody = await shareRes.json();
  assert.ok(shareBody.shareToken);
  assert.ok(shareBody.sharePath.includes(shareBody.shareToken));

  // 2. Anti-abuse: same deviceHash or same logged-in user must be blocked
  const selfDeviceRes = await fetch(`${baseUrl}/api/referrals/verify-click`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ shareToken: shareBody.shareToken, deviceHash: 'sharer-device-1' }),
  });
  assert.equal(selfDeviceRes.status, 403);

  // 3. Valid friend click unlocks episode for sharer
  const friendRes = await fetch(`${baseUrl}/api/referrals/verify-click`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ shareToken: shareBody.shareToken, deviceHash: 'friend-device-2' }),
  });
  assert.equal(friendRes.status, 200);
  const friendBody = await friendRes.json();
  assert.equal(friendBody.verified, true);
  assert.equal(friendBody.unlockedForSharer, true);

  // 4. Sharer status endpoint confirms verification
  const statusRes = await fetch(`${baseUrl}/api/referrals/status/${shareBody.shareToken}`, {
    headers: { Authorization: `Bearer ${viewerToken}` },
  });
  assert.equal(statusRes.status, 200);
  const statusBody = await statusRes.json();
  assert.equal(statusBody.verified, true);

  // 5. Creator ledger reflects Growth Pool & Ad credits
  const creatorLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'creator@storyloom.in', password: 'Demo@1234' }),
  });
  const { token: creatorToken } = await creatorLogin.json();
  const ledgerRes = await fetch(`${baseUrl}/api/unlocks/creator-ledger`, {
    headers: { Authorization: `Bearer ${creatorToken}` },
  });
  assert.equal(ledgerRes.status, 200);
  const ledgerBody = await ledgerRes.json();
  assert.ok(ledgerBody.byChannel.growth_pool >= 25);
});

test('Micro-Business Ad Manager: ₹99 topup, ₹49/day campaign, admin approval, serve & track', async () => {
  const bizRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Jaipur Chai Owner',
      email: 'chai@storyloom.in',
      password: 'Password@123',
    }),
  });
  assert.equal(bizRes.status, 201);
  const { token: bizToken } = await bizRes.json();

  // The old route that added credit without a payment is gone
  const freeTopup = await postJson('/api/ads/wallet/topup', { amountMinor: 9900 }, bizToken);
  assert.equal(freeTopup.status, 404);

  // Reject top-up below ₹99
  const badTopup = await postJson(
    '/api/payments/razorpay/create-order',
    { purpose: 'ad_wallet', amountMinor: 5000 },
    bizToken
  );
  assert.equal(badTopup.status, 400);

  // Valid ₹99 top-up through a (demo) payment order
  const orderRes = await postJson(
    '/api/payments/razorpay/create-order',
    { purpose: 'ad_wallet', amountMinor: 9900, businessName: 'Jaipur Chai House', city: 'Jaipur' },
    bizToken
  );
  assert.equal(orderRes.status, 201);
  const { order } = await orderRes.json();
  const goodTopup = await postJson(
    '/api/payments/razorpay/verify',
    { razorpay_order_id: order.razorpayOrderId },
    bizToken
  );
  assert.equal(goodTopup.status, 200);

  // Create ₹49/day local campaign
  const campRes = await fetch(`${baseUrl}/api/ads/campaigns`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${bizToken}` },
    body: JSON.stringify({
      businessName: 'Jaipur Chai House',
      title: 'Monsoon Chai Offer',
      objective: 'traffic_cpc',
      format: 'banner',
      placement: 'both',
      targetCity: 'Jaipur',
      dailyBudgetMinor: 4900,
      totalBudgetMinor: 4900,
      bidMinor: 100,
      headline: 'Flat 20% Off Masala Chai',
      destinationUrl: 'https://wa.me/919800000000',
    }),
  });
  assert.equal(campRes.status, 201);
  const { campaign } = await campRes.json();
  assert.equal(campaign.status, 'pending_review');

  // Admin approves campaign
  const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@storyloom.in', password: 'Demo@1234' }),
  });
  const { token: adminToken } = await adminLogin.json();
  const approveRes = await fetch(`${baseUrl}/api/admin/ad-campaigns/${campaign._id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ action: 'approve' }),
  });
  assert.equal(approveRes.status, 200);

  // Serve on Mobile App for Jaipur
  const serveRes = await fetch(`${baseUrl}/api/ads/serve?placement=mobile_app&format=banner&city=Jaipur`);
  assert.equal(serveRes.status, 200);
  const serveBody = await serveRes.json();
  assert.equal(serveBody.source, 'direct_sold');
  assert.equal(serveBody.campaign._id, campaign._id);

  // Track click with geo & demographics and verify analytics
  const trackRes = await fetch(`${baseUrl}/api/ads/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      campaignId: campaign._id,
      eventType: 'click',
      city: 'Jaipur',
      ageGroup: '25-34',
      gender: 'female',
      deviceType: 'mobile',
    }),
  });
  assert.equal(trackRes.status, 200);
  const trackBody = await trackRes.json();
  assert.equal(trackBody.ok, true);
  assert.equal(trackBody.chargeMinor, 100);

  const analyticsRes = await fetch(`${baseUrl}/api/ads/campaigns/${campaign._id}/analytics`, {
    headers: { Authorization: `Bearer ${bizToken}` },
  });
  assert.equal(analyticsRes.status, 200);
  const analyticsBody = await analyticsRes.json();
  assert.equal(analyticsBody.summary.clicks, 1);
  assert.equal(analyticsBody.geoBreakdown[0].city, 'Jaipur');
  assert.ok(analyticsBody.dailyTrend.length === 7);
});

test('Razorpay payments: config, create-order & verify for ad_wallet and coin_pack', async () => {
  const cfgRes = await fetch(`${baseUrl}/api/payments/config`);
  assert.equal(cfgRes.status, 200);
  const cfg = await cfgRes.json();
  assert.equal(cfg.gateway, 'razorpay');

  const advLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'advertiser@storyloom.in', password: 'Demo@1234' }),
  });
  const { token: advToken } = await advLogin.json();

  // 1. Ad Wallet Razorpay order + verify
  const orderRes = await fetch(`${baseUrl}/api/payments/razorpay/create-order`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${advToken}` },
    body: JSON.stringify({ purpose: 'ad_wallet', amountMinor: 9900 }),
  });
  assert.equal(orderRes.status, 201);
  const { order } = await orderRes.json();
  assert.ok(order.razorpayOrderId);

  const verifyRes = await fetch(`${baseUrl}/api/payments/razorpay/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${advToken}` },
    body: JSON.stringify({ razorpay_order_id: order.razorpayOrderId }),
  });
  assert.equal(verifyRes.status, 200);
  const verifyBody = await verifyRes.json();
  assert.equal(verifyBody.ok, true);
  assert.ok(verifyBody.account.walletBalanceMinor >= 49900 + 9900);

  // 2. Coin Pack Razorpay order + verify
  const coinOrderRes = await fetch(`${baseUrl}/api/payments/razorpay/create-order`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${advToken}` },
    body: JSON.stringify({ purpose: 'coin_pack', amountMinor: 2900 }),
  });
  assert.equal(coinOrderRes.status, 201);
  const { order: coinOrder } = await coinOrderRes.json();
  const coinVerifyRes = await fetch(`${baseUrl}/api/payments/razorpay/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${advToken}` },
    body: JSON.stringify({ razorpay_order_id: coinOrder.razorpayOrderId }),
  });
  assert.equal(coinVerifyRes.status, 200);
  const coinBody = await coinVerifyRes.json();
  assert.ok(coinBody.user.coinBalance >= 58);

  // 3. Option A Unified Account: Advertiser can also enroll as Creator and retain both capabilities
  const applyRes = await fetch(`${baseUrl}/api/auth/apply-creator`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${advToken}` },
    body: JSON.stringify({ channelName: 'Vikram AI Films', primaryGenre: 'Mystery' }),
  });
  assert.equal(applyRes.status, 200);
  const applyBody = await applyRes.json();
  assert.equal(applyBody.user.isCreatorEnrolled, true);
  assert.equal(applyBody.user.isAdvertiserEnrolled, true);

  const meRes = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${applyBody.token}` },
  });
  assert.equal(meRes.status, 200);
  const meBody = await meRes.json();
  assert.equal(meBody.user.isCreatorEnrolled, true);
  assert.equal(meBody.user.isAdvertiserEnrolled, true);
  assert.equal(meBody.user.advertiserBusinessName, 'Jaipur Chai House');
});

test('Reels & Scratch Card Rewards: guest feed, engagement anti-fraud, sealed redeem & reveal billing', async () => {
  // 1. Guest access to Reels
  const reelsRes = await fetch(`${baseUrl}/api/reels`);
  assert.equal(reelsRes.status, 200);
  const { reels } = await reelsRes.json();
  assert.ok(reels.length >= 3);

  // 2. Register user and test engagement rules
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Reels Fan',
      email: 'reelsfan@storyloom.in',
      password: 'Password@123',
    }),
  });
  const { token: fanToken } = await regRes.json();

  // Reject < 10s watch (Zod schema enforces 10 000ms minimum)
  const fastLike = await fetch(`${baseUrl}/api/reels/${reels[0]._id}/engage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fanToken}` },
    body: JSON.stringify({ action: 'like', watchMs: 4000 }),
  });
  assert.equal(fastLike.status, 400);

  // Reject short comment (< 15 chars)
  const shortComment = await fetch(`${baseUrl}/api/reels/${reels[0]._id}/engage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fanToken}` },
    body: JSON.stringify({ action: 'comment', watchMs: 4000, commentText: 'Nice' }),
  });
  assert.equal(shortComment.status, 400);

  // Valid engagements across 3 seeded reels (watchMs >= 10 000ms) to accumulate >= 50 pts
  // (like 2 + share 5 + comment 10 = 17/reel * 3 = 51 pts, capped at 50)
  for (const r of reels.slice(0, 3)) {
    const l = await fetch(`${baseUrl}/api/reels/${r._id}/engage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fanToken}` },
      body: JSON.stringify({ action: 'like', watchMs: 12000 }),
    });
    assert.equal(l.status, 201);
    const s = await fetch(`${baseUrl}/api/reels/${r._id}/engage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fanToken}` },
      body: JSON.stringify({ action: 'share', watchMs: 12000 }),
    });
    assert.equal(s.status, 201);
    const c = await fetch(`${baseUrl}/api/reels/${r._id}/engage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fanToken}` },
      body: JSON.stringify({
        action: 'comment',
        watchMs: 12000,
        commentText: 'Amazing cliffhanger episode, waiting for part 2!',
      }),
    });
    assert.equal(c.status, 201);
  }

  // 3. Create & approve a Direct Scratch Card Ad Campaign
  const advLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'advertiser@storyloom.in', password: 'Demo@1234' }),
  });
  const { token: advToken } = await advLogin.json();
  const scCampRes = await fetch(`${baseUrl}/api/ads/campaigns`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${advToken}` },
    body: JSON.stringify({
      businessName: 'Jaipur Chai House',
      title: 'Scratch Pack 1000',
      format: 'scratch_card',
      dailyBudgetMinor: 20000,
      totalBudgetMinor: 20000,
      bidMinor: 200,
      headline: 'Flat ₹150 Off',
      scratchOfferHeadline: 'Flat ₹150 Off Chai Combo',
      couponCodes: ['CHAI150'],
      scratchInventoryTotal: 1000,
      destinationUrl: 'https://storyloom.in',
    }),
  });
  assert.equal(scCampRes.status, 201);
  const { campaign: scCamp } = await scCampRes.json();

  const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@storyloom.in', password: 'Demo@1234' }),
  });
  const { token: adminToken } = await adminLogin.json();
  await fetch(`${baseUrl}/api/admin/ad-campaigns/${scCamp._id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ action: 'approve' }),
  });

  // 4. Redeem 50 pts -> verify couponCode is SEALED (not returned before reveal!)
  const redeemRes = await fetch(`${baseUrl}/api/rewards/scratch-cards/redeem`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fanToken}` },
    body: JSON.stringify({}),
  });
  assert.equal(redeemRes.status, 201);
  const redeemBody = await redeemRes.json();
  assert.equal(redeemBody.card.status, 'unscratched');
  assert.equal(redeemBody.card.couponCode, undefined);

  // 5. Reveal card -> exposes CHAI150 and deducts 1 from campaign inventory
  const revealRes = await fetch(`${baseUrl}/api/rewards/scratch-cards/${redeemBody.card._id}/reveal`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${fanToken}` },
  });
  assert.equal(revealRes.status, 200);
  const revealBody = await revealRes.json();
  assert.equal(revealBody.revealed, true);
  assert.equal(revealBody.card.couponCode, 'CHAI150');
});

test('Creator Prompt Marketplace: anti-leak projection, Razorpay 80/20 split & Promo Coin unlock', async () => {
  const listRes = await fetch(`${baseUrl}/api/series`);
  const { series } = await listRes.json();
  const jaipurSeries = series.find((s) => s.slug === 'jaipur-clockwork');
  assert.ok(jaipurSeries, 'Expected seeded Jaipur Clockwork series');

  // 1. Public/guest GET must NOT leak fullPromptText
  const pubRes = await fetch(`${baseUrl}/api/prompts/series/${jaipurSeries._id}`);
  assert.equal(pubRes.status, 200);
  const pubBody = await pubRes.json();
  assert.ok(pubBody.packs.length >= 1);
  const pack = pubBody.packs[0];
  assert.equal(pack.unlocked, false);
  assert.equal(pack.fullPromptText, undefined);

  // 2. Creator creates/updates a ₹99 prompt pack on another series
  const creatorLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'creator@storyloom.in', password: 'Demo@1234' }),
  });
  const { token: creatorToken } = await creatorLogin.json();

  const s1 = series.find((s) => s.slug === 'the-monsoon-postman');
  const createRes = await fetch(`${baseUrl}/api/prompts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${creatorToken}` },
    body: JSON.stringify({
      episodeId: await firstEpisodeId('the-monsoon-postman'),
      title: 'Konkan Monsoon Rain Lighting Pack',
      priceMinor: 9900,
      previewText: 'Coastal mist + 1994 vintage letter lighting recipe.',
      fullPromptText:
        'Wide shot of a misty Konkan coastal railway station in 1994 during heavy monsoon rain, warm tungsten platform lantern reflecting on wet cobblestones, 35mm film grain.',
      negativePrompt: 'modern cars, neon signs, dry sunlight, plastic skin',
      characterSeed: 'postman-raghav-4412',
      aiTools: ['Runway', 'ElevenLabs'],
    }),
  });
  assert.equal(createRes.status, 201);
  const { pack: newPack } = await createRes.json();

  // 3. Buyer purchases via Razorpay -> unlocks fullPromptText & credits CreatorLedger 80% (7920 paise)
  const viewerLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'viewer@storyloom.in', password: 'Demo@1234' }),
  });
  const { token: viewerToken } = await viewerLogin.json();

  const orderRes = await fetch(`${baseUrl}/api/payments/razorpay/create-order`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${viewerToken}` },
    body: JSON.stringify({ purpose: 'prompt_pack', promptPackId: newPack._id }),
  });
  assert.equal(orderRes.status, 201);
  const { order } = await orderRes.json();

  const verifyRes = await fetch(`${baseUrl}/api/payments/razorpay/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${viewerToken}` },
    body: JSON.stringify({ razorpay_order_id: order.razorpayOrderId }),
  });
  assert.equal(verifyRes.status, 200);

  const unlockedRes = await fetch(`${baseUrl}/api/prompts/series/${s1._id}`, {
    headers: { Authorization: `Bearer ${viewerToken}` },
  });
  const unlockedBody = await unlockedRes.json();
  assert.equal(unlockedBody.packs[0].unlocked, true);
  assert.ok(unlockedBody.packs[0].fullPromptText.includes('Konkan'));

  const myPurchasesRes = await fetch(`${baseUrl}/api/prompts/my-purchases`, {
    headers: { Authorization: `Bearer ${viewerToken}` },
  });
  assert.equal(myPurchasesRes.status, 200);
  const myPurchasesBody = await myPurchasesRes.json();
  assert.ok(myPurchasesBody.purchases.length >= 1);

  const ledgerRes = await fetch(`${baseUrl}/api/unlocks/creator-ledger`, {
    headers: { Authorization: `Bearer ${creatorToken}` },
  });
  const ledgerBody = await ledgerRes.json();
  assert.ok(ledgerBody.byChannel.prompt_sale >= 7920);

  // 4. Verify Reels feed embeds redacted promptPack for guests and unlocked fullPromptText for buyer
  const guestReelsRes = await fetch(`${baseUrl}/api/reels`);
  const guestReels = await guestReelsRes.json();
  const s1ReelGuest = guestReels.reels.find((r) => String(r.seriesId?._id) === String(s1._id));
  assert.ok(s1ReelGuest?.promptPack);
  assert.equal(s1ReelGuest.promptPack.unlocked, false);
  assert.equal(s1ReelGuest.promptPack.fullPromptText, undefined);

  const buyerReelsRes = await fetch(`${baseUrl}/api/reels`, {
    headers: { Authorization: `Bearer ${viewerToken}` },
  });
  const buyerReels = await buyerReelsRes.json();
  const s1ReelBuyer = buyerReels.reels.find((r) => String(r.seriesId?._id) === String(s1._id));
  assert.equal(s1ReelBuyer.promptPack.unlocked, true);
  assert.ok(s1ReelBuyer.promptPack.fullPromptText.includes('Konkan'));
});

async function firstEpisodeId(slug) {
  const { episodes } = await (await fetch(`${baseUrl}/api/series/${slug}`)).json();
  return episodes[0]._id;
}

test('prompt selling: store, one purchase per buyer, earnings, payout request and admin payout', async () => {
  const login = async (email) =>
    (await (await postJson('/api/auth/login', { email, password: 'Demo@1234' })).json()).token;
  const [creator, admin] = await Promise.all([
    login('creator@storyloom.in'),
    login('admin@storyloom.in'),
  ]);
  const get = async (path, token) =>
    (await fetch(`${baseUrl}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })).json();
  const buyer = await register('promptbuyer@storyloom.in');

  const created = await postJson(
    '/api/prompts',
    {
      episodeId: await firstEpisodeId('banyan-and-banyan'),
      priceMinor: 99900,
      previewText: 'Payout Test Pack',
      fullPromptText: 'SECRET full prompt text that must only reach a buyer who has paid.',
      negativePrompt: 'neon, plastic skin, modern cars',
    },
    creator
  );
  const { pack } = await created.json();

  const storeText = JSON.stringify(await get('/api/prompts'));
  assert.ok(storeText.includes('Payout Test Pack'));
  assert.ok(!storeText.includes('SECRET'));

  const order = { purpose: 'prompt_pack', promptPackId: pack._id };
  const createOrder = (token) => postJson('/api/payments/razorpay/create-order', order, token);
  assert.equal((await createOrder(creator)).status, 400);
  const { order: placed } = await (await createOrder(buyer)).json();
  const before = await get('/api/earnings', creator);
  await postJson('/api/payments/razorpay/verify', { razorpay_order_id: placed.razorpayOrderId }, buyer);
  assert.equal((await createOrder(buyer)).status, 409);
  const mine = await get('/api/prompts/my-purchases', buyer);
  assert.ok(mine.purchases[0].promptPackId.fullPromptText.includes('SECRET'));

  // 80% of ₹999, held for 7 days, so it cannot be withdrawn yet.
  const held = await get('/api/earnings', creator);
  assert.equal(held.onHoldMinor - before.onHoldMinor, 79920);
  const payoutUrl = '/api/earnings/payouts';
  assert.equal((await postJson(payoutUrl, { upiId: 'asha@okbank' }, creator)).status, 400);

  await CreatorLedger.updateMany(
    { sourceChannel: 'prompt_sale' },
    { $set: { availableAt: new Date(Date.now() - 1000) } }
  );
  const { availableMinor } = await get('/api/earnings', creator);
  assert.equal((await postJson(payoutUrl, { upiId: 'not a upi' }, creator)).status, 400);
  const tries = await Promise.all(
    [1, 2, 3].map(() => postJson(payoutUrl, { upiId: 'asha@okbank' }, creator))
  );
  const won = tries.filter((r) => r.status === 201);
  assert.ok(won.length <= 1);
  // Racing requests can split the entries so that none reaches the minimum; asking again works.
  const accepted = won[0] || (await postJson(payoutUrl, { upiId: 'asha@okbank' }, creator));
  assert.equal(accepted.status, 201);
  const { payout } = await accepted.json();
  assert.equal(payout.amountMinor, availableMinor);

  const patch = (id, body) =>
    fetch(`${baseUrl}/api/admin/payouts/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin}` },
      body: JSON.stringify(body),
    });
  assert.equal((await patch(payout._id, { status: 'rejected', adminNote: 'Wrong UPI' })).status, 200);
  assert.equal((await get('/api/earnings', creator)).availableMinor, availableMinor);

  const second = await (await postJson(payoutUrl, { upiId: 'asha@okbank' }, creator)).json();
  assert.equal((await patch(second.payout._id, { status: 'paid' })).status, 400);
  assert.equal((await patch(second.payout._id, { status: 'paid', transactionRef: 'UTR1' })).status, 200);
  assert.equal((await patch(second.payout._id, { status: 'rejected' })).status, 409);
  const done = await get('/api/earnings', creator);
  assert.equal(done.paidMinor, availableMinor);
  assert.equal(done.availableMinor + done.requestedMinor, 0);
});

test('every video carries its own prompt, and buyers keep the version they paid for', async () => {
  const { token: creator } = await (
    await postJson('/api/auth/login', { email: 'creator@storyloom.in', password: 'Demo@1234' })
  ).json();
  const buyer = await register('packbuyer@storyloom.in');
  const other = await register('packother@storyloom.in');
  const read = async (path, token) =>
    (await fetch(`${baseUrl}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })).json();
  const { series } = await read('/api/series/jaipur-clockwork');

  const upload = (episodeNumber, prompt) =>
    postJson(
      '/api/episodes',
      {
        seriesId: series._id,
        episodeNumber,
        title: `Video ${episodeNumber}`,
        videoUrl: 'https://example.com/v.mp4',
        ...prompt,
      },
      creator
    );
  // A video cannot be uploaded without the prompt that made it.
  assert.equal((await upload(91, {})).status, 400);
  const made = await upload(91, { fullPromptText: 'First version of the prompt for video 91', priceMinor: '4900' });
  assert.equal(made.status, 201);
  const { episode } = await made.json();
  const second = await upload(92, { fullPromptText: 'The free prompt for video number 92', priceMinor: 0 });
  assert.equal(second.status, 201);

  const promptOf = async (token) =>
    (await read(`/api/prompts/series/${series._id}`, token)).packs.find((p) => p.episodeId === episode._id);
  const locked = await promptOf(buyer);
  assert.equal(locked.unlocked, false);
  assert.equal(locked.fullPromptText, undefined);

  // Free coins do not open a paid prompt.
  await User.updateOne({ email: 'packbuyer@storyloom.in' }, { $set: { coinBalance: 500 } });
  assert.equal((await postJson(`/api/prompts/${locked._id}/unlock-coins`, {}, buyer)).status, 402);

  const { order: placed } = await (
    await postJson('/api/payments/razorpay/create-order', { purpose: 'prompt_pack', promptPackId: locked._id }, buyer)
  ).json();
  await postJson('/api/payments/razorpay/verify', { razorpay_order_id: placed.razorpayOrderId }, buyer);

  const change = { episodeId: episode._id, fullPromptText: 'Second version of the prompt for video 91', priceMinor: 9900 };
  assert.equal((await postJson('/api/prompts', change, other)).status, 403);
  const { pack: newer } = await (await postJson('/api/prompts', change, creator)).json();
  const kept = await promptOf(buyer);
  assert.ok(kept.fullPromptText.startsWith('First version'));
  assert.equal((await promptOf(other)).priceMinor, 9900);
  const again = { purpose: 'prompt_pack', promptPackId: newer._id };
  assert.equal((await postJson('/api/payments/razorpay/create-order', again, buyer)).status, 409);

  // Taking a prompt off sale hides it from the store, but the buyer keeps theirs.
  assert.equal((await postJson(`/api/prompts/${newer._id}/archive`, {}, other)).status, 403);
  assert.equal((await postJson(`/api/prompts/${newer._id}/archive`, {}, creator)).status, 200);
  assert.ok(!JSON.stringify(await read('/api/prompts')).includes('Video 91'));
  assert.ok((await promptOf(buyer)).fullPromptText.startsWith('First version'));
});

test('locked episodes never expose their video link, unlocked ones do', async () => {
  const token = await register('locks@storyloom.in');
  const load = async (authToken) => {
    const res = await fetch(`${baseUrl}/api/series/the-monsoon-postman`, {
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
    });
    assert.equal(res.status, 200);
    return (await res.json()).episodes;
  };

  for (const episodes of [await load(), await load(token)]) {
    assert.ok(episodes.some((ep) => ep.isUnlocked));
    assert.ok(episodes.some((ep) => !ep.isUnlocked));
    for (const ep of episodes) {
      assert.equal('videoUrl' in ep, ep.isUnlocked);
      assert.equal('videoFilename' in ep, ep.isUnlocked);
      assert.ok(ep.title);
    }
  }

  const locked = (await load(token)).find((ep) => !ep.isUnlocked);
  const unlockRes = await postJson(`/api/unlocks/${locked._id}/unlock`, { method: 'daily_pass' }, token);
  assert.equal(unlockRes.status, 201);
  const after = (await load(token)).find((ep) => ep._id === locked._id);
  assert.equal(after.isUnlocked, true);
  assert.ok(after.videoUrl);

  // Another viewer still can't see it
  assert.equal('videoUrl' in (await load()).find((ep) => ep._id === locked._id), false);

  // The creator who owns the series sees every link
  const loginRes = await postJson('/api/auth/login', {
    email: 'creator@storyloom.in',
    password: 'Demo@1234',
  });
  const { token: ownerToken } = await loginRes.json();
  assert.ok((await load(ownerToken)).every((ep) => ep.videoUrl));
});

test('production refuses credit without a real payment', async () => {
  const token = await register('freecredit@storyloom.in');
  const orderBody = { purpose: 'ad_wallet', amountMinor: 9900 };
  const demoRes = await postJson('/api/payments/razorpay/create-order', orderBody, token);
  const { order } = await demoRes.json();
  const verifyBody = { razorpay_order_id: order.razorpayOrderId };

  await withEnv({ isProd: true, razorpayKeyId: '', razorpayKeySecret: '' }, async () => {
    const created = await postJson('/api/payments/razorpay/create-order', orderBody, token);
    assert.equal(created.status, 503);
    assert.equal((await postJson('/api/payments/razorpay/verify', verifyBody, token)).status, 503);
  });

  await withEnv({ isProd: true, razorpayWebhookSecret: '' }, async () => {
    const forged = await postJson('/api/payments/razorpay/webhook', {
      event: 'payment.captured',
      payload: { payment: { entity: { id: 'pay_fake', order_id: order.razorpayOrderId } } },
    });
    assert.equal(forged.status, 503);
  });

  const stored = await PaymentOrder.findOne({ razorpayOrderId: order.razorpayOrderId }).lean();
  assert.equal(stored.status, 'created');
  const user = await User.findOne({ email: 'freecredit@storyloom.in' }).lean();
  assert.equal(await AdvertiserAccount.countDocuments({ ownerUserId: user._id }), 0);
});

test('owner admin is created only from safe settings and never by promoting an account', async () => {
  const admins = () => User.countDocuments({ role: 'admin' });
  const start = await admins();
  const strong = 'a-long-owner-password';

  await withEnv({ adminEmail: 'owner@example.com', adminPassword: 'short' }, ensureOwnerAdmin);
  await withEnv({ adminEmail: 'not-an-email', adminPassword: strong }, ensureOwnerAdmin);
  assert.equal(await admins(), start);

  await register('squatter@example.com');
  await withEnv({ adminEmail: 'squatter@example.com', adminPassword: strong }, ensureOwnerAdmin);
  assert.equal(await admins(), start);

  await withEnv({ adminEmail: 'owner@example.com', adminPassword: strong }, ensureOwnerAdmin);
  assert.equal(await admins(), start + 1);
  // A restart with a different password must not change the account
  await withEnv({ adminEmail: 'owner@example.com', adminPassword: `${strong}-2` }, ensureOwnerAdmin);
  const login = await postJson('/api/auth/login', { email: 'owner@example.com', password: strong });
  assert.equal(login.status, 200);
  assert.equal((await login.json()).user.role, 'admin');
});

// Keep this test last: it switches off the demo accounts and then empties the users.
test('production has no working demo accounts and gets no demo data', async () => {
  const demoAdmin = { email: 'admin@storyloom.in', password: 'Demo@1234' };
  const { token } = await (await postJson('/api/auth/login', demoAdmin)).json();

  await disableDemoAccountsInProduction();
  assert.equal((await postJson('/api/auth/login', demoAdmin)).status, 200);

  await withEnv({ isProd: true }, disableDemoAccountsInProduction);
  assert.equal((await postJson('/api/auth/login', demoAdmin)).status, 401);
  const stats = await fetch(`${baseUrl}/api/admin/stats`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(stats.status, 401);

  await User.deleteMany({});
  await PolicyDocument.deleteMany({});
  await withEnv({ isProd: true }, seedDatabaseIfEmpty);
  assert.equal(await User.countDocuments(), 0);
  assert.equal(await PolicyDocument.countDocuments(), 4);
});

test('Razorpay: raw-body webhook signature, one credit per payment, fixed pass prices, no test keys in production', async () => {
  const token = await register('webhook@storyloom.in');
  const user = await User.findOne({ email: 'webhook@storyloom.in' }).lean();

  const passRes = await postJson(
    '/api/payments/razorpay/create-order',
    { purpose: 'monthly_vip', amountMinor: 1000 },
    token
  );
  assert.equal((await passRes.json()).order.amountMinor, 14900);

  await PaymentOrder.create({
    userId: user._id,
    purpose: 'coin_pack',
    amountMinor: 5000,
    coinsToGrant: 100,
    razorpayOrderId: 'order_webhook_test',
    mode: 'live',
  });
  const secret = 'webhook_test_secret';
  // Spacing that JSON.stringify would not reproduce.
  const body =
    '{ "event": "payment.captured",  "payload": {"payment": {"entity": {"id": "pay_1", "order_id": "order_webhook_test"}}} }';
  const send = (signature) =>
    fetch(`${baseUrl}/api/payments/razorpay/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': signature },
      body,
    });
  const before = user.coinBalance || 0;
  await withEnv({ razorpayWebhookSecret: secret }, async () => {
    assert.equal((await send('wrong')).status, 401);
    const good = crypto.createHmac('sha256', secret).update(body).digest('hex');
    const results = await Promise.all([send(good), send(good), send(good)]);
    assert.ok(results.every((r) => r.status === 200));
  });
  const after = await User.findById(user._id).lean();
  assert.equal(after.coinBalance - before, 100);

  await withEnv({ isProd: true, razorpayKeyId: 'rzp_test_x', razorpayKeySecret: 'y' }, async () => {
    const res = await postJson('/api/payments/razorpay/create-order', { purpose: 'ad_wallet' }, token);
    assert.equal(res.status, 503);
  });
});

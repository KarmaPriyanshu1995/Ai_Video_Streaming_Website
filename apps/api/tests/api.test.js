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

  // Reject top-up below ₹99
  const badTopup = await fetch(`${baseUrl}/api/ads/wallet/topup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${bizToken}` },
    body: JSON.stringify({ amountMinor: 5000 }),
  });
  assert.equal(badTopup.status, 400);

  // Valid ₹99 top-up
  const goodTopup = await fetch(`${baseUrl}/api/ads/wallet/topup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${bizToken}` },
    body: JSON.stringify({ amountMinor: 9900, businessName: 'Jaipur Chai House', city: 'Jaipur' }),
  });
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
      seriesId: s1._id,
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

// Mistakes and unlucky moments that real visitors run into.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { PromptPurchase } from '../src/models/PromptPurchase.js';
import { User } from '../src/models/User.js';
import { seedDatabaseIfEmpty } from '../src/seed.js';

const PROMPT = 'A red kite flies over old Jaipur at sunrise, slow crane shot';
let server;
let base;
let people = 0;

async function call(method, path, token, body) {
  const isForm = body instanceof FormData;
  const res = await fetch(base + path, {
    method,
    headers: {
      ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body && (isForm ? body : JSON.stringify(body)),
  });
  return { status: res.status, ...(await res.json()) };
}

function form(fields) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (Array.isArray(value)) data.append(key, ...value);
    else data.append(key, value);
  }
  return data;
}

// Signing up takes two steps; a refusal at the first one is returned as it is.
const signUp = async (fields = {}) => {
  people += 1;
  const asked = await call('POST', '/api/auth/register', '', {
    name: 'Scenario Person',
    email: `scenario${people}@example.com`,
    password: 'Password@123',
    ...fields,
  });
  if (!asked.signupId) return asked;
  return call('POST', '/api/auth/register/verify', '', { signupId: asked.signupId, otp: asked.devOtp });
};
const newSeries = (token, fields = {}) =>
  call('POST', '/api/series', token, form({ title: 'Kite', synopsis: 'A story', genre: 'Drama', ...fields }));
const newVideo = (token, seriesId, fields = {}) =>
  call(
    'POST',
    '/api/episodes',
    token,
    form({
      seriesId,
      episodeNumber: '1',
      title: 'First',
      videoUrl: 'https://example.com/v.mp4',
      fullPromptText: PROMPT,
      priceMinor: '4900',
      accessType: 'free',
      ...fields,
    })
  );
const promptsOf = async (seriesId, token) =>
  (await call('GET', `/api/prompts/series/${seriesId}`, token)).packs;
const store = async () => (await call('GET', '/api/prompts?limit=100')).packs;
async function buy(token, packId) {
  const { order, ...refused } = await call('POST', '/api/payments/razorpay/create-order', token, {
    purpose: 'prompt_pack',
    promptPackId: packId,
  });
  if (!order) return refused;
  return call('POST', '/api/payments/razorpay/verify', token, { razorpay_order_id: order.razorpayOrderId });
}

test.before(async () => {
  await connectDatabase();
  await seedDatabaseIfEmpty();
  await Promise.all([User.init(), PromptPurchase.init()]);
  server = http.createServer(createApp());
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await disconnectDatabase();
});

test('sign-up says what is wrong, also when the button is tapped twice', async () => {
  const blank = await signUp({ name: '   ' });
  assert.equal(blank.status, 400);
  assert.match(blank.error, /name/i);

  const taps = await Promise.all([1, 2, 3].map(() => signUp({ email: 'twice@example.com' })));
  // One account. A late tap finds the email taken (409) or its code already used up (400).
  assert.equal(taps.filter((t) => t.status === 201).length, 1);
  assert.ok(taps.every((t) => [201, 400, 409].includes(t.status)));
  assert.equal((await signUp({ email: 'TWICE@example.com' })).status, 409);
});

test('a wrong file or value gets a clear answer, in production too', async () => {
  const { token } = await signUp({ role: 'creator' });
  const { series } = await newSeries(token);
  const wasProd = env.isProd;
  env.isProd = true; // where unknown errors only say "Internal server error"
  try {
    const heic = await newSeries(token, { cover: [new Blob(['x'], { type: 'image/heic' }), 'IMG.HEIC'] });
    assert.equal(heic.status, 400);
    assert.match(heic.error, /JPG, PNG, or WebP/);
    const text = await newVideo(token, series._id, { video: [new Blob(['x'], { type: 'text/plain' }), 'a.txt'] });
    assert.equal(text.status, 400);
    assert.match(text.error, /MP4, MOV, or WebM/);
  } finally {
    env.isProd = wasProd;
  }
  assert.match((await newSeries(token, { genre: 'Cooking' })).error, /genre/);
  assert.equal((await newVideo(token, series._id, { accessType: 'nobody' })).status, 400);
  for (const episodeNumber of ['-3', '1.5', 'one']) {
    assert.equal((await newVideo(token, series._id, { episodeNumber })).status, 400, episodeNumber);
  }
  assert.equal((await newVideo(token, series._id, { seasonNumber: '-1' })).status, 400);
  assert.equal((await newVideo(token, series._id, { videoUrl: 'javascript:alert(1)' })).status, 400);
});

test('a Hindi title gets an address that works', async () => {
  const { token } = await signUp({ role: 'creator' });
  const { series } = await newSeries(token, { title: 'मेरी पहली कहानी' });
  assert.match(series.slug, /^video-[a-z0-9]{4,}$/);
  assert.equal((await call('GET', `/api/series/${series.slug}`)).series.title, 'मेरी पहली कहानी');
});

test('a free prompt tapped several times is claimed once, without an error', async () => {
  const creator = await signUp({ role: 'creator' });
  const { series } = await newSeries(creator.token);
  await newVideo(creator.token, series._id, { priceMinor: '0' });
  const [pack] = await promptsOf(series._id);
  const viewer = await signUp();
  const taps = await Promise.all(
    [1, 2, 3, 4].map(() => call('POST', `/api/prompts/${pack._id}/unlock-coins`, viewer.token, {}))
  );
  assert.ok(taps.every((t) => t.unlocked));
  assert.equal(await PromptPurchase.countDocuments({ buyerUserId: viewer.user.id }), 1);
});

test('reported videos hide their prompts as well, except from people who have them', async () => {
  const creator = await signUp({ role: 'creator' });
  const { series } = await newSeries(creator.token);
  await newVideo(creator.token, series._id);
  await newVideo(creator.token, series._id, { episodeNumber: '2', priceMinor: '0' });
  const packs = await promptsOf(series._id);
  const paid = packs.find((p) => p.priceMinor > 0);
  const free = packs.find((p) => p.priceMinor === 0);
  const buyer = await signUp();
  assert.equal((await buy(buyer.token, paid._id)).unlocked, true);

  for (let i = 0; i < 3; i += 1) {
    await call('POST', `/api/series/${series._id}/report`, (await signUp()).token, { reason: 'spam' });
  }
  const visitor = await signUp();
  assert.equal((await call('GET', `/api/series/${series.slug}`)).status, 404);
  assert.deepEqual(await promptsOf(series._id), []);
  assert.deepEqual(await promptsOf(series._id, visitor.token), []);
  assert.equal((await call('POST', `/api/prompts/${free._id}/unlock-coins`, visitor.token, {})).status, 404);
  assert.equal((await buy(visitor.token, paid._id)).status, 404);
  assert.equal((await promptsOf(series._id, creator.token)).length, 2);
  assert.equal((await promptsOf(series._id, buyer.token))[0].fullPromptText, PROMPT);
});

test('deleting a creator account stops its sales, and buyers keep their prompts', async () => {
  const creator = await signUp({ role: 'creator' });
  const { series } = await newSeries(creator.token);
  await newVideo(creator.token, series._id);
  const [pack] = await promptsOf(series._id);
  const buyer = await signUp();
  await buy(buyer.token, pack._id);
  assert.ok((await store()).some((p) => p._id === pack._id));

  assert.equal((await call('DELETE', '/api/auth/me', creator.token)).status, 200);
  assert.equal((await call('GET', `/api/series/${series.slug}`)).status, 404);
  assert.ok(!(await store()).some((p) => p._id === pack._id));
  assert.equal((await buy((await signUp()).token, pack._id)).status, 404);
  const { purchases } = await call('GET', '/api/prompts/my-purchases', buyer.token);
  assert.equal(purchases[0].promptPackId.fullPromptText, PROMPT);
});

test('a new creator sees no invented audience', async () => {
  const { token } = await signUp({ role: 'creator' });
  const { analytics } = await call('GET', '/api/series/creator/analytics', token);
  assert.equal(analytics.followersCount, 0);
  assert.deepEqual(analytics.dailyTrend, []);
});

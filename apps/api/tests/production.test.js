// Checks the promises in docs/PRODUCTION_READINESS.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import bcrypt from 'bcryptjs';
import express from 'express';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { checkBackup, restoreBackup, writeBackup } from '../src/jobs/backup.js';
import { handlers } from '../src/jobs/handlers.js';
import { enqueue, runNextJob } from '../src/jobs/queue.js';
import { startsFast } from '../src/jobs/video.js';
import { CircuitBreaker } from '../src/lib/breaker.js';
import { BUCKETS, percentile } from '../src/lib/metrics.js';
import { requestTimeout } from '../src/middleware/timeout.js';
import { COVERS_DIR, VIDEOS_DIR } from '../src/middleware/upload.js';
import { AdCampaign } from '../src/models/AdCampaign.js';
import { AdvertiserAccount } from '../src/models/AdvertiserAccount.js';
import { Episode } from '../src/models/Episode.js';
import { Job } from '../src/models/Job.js';
import { PaymentOrder } from '../src/models/PaymentOrder.js';
import { Series } from '../src/models/Series.js';
import { SignupRequest } from '../src/models/SignupRequest.js';
import { User } from '../src/models/User.js';
import adminRoutes from '../src/routes/admin.js';
import { seedDatabaseIfEmpty } from '../src/seed.js';

const run = promisify(execFile);
let server;
let base;
const tokens = {};

const call = (method, url, { token, body, headers = {} } = {}) =>
  fetch(base + url, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

const login = (email, password = 'Demo@1234') =>
  call('POST', '/api/auth/login', { body: { email, password } });

// Signs up and enters the emailed code, which development answers include.
async function signUp(body) {
  const { signupId, devOtp } = await (await call('POST', '/api/auth/register', { body })).json();
  return call('POST', '/api/auth/register/verify', { body: { signupId, otp: devOtp } });
}

async function makeSeries(count, prefix) {
  const creator = await User.findOne({ email: 'creator@storyloom.in' });
  return Series.insertMany(
    Array.from({ length: count }, (_, i) => ({
      title: `${prefix} ${String(i).padStart(2, '0')}`,
      slug: `${prefix.toLowerCase()}-${i}`,
      synopsis: 'A story for the paging test. '.repeat(4),
      genre: 'Romance',
      creatorId: creator._id,
      status: 'approved',
    }))
  );
}

async function countQueries(fn) {
  let count = 0;
  mongoose.set('debug', () => {
    count += 1;
  });
  try {
    await fn();
  } finally {
    mongoose.set('debug', false);
  }
  return count;
}

test.before(async () => {
  await connectDatabase();
  await seedDatabaseIfEmpty();
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  server = http.createServer(createApp());
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  for (const role of ['admin', 'creator', 'viewer']) {
    tokens[role] = (await (await login(`${role}@storyloom.in`)).json()).token;
  }
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await disconnectDatabase();
});

test('lists come in pages that never repeat or miss an item', async () => {
  await makeSeries(30, 'Paging');
  const seen = [];
  for (let page = 1; ; page += 1) {
    const res = await call('GET', `/api/series?genre=Romance&limit=8&page=${page}`);
    const { series, pagination } = await res.json();
    seen.push(...series.map((s) => s._id));
    assert.equal(pagination.total, 30);
    assert.equal(pagination.hasMore, page < 4);
    if (!pagination.hasMore) break;
  }
  assert.equal(new Set(seen).size, 30);
  for (const query of ['page=abc', 'page=-1&limit=0', 'limit=999999', 'sort=constructor']) {
    const res = await call('GET', `/api/series?${query}`);
    assert.equal(res.status, 200, query);
    assert.ok((await res.json()).series.length <= 50);
  }
  for (const [url, field] of [
    ['users', 'users'],
    ['series', 'series'],
    ['payouts', 'payouts'],
    ['reports', 'reports'],
    ['offers', 'offers'],
    ['creators', 'creators'],
    ['ad-campaigns', 'campaigns'],
  ]) {
    const body = await (await call('GET', `/api/admin/${url}?limit=1`, { token: tokens.admin })).json();
    assert.ok(body[field].length <= 1 && 'hasMore' in body.pagination, url);
  }
});

test('answers are compressed with Brotli', async () => {
  const res = await call('GET', '/api/series?limit=20', { headers: { 'Accept-Encoding': 'br, gzip' } });
  assert.equal(res.headers.get('content-encoding'), 'br');
  assert.ok((await res.json()).series.length);
});

test('a longer list does not need more queries', async () => {
  const short = await countQueries(() => call('GET', '/api/series?genre=Romance&limit=2&sort=title'));
  const long = await countQueries(() => call('GET', '/api/series?genre=Romance&limit=25&sort=title'));
  assert.ok(short > 0);
  assert.equal(long, short);

  const owner = await User.findOne({ email: 'viewer@storyloom.in' });
  const campaign = {
    ownerUserId: owner._id,
    businessName: 'Shop',
    title: 'Ad',
    headline: 'Sale',
    destinationUrl: 'https://example.com',
    dailyBudgetMinor: 4900,
    totalBudgetMinor: 4900,
    bidMinor: 1000,
    status: 'active',
    format: 'video_infeed',
  };
  for (let i = 0; i < 5; i += 1) {
    const account = await AdvertiserAccount.create({
      ownerUserId: new mongoose.Types.ObjectId(),
      businessName: `Shop ${i}`,
      walletBalanceMinor: i === 4 ? 5000 : 0,
    });
    await AdCampaign.create({ ...campaign, advertiserId: account._id, title: `Ad ${i}` });
  }
  let served;
  const queries = await countQueries(async () => {
    served = await (await call('GET', '/api/ads/serve?format=video_infeed')).json();
  });
  assert.equal(served.source, 'direct_sold');
  assert.equal(queries, 2);
});

test('repeat visits are served from the cache, and an admin change shows at once', async () => {
  await call('GET', '/api/series?genre=Mystery');
  assert.equal(await countQueries(() => call('GET', '/api/series?genre=Mystery')), 0);
  const { series } = await (await call('GET', '/api/series?genre=Mystery')).json();
  await call('PATCH', `/api/admin/series/${series[0]._id}/moderate`, {
    token: tokens.admin,
    body: { status: 'rejected' },
  });
  const after = await (await call('GET', '/api/series?genre=Mystery')).json();
  assert.ok(!after.series.some((s) => s._id === series[0]._id));
  await call('PATCH', `/api/admin/series/${series[0]._id}/moderate`, {
    token: tokens.admin,
    body: { status: 'approved' },
  });
});

test('passwords use Argon2id, and an old bcrypt password moves over at the next login', async () => {
  const email = 'argon@example.com';
  await signUp({ name: 'Argon', email, password: 'Password@123' });
  assert.match((await User.findOne({ email }).select('+passwordHash')).passwordHash, /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);

  await User.updateOne({ email }, { $set: { passwordHash: await bcrypt.hash('OldPass@123', 10) } });
  assert.equal((await login(email, 'wrong')).status, 401);
  assert.equal((await login(email, 'OldPass@123')).status, 200);
  assert.match((await User.findOne({ email }).select('+passwordHash')).passwordHash, /^\$argon2id\$/);
  assert.equal((await login(email, 'OldPass@123')).status, 200);
});

test('every admin route refuses guests, viewers and creators', async () => {
  const routes = adminRoutes.stack.filter((l) => l.route);
  assert.ok(routes.length >= 20);
  for (const { route } of routes) {
    const url = `/api/admin${route.path.replace(/:\w+/g, String(new mongoose.Types.ObjectId()))}`;
    for (const method of Object.keys(route.methods)) {
      const name = method.toUpperCase();
      assert.equal((await call(name, url)).status, 401, `${name} ${url} guest`);
      for (const role of ['viewer', 'creator']) {
        assert.equal((await call(name, url, { token: tokens[role] })).status, 403, `${name} ${url} ${role}`);
      }
    }
  }
});

test('hashes and reset codes are never sent, and applying as a creator keeps an admin an admin', async () => {
  await call('POST', '/api/auth/forgot-password', { body: { email: 'viewer@storyloom.in' } });
  for (const url of ['/api/admin/users', '/api/admin/creators', '/api/auth/me/export']) {
    const text = await (await call('GET', url, { token: tokens.admin })).text();
    assert.doesNotMatch(text, /passwordHash|resetOtp/, url);
  }
  await call('POST', '/api/auth/apply-creator', { token: tokens.admin, body: {} });
  assert.equal((await User.findOne({ email: 'admin@storyloom.in' })).role, 'admin');
});

test('database operators in a request are refused', async () => {
  for (const [url, body] of [
    ['/api/auth/login', { email: { $ne: null }, password: { $ne: null } }],
    ['/api/referrals/verify-click', { shareToken: { $ne: null } }],
    ['/api/payments/razorpay/webhook', { a: [{ b: { $where: '1' } }] }],
  ]) {
    assert.equal((await call('POST', url, { body })).status, 400, url);
  }
  const { series } = await (await call('GET', '/api/series?genre[$ne]=Drama&status[$ne]=approved')).json();
  assert.ok(series.every((s) => s.status === 'approved'));
});

test('ten wrong passwords lock that address out for a while', async () => {
  const email = 'guess@example.com';
  await signUp({ name: 'Guess', email, password: 'Password@123' });
  for (let i = 0; i < 10; i += 1) assert.equal((await login(email, `wrong${i}`)).status, 401);
  assert.equal((await login(email, 'Password@123')).status, 429);
  assert.equal((await login('viewer@storyloom.in')).status, 200);
});

test('the website session is a cookie that scripts and other sites cannot use', async () => {
  const start = await call('POST', '/api/auth/session', { token: tokens.viewer });
  const setCookie = start.headers.get('set-cookie');
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /SameSite=Lax/);
  const wasProd = env.isProd;
  env.isProd = true;
  try {
    const prod = (await call('POST', '/api/auth/session', { token: tokens.viewer })).headers.get('set-cookie');
    assert.match(prod, /^__Host-storyloom_session=.*Path=\/.*HttpOnly; Secure; SameSite=Lax/);
  } finally {
    env.isProd = wasProd;
  }
  const Cookie = setCookie.split(';')[0];
  assert.equal((await call('GET', '/api/auth/me', { headers: { Cookie } })).status, 200);
  // What a form on another website could send
  assert.equal((await call('POST', '/api/auth/upload-token', { headers: { Cookie } })).status, 401);
  const headers = { Cookie, 'X-Requested-With': 'storyloom' };
  const { uploadToken } = await (await call('POST', '/api/auth/upload-token', { headers })).json();
  assert.equal((await call('GET', '/api/auth/me', { token: uploadToken })).status, 401);
  assert.equal((await call('POST', '/api/ads/upload-creative', { token: uploadToken })).status, 400);
  assert.match((await call('DELETE', '/api/auth/session')).headers.get('set-cookie'), /Expires=Thu, 01 Jan 1970/);
});

test('a sign-up makes an account only after its emailed code is entered', async () => {
  const body = { name: 'New Person', email: 'New.Person@example.com', password: 'Password@123' };
  const email = body.email.toLowerCase();
  const register = (extra) => call('POST', '/api/auth/register', { body: { ...body, ...extra } });
  const verify = (signupId, otp) =>
    call('POST', '/api/auth/register/verify', { body: { signupId, otp } });
  const resend = (signupId) => call('POST', '/api/auth/register/resend', { body: { signupId } });

  const asked = await register();
  assert.equal(asked.status, 202);
  const first = await asked.json();
  assert.equal(first.token, undefined);
  assert.equal(await User.countDocuments({ email }), 0);
  assert.equal((await login(email, body.password)).status, 401);
  const stored = JSON.stringify(await SignupRequest.findById(first.signupId).lean());
  assert.ok(!stored.includes(first.devOtp) && !stored.includes(body.password));

  // Someone else signing up with the same address can't use, or spoil, this person's code.
  const other = await (await register({ password: 'Attacker@123' })).json();
  if (other.devOtp !== first.devOtp) {
    assert.equal((await verify(other.signupId, first.devOtp)).status, 400);
  }

  // Five wrong tries use the code up, even when they arrive together.
  const wrong = first.devOtp === '111111' ? '222222' : '111111';
  await Promise.all(Array.from({ length: 5 }, () => verify(first.signupId, wrong)));
  assert.equal((await verify(first.signupId, first.devOtp)).status, 400);

  assert.equal((await resend(first.signupId)).status, 429);
  const minuteAgo = new Date(Date.now() - 61 * 1000);
  await SignupRequest.updateOne({ _id: first.signupId }, { $set: { lastSentAt: minuteAgo } });
  const second = await (await resend(first.signupId)).json();

  await SignupRequest.updateOne({ _id: first.signupId }, { $set: { codeExpiresAt: minuteAgo } });
  assert.equal((await verify(first.signupId, second.devOtp)).status, 400);
  await SignupRequest.updateOne(
    { _id: first.signupId },
    { $set: { codeExpiresAt: new Date(Date.now() + 60 * 1000) } }
  );

  const done = await verify(first.signupId, second.devOtp);
  assert.equal(done.status, 201);
  const { token, user } = await done.json();
  assert.equal(user.email, email);
  assert.equal((await call('GET', '/api/auth/me', { token })).status, 200);
  assert.equal((await login(email, body.password)).status, 200);
  assert.equal((await verify(other.signupId, other.devOtp)).status, 400);
  assert.equal((await register()).status, 409);
});

test('one address gets at most five sign-up codes an hour', async () => {
  const body = { name: 'Many Codes', email: 'many@example.com', password: 'Password@123' };
  const register = () => call('POST', '/api/auth/register', { body });
  for (let i = 0; i < 5; i += 1) assert.equal((await register()).status, 202);
  assert.equal((await register()).status, 429);
});

test('the test code works only for listed addresses, and never for the admin or a password reset', async () => {
  const saved = { ...env };
  const password = 'Password@123';
  const register = (email) => call('POST', '/api/auth/register', { body: { name: 'Tester', email, password } });
  const verify = (signupId) =>
    call('POST', '/api/auth/register/verify', { body: { signupId, otp: '123456' } });
  try {
    Object.assign(env, {
      isProd: true,
      websiteUrl: '',
      resendApiKey: '',
      adminEmail: 'owner@example.com',
      signupTestEmails: ['me+test1@example.com', 'me+test3@example.com', 'owner@example.com'],
    });
    const answer = await (await register('Me+Test1@example.com')).json();
    assert.equal(answer.devOtp, undefined);
    assert.equal((await verify(answer.signupId)).status, 201);
    for (const email of ['me@example.com', 'me+test2@example.com', 'owner@example.com']) {
      assert.equal((await register(email)).status, 503, email);
    }

    env.isProd = false; // so that a reset code is made without email
    const asked = await call('POST', '/api/auth/forgot-password', { body: { email: 'me+test1@example.com' } });
    assert.match((await asked.json()).devOtp, /^\d{6}$/);
    env.isProd = true;
    const reset = await call('POST', '/api/auth/reset-password', {
      body: { email: 'me+test1@example.com', otp: '123456', newPassword: 'Changed@123' },
    });
    assert.equal(reset.status, 400);
    assert.equal((await login('me+test1@example.com', password)).status, 200);

    env.signupTestEmails = [];
    assert.equal((await register('me+test3@example.com')).status, 503);
  } finally {
    Object.assign(env, saved);
  }
});

test('production emails the sign-up code and never shows it, and refuses sign-ups without email', async () => {
  const saved = { ...env };
  const realFetch = globalThis.fetch;
  const sent = [];
  const body = { name: 'Real Person', email: 'real@example.com', password: 'Password@123' };
  try {
    Object.assign(env, { isProd: true, websiteUrl: 'https://site.example', resendApiKey: '' });
    // The website answers whether its SMTP login is set, and gets the emails.
    let ready = false;
    globalThis.fetch = async (url, options = {}) => {
      if (String(url) !== 'https://site.example/internal/mail') return realFetch(url, options);
      if (options.method !== 'POST') return Response.json({ ready });
      sent.push({ headers: options.headers, raw: options.body });
      return Response.json({ ok: true });
    };
    assert.equal((await call('POST', '/api/auth/register', { body })).status, 503);

    ready = true;
    const answer = await (await call('POST', '/api/auth/register', { body })).json();
    assert.equal(answer.devOtp, undefined);
    for (let i = 0; i < 50 && sent.length === 0 && (await runNextJob()); i += 1);
    assert.equal(sent.length, 1);

    // Only a request signed by this API passes, and only unchanged.
    const { publicKey } = await (await call('GET', '/api/mail-key')).json();
    const key = crypto.createPublicKey({
      key: Buffer.from(publicKey, 'base64'),
      format: 'der',
      type: 'spki',
    });
    const signature = Buffer.from(sent[0].headers['X-Mail-Signature'], 'base64');
    const signed = (text) =>
      crypto.verify(null, Buffer.from(`${sent[0].headers['X-Mail-Timestamp']}\n${text}`), key, signature);
    assert.equal(signed(sent[0].raw), true);
    assert.equal(signed(sent[0].raw.replace(body.email, 'other@example.com')), false);

    const mail = JSON.parse(sent[0].raw);
    assert.equal(mail.to, body.email);
    const otp = mail.text.match(/\b\d{6}\b/)[0];
    const done = await call('POST', '/api/auth/register/verify', {
      body: { signupId: answer.signupId, otp },
    });
    assert.equal(done.status, 201);
  } finally {
    globalThis.fetch = realFetch;
    Object.assign(env, saved);
  }
});

test('a reset code allows five tries, and a new password ends old sessions', async () => {
  const email = 'reset@example.com';
  const made = await signUp({ name: 'Reset', email, password: 'Password@123' });
  const { token } = await made.json();
  const forgot = async () =>
    (await (await call('POST', '/api/auth/forgot-password', { body: { email } })).json()).devOtp;
  const reset = (otp) =>
    call('POST', '/api/auth/reset-password', { body: { email, otp, newPassword: 'NewPass@123' } });

  let code = await forgot();
  assert.ok(!JSON.stringify(await User.findOne({ email }).lean()).includes(code));
  const wrong = code === '111111' ? '222222' : '111111';
  await Promise.all(Array.from({ length: 5 }, () => reset(wrong)));
  assert.equal((await reset(code)).status, 400);

  await User.updateOne({ email }, { $set: { createdAt: new Date() } });
  code = await forgot();
  await new Promise((resolve) => setTimeout(resolve, 1100));
  const done = await reset(code);
  assert.equal(done.status, 200);
  assert.equal((await call('GET', '/api/auth/me', { token })).status, 401);
  assert.equal((await call('GET', '/api/auth/me', { token: (await done.json()).token })).status, 200);
});

test('a retried payment with the same Idempotency-Key makes one order', async () => {
  const options = {
    token: tokens.viewer,
    headers: { 'Idempotency-Key': 'order-test-0001' },
    body: { purpose: 'coin_pack', amountMinor: 5000 },
  };
  const before = await PaymentOrder.countDocuments();
  const url = '/api/payments/razorpay/create-order';
  const together = await Promise.all([1, 2, 3].map(() => call('POST', url, options)));
  assert.ok(together.every((r) => [201, 409].includes(r.status)));
  assert.equal(await PaymentOrder.countDocuments(), before + 1);
  const first = await (await call('POST', url, options)).json();
  const again = await call('POST', url, options);
  assert.equal(again.headers.get('idempotent-replayed'), 'true');
  assert.deepEqual(await again.json(), first);
  assert.equal(
    (await call('POST', url, { ...options, body: { purpose: 'coin_pack', amountMinor: 9000 } })).status,
    422
  );
});

test('each background job runs once, is retried after an error, and survives a crash', async () => {
  await Job.deleteMany({});
  const ran = [];
  let fail = false;
  handlers['test.job'] = async ({ n }) => {
    if (fail) throw new Error('not now');
    ran.push(n);
  };
  try {
    for (let n = 0; n < 5; n += 1) await enqueue('test.job', { n });
    await Promise.all(Array.from({ length: 10 }, () => runNextJob()));
    assert.deepEqual(ran.sort(), [0, 1, 2, 3, 4]);

    assert.ok(await enqueue('test.job', {}, { uniqueKey: 'daily:1' }));
    assert.equal(await enqueue('test.job', {}, { uniqueKey: 'daily:1' }), null);
    await runNextJob();

    fail = true;
    const { _id } = await enqueue('test.job', { n: 9 }, { maxAttempts: 2 });
    await runNextJob();
    const waiting = await Job.findById(_id).lean();
    assert.equal(waiting.status, 'queued');
    assert.ok(waiting.runAt > new Date());
    // As if its server had died halfway
    await Job.updateOne({ _id }, { $set: { status: 'running', lockedUntil: new Date(0) } });
    await runNextJob();
    assert.equal((await Job.findById(_id).lean()).status, 'failed');
  } finally {
    delete handlers['test.job'];
  }
});

test('the circuit breaker stops calling a broken service and tries again later', async () => {
  let calls = 0;
  let broken = true;
  const breaker = new CircuitBreaker('Test', { failures: 2, resetMs: 40 });
  const use = () =>
    breaker.run(async () => {
      calls += 1;
      if (broken) throw new Error('down');
      return 'ok';
    });
  await assert.rejects(use(), /down/);
  await assert.rejects(use(), /down/);
  await assert.rejects(use(), { status: 503 });
  assert.equal(calls, 2);
  await new Promise((resolve) => setTimeout(resolve, 60));
  broken = false;
  assert.equal(await use(), 'ok');
  assert.equal(breaker.state, 'closed');
});

test('a request that hangs is answered with 503', async () => {
  const app = express();
  app.use(requestTimeout({ ms: 30 }));
  app.get('/slow', (_req, res) => setTimeout(() => res.json({ late: true }), 90));
  const slow = http.createServer(app);
  await new Promise((resolve) => slow.listen(0, '127.0.0.1', resolve));
  try {
    assert.equal((await fetch(`http://127.0.0.1:${slow.address().port}/slow`)).status, 503);
    await new Promise((resolve) => setTimeout(resolve, 90));
  } finally {
    await new Promise((resolve) => slow.close(resolve));
  }
});

test('an uploaded video gets a poster and starts without a full download', async (t) => {
  const ffmpeg = await import('ffmpeg-static').then((m) => m.default).catch(() => null);
  if (!ffmpeg || !fs.existsSync(ffmpeg)) return t.skip('ffmpeg is not installed');
  const name = `video-test-${process.pid}.mp4`;
  const file = path.join(VIDEOS_DIR, name);
  await run(ffmpeg, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=d=2:s=320x568', '-pix_fmt', 'yuv420p', file]);
  assert.equal(await startsFast(file), false);
  const series = await Series.findOne();
  const episode = await Episode.create({
    seriesId: series._id,
    episodeNumber: 900,
    title: 'Raw upload',
    videoUrl: `/api/episodes/stream/${name}`,
    videoFilename: name,
    durationSec: 2,
  });
  await Job.deleteMany({});
  await enqueue('video.prepare', { episodeId: String(episode._id) });
  await runNextJob();
  const done = await Episode.findById(episode._id).lean();
  const made = [
    file,
    path.join(VIDEOS_DIR, done.videoFilename),
    path.join(COVERS_DIR, path.basename(done.thumbnailUrl)),
  ];
  try {
    assert.notEqual(done.videoFilename, name);
    assert.equal(await startsFast(made[1]), true);
    const poster = await fetch(base + done.thumbnailUrl);
    assert.equal(poster.headers.get('content-type'), 'image/webp');
    const cleanup = await Job.findOne({ type: 'media.delete' }).lean();
    assert.equal(cleanup.payload.filename, name);
    assert.ok(cleanup.runAt > new Date(Date.now() + 12 * 3600 * 1000));
  } finally {
    made.forEach((f) => fs.rmSync(f, { force: true }));
    await Episode.deleteOne({ _id: episode._id });
  }
});

test('a backup can really be restored', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'backup-test-'));
  const file = path.join(dir, 'db.ndjson.gz');
  try {
    const snapshot = async () => ({
      users: await User.find().sort({ _id: 1 }).lean(),
      series: await Series.find().sort({ _id: 1 }).lean(),
    });
    const before = await snapshot();
    await writeBackup(file);
    await User.deleteMany({});
    await Series.updateMany({}, { $set: { title: 'damaged' } });
    await restoreBackup(file);
    assert.deepEqual(await snapshot(), before);

    fs.truncateSync(file, Math.floor(fs.statSync(file).size / 2));
    await assert.rejects(checkBackup(file));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('p95 is measured per route and shown only to admins', async () => {
  const buckets = new Array(BUCKETS.length + 1).fill(0);
  buckets[0] = 94; // up to 10 ms
  buckets[7] = 6; // 500 to 800 ms
  const p95 = percentile(buckets, 0.95);
  assert.ok(p95 > 500 && p95 <= 800, String(p95));
  assert.ok(percentile(buckets, 0.5) <= 10);

  const { performance } = await (await call('GET', '/api/admin/performance', { token: tokens.admin })).json();
  // Only the slowest routes are listed. Signing in hashes a password, so it is always one.
  const row = performance.routes.find((r) => r.route === 'POST /api/auth/login');
  assert.ok(row && row.count > 0 && row.p95 >= row.p50, JSON.stringify(performance.routes));
});

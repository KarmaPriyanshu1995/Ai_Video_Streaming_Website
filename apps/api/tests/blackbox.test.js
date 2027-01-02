// Black box checks: only what goes in over HTTP and what comes out, the way an outsider sees
// the API. Each test names its technique (see .claude/skills/black-box-test-design).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { seedDatabaseIfEmpty } from '../src/seed.js';

const PASSWORD = 'Password@123';
const PROMPT = 'A red kite flies over old Jaipur at sunrise, slow crane shot';
const NOBODY = '0'.repeat(24);
let server;
let base;
let count = 0;

// Every call comes from its own address, so the rate limit for one visitor stays out of the way.
async function call(method, path, token, body, at = base) {
  count += 1;
  const isForm = body instanceof FormData;
  const res = await fetch(at + path, {
    method,
    redirect: 'manual',
    signal: AbortSignal.timeout(15000),
    headers: {
      'X-Forwarded-For': `10.${(count >> 16) & 255}.${(count >> 8) & 255}.${count & 255}`,
      ...(body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined || isForm ? body : typeof body === 'string' ? body : JSON.stringify(body),
  });
  const text = await res.text();
  let data = {};
  try {
    data = JSON.parse(text);
  } catch {
    data = { text };
  }
  return { status: res.status, data };
}
const person = (fields = {}) => ({
  name: 'Black Box',
  email: `blackbox${(count += 1)}@example.com`,
  password: PASSWORD,
  ...fields,
});
const signUp = async (fields) => (await call('POST', '/api/auth/register', '', person(fields))).data;
const logIn = async (email, password = PASSWORD) =>
  (await call('POST', '/api/auth/login', '', { email, password })).data.token;
const logInAdmin = () => logIn('admin@storyloom.in', 'Demo@1234');

function form(fields) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}
async function newVideo(token, fields = {}) {
  const { data } = await call('POST', '/api/series', token, form({ title: 'Kite', synopsis: 'A story', genre: 'Drama' }));
  const episode = await call(
    'POST',
    '/api/episodes',
    token,
    form({
      seriesId: data.series._id,
      episodeNumber: '1',
      title: 'First',
      videoUrl: 'https://example.com/v.mp4',
      fullPromptText: PROMPT,
      priceMinor: '4900',
      accessType: 'free',
      ...fields,
    })
  );
  return { series: data.series, episode };
}

// [what, value, expected status]
async function table(rows, send) {
  const wrong = [];
  for (const [what, value, expected] of rows) {
    const { status, data } = await send(value);
    if (status !== expected) wrong.push(`${what}: expected ${expected}, got ${status} ${data.error || ''}`);
    else if (status >= 400 && !data.error) wrong.push(`${what}: refused without saying why`);
  }
  assert.deepEqual(wrong, []);
}

test.before(async () => {
  await connectDatabase();
  await seedDatabaseIfEmpty();
  server = http.createServer(createApp());
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  await disconnectDatabase();
});

test('boundary values: sign-up name and password lengths', async () => {
  await table(
    [
      ['name of 1 letter', { name: 'A' }, 400],
      ['name of 2', { name: 'Al' }, 201],
      ['name of 80', { name: 'A'.repeat(80) }, 201],
      ['name of 81', { name: 'A'.repeat(81) }, 400],
      ['name of spaces', { name: '     ' }, 400],
      ['Hindi name', { name: 'आरव मेहता' }, 201],
      ['password of 7', { password: 'a'.repeat(7) }, 400],
      ['password of 8', { password: 'a'.repeat(8) }, 201],
      ['password of 100', { password: 'a'.repeat(100) }, 201],
      ['password of 101', { password: 'a'.repeat(101) }, 400],
    ],
    (fields) => call('POST', '/api/auth/register', '', person(fields))
  );
});

test('equivalence classes: sign-up email and role', async () => {
  await table(
    [
      ['no email', { email: undefined }, 400],
      ['empty email', { email: '' }, 400],
      ['no @', { email: 'someone.example.com' }, 400],
      ['no domain', { email: 'someone@' }, 400],
      ['a list', { email: ['a@example.com'] }, 400],
      ['a plus address', { email: 'some+one@example.com' }, 201],
      ['an account made as admin', { role: 'admin' }, 400],
      ['a viewer', { role: 'viewer' }, 201],
      ['a creator', { role: 'creator' }, 201],
    ],
    (fields) => call('POST', '/api/auth/register', '', person(fields))
  );
});

test('one person, one account: capitals in the email change nothing', async () => {
  const email = 'Mixed.Case@Example.com';
  assert.equal((await call('POST', '/api/auth/register', '', person({ email }))).status, 201);
  assert.equal((await call('POST', '/api/auth/register', '', person({ email: email.toLowerCase() }))).status, 409);
  for (const typed of [email, email.toLowerCase(), email.toUpperCase()]) {
    assert.ok(await logIn(typed), `cannot sign in as ${typed}`);
  }
});

test('boundary values: prompt price and prompt text', async () => {
  const { token } = await signUp({ role: 'creator' });
  const { episode } = await newVideo(token);
  const episodeId = episode.data.episode._id;
  await table(
    [
      ['free', { priceMinor: 0 }, 201],
      ['₹0.01', { priceMinor: 1 }, 400],
      ['₹28.99', { priceMinor: 2899 }, 400],
      ['₹29', { priceMinor: 2900 }, 201],
      ['₹999', { priceMinor: 99900 }, 201],
      ['₹999.01', { priceMinor: 99901 }, 400],
      ['below zero', { priceMinor: -2900 }, 400],
      ['words as price', { priceMinor: 'free' }, 400],
      ['19 characters', { fullPromptText: 'a red kite flies ov' }, 400],
      ['20 characters', { fullPromptText: 'a red kite flies ove' }, 201],
      ['only a link', { fullPromptText: 'https://example.com/a/very/long/link/to/a/prompt' }, 400],
      ['one word again and again', { fullPromptText: 'kite '.repeat(20) }, 400],
      ['a Hindi prompt', { fullPromptText: 'सूर्योदय के समय पुराने जयपुर के ऊपर एक लाल पतंग उड़ती है' }, 201],
      ['a video that is not there', { episodeId: NOBODY }, 404],
    ],
    (fields) => call('POST', '/api/prompts', token, { episodeId, fullPromptText: PROMPT, priceMinor: 4900, ...fields })
  );
});

test('boundary values: pages of a list', async () => {
  for (const [query, page, limit] of [
    ['', 1, 24],
    ['?page=0&limit=0', 1, 24],
    ['?page=-1&limit=-5', 1, 24],
    ['?page=abc&limit=abc', 1, 24],
    ['?page=1&limit=1', 1, 1],
    ['?limit=50', 1, 50],
    ['?limit=51', 1, 50],
    ['?limit=1e9', 1, 50],
    ['?page=99999999', 10000, 24],
  ]) {
    const { status, data } = await call('GET', `/api/series${query}`);
    assert.equal(status, 200, query);
    assert.deepEqual([data.pagination.page, data.pagination.limit], [page, limit], query);
    assert.ok(data.series.length <= limit, query);
  }
});

test('search: special characters are plain text, and nothing found is an empty list', async () => {
  const all = (await call('GET', '/api/series')).data.series;
  const word = all[0].title.slice(0, 5);
  const search = async (q) => (await call('GET', `/api/series?q=${encodeURIComponent(q)}`)).data.series;
  assert.ok((await search(word.toUpperCase())).some((s) => s._id === all[0]._id), 'capitals hide a result');
  assert.equal((await search('   ')).length, all.length, 'spaces should show everything');
  for (const q of ['.*', '(', '[a-', '\\', '$where', 'nothing like this', 'x'.repeat(5000)]) {
    assert.deepEqual(await search(q), [], q.slice(0, 20));
  }
});

// Decision table: who may do what. Each column is one kind of visitor.
test('decision table: guest, viewer, creator and admin', async () => {
  const viewer = (await signUp()).token;
  const creator = (await signUp({ role: 'creator' })).token;
  const admin = await logInAdmin();
  const { series, episode } = await newVideo(creator);
  const other = (await signUp({ role: 'creator' })).token;
  const sell = { episodeId: episode.data.episode._id, fullPromptText: PROMPT, priceMinor: 4900 };
  const wrong = [];
  for (const [method, path, body, ...expected] of [
    //                                                 guest viewer another creator, admin
    ['GET', '/api/series', undefined, 200, 200, 200, 200],
    ['GET', '/api/prompts', undefined, 200, 200, 200, 200],
    ['GET', `/api/series/${series.slug}`, undefined, 200, 200, 200, 200],
    ['GET', '/api/auth/me', undefined, 401, 200, 200, 200],
    ['GET', '/api/prompts/my-purchases', undefined, 401, 200, 200, 200],
    ['GET', '/api/refunds/mine', undefined, 401, 200, 200, 200],
    ['GET', '/api/earnings', undefined, 401, 403, 200, 200],
    ['GET', '/api/series/creator/mine', undefined, 401, 403, 200, 200],
    ['POST', '/api/prompts', sell, 401, 403, 403, 201],
    ['POST', '/api/earnings/payouts', { upiId: 'name@bank' }, 401, 403, 400, 400],
    ['GET', '/api/admin/stats', undefined, 401, 403, 403, 200],
    ['GET', '/api/admin/users', undefined, 401, 403, 403, 200],
    ['GET', '/api/admin/payouts', undefined, 401, 403, 403, 200],
  ]) {
    for (const [i, [who, token]] of [['guest', ''], ['viewer', viewer], ['creator', other], ['admin', admin]].entries()) {
      const { status } = await call(method, path, token, body);
      if (status !== expected[i]) wrong.push(`${who} ${method} ${path}: expected ${expected[i]}, got ${status}`);
    }
  }
  assert.deepEqual(wrong, []);
});

// State transition: for sale, owned, taken off sale, gone. The moves that must be refused count most.
test('state transitions: a prompt from sale to owned to off sale', async () => {
  const creator = (await signUp({ role: 'creator' })).token;
  const buyer = (await signUp()).token;
  const late = (await signUp()).token;
  const { series } = await newVideo(creator);
  const look = async (token) => (await call('GET', `/api/prompts/series/${series._id}`, token)).data.packs[0];
  const order = (token, promptPackId) =>
    call('POST', '/api/payments/razorpay/create-order', token, { purpose: 'prompt_pack', promptPackId });

  const pack = await look('');
  assert.equal(pack.unlocked, false);
  assert.equal(JSON.stringify(pack).includes(PROMPT), false, 'the paid prompt leaks to a guest');
  assert.equal((await order('', pack._id)).status, 401);
  assert.equal((await order(creator, pack._id)).status, 400, 'a creator buys from themselves');

  const first = await order(buyer, pack._id);
  assert.equal((await look(buyer)).unlocked, false, 'an order without a payment opens the prompt');
  const pay = { razorpay_order_id: first.data.order.razorpayOrderId };
  assert.notEqual((await call('POST', '/api/payments/razorpay/verify', late, pay)).status, 200, "another person's order");
  assert.equal((await call('POST', '/api/payments/razorpay/verify', buyer, pay)).status, 200);
  assert.equal((await look(buyer)).fullPromptText, PROMPT);
  assert.equal((await look(late)).unlocked, false);
  assert.equal((await order(buyer, pack._id)).status, 409, 'bought twice');

  assert.equal((await call('POST', `/api/prompts/${pack._id}/archive`, buyer)).status, 403);
  assert.equal((await call('POST', `/api/prompts/${pack._id}/archive`, creator)).status, 200);
  assert.equal((await order(late, pack._id)).status, 404, 'sold after it was taken off sale');
  assert.equal((await look(buyer)).fullPromptText, PROMPT, 'the buyer lost what they paid for');
});

test('state transitions: a deleted account is really closed', async () => {
  const { token, user } = await signUp();
  assert.equal((await call('DELETE', '/api/auth/me', token)).status, 200);
  assert.equal((await call('GET', '/api/auth/me', token)).status, 401);
  assert.equal(await logIn(user.email), undefined);
  assert.equal((await call('POST', '/api/auth/register', '', person({ email: user.email }))).status, 201);
});

test('equivalence classes: an unclear order from the admin panel suspends nobody', async () => {
  const admin = await logInAdmin();
  const { token, user } = await signUp();
  await table(
    [
      ['nothing', {}, 400],
      ['a word', { isActive: 'true' }, 400],
      ['a number', { isActive: 0 }, 400],
    ],
    (body) => call('PATCH', `/api/admin/users/${user.id}/status`, admin, body)
  );
  assert.equal((await call('GET', '/api/auth/me', token)).status, 200);
  assert.equal((await call('PATCH', `/api/admin/users/${user.id}/status`, admin, { isActive: false })).status, 200);
  assert.equal((await call('GET', '/api/auth/me', token)).status, 401);
});

test('a public legal page does not show its old versions, or who changed it', async () => {
  const admin = await logInAdmin();
  const contentMarkdown = '# Terms\n\nThe newest terms of this site.';
  assert.equal((await call('PUT', '/api/admin/policies/terms', admin, { title: 'Terms', contentMarkdown })).status, 200);
  const { policy } = (await call('GET', '/api/public/policies/terms')).data;
  assert.equal(policy.contentMarkdown, contentMarkdown);
  assert.deepEqual([policy.history, policy.updatedBy], [undefined, undefined]);
});

// Error guessing. The addresses are read from the routes, so a new one is covered by itself.
test('junk sent to every address is refused, never a crash', async () => {
  const src = (file) => fs.readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
  const app = src('app.js');
  const files = new Map([...app.matchAll(/import (\w+) from '\.\/(routes\/\w+\.js)'/g)].map((m) => [m[1], m[2]]));
  const addresses = [];
  for (const [, mount, name] of app.matchAll(/app\.use\('(\/api\/\w+)', (\w+)\)/g)) {
    for (const [, method, path] of src(files.get(name)).matchAll(/router\.(get|post|put|patch|delete)\(\s*'([^']+)'/g)) {
      addresses.push([method.toUpperCase(), mount + (path === '/' ? '' : path)]);
    }
  }
  assert.ok(addresses.length > 80, `found only ${addresses.length} addresses`);

  const fields =
    'name email password role title synopsis genre tags reason details episodeId seriesId promptPackId purchaseId purpose amountMinor priceMinor fullPromptText upiId status isActive value offerType maxRedemptions code action watchMs commentText eventType sessionId path city businessName format headline durationDays radiusKm bidMinor budgetMinor campaignId method shareToken deviceHash otp newPassword channelName bio preferredAiTools razorpay_order_id razorpay_payment_id razorpay_signature agree note content supportEmail creatorRevenueSplitPct creatorBio creatorChannelName episodeNumber seasonNumber videoUrl coverUrl accessType caption'.split(
      ' '
    );
  const every = (value) => Object.fromEntries(fields.map((f) => [f, value]));
  const bodies = [
    undefined, '{"broken":', '[]', '"text"', 'null',
    every(null), every(''), every({ a: 1 }), every(['x', 1]), every(-1), every(1e308), every(true),
    every('\u0000🙂\u202e'), every('x'.repeat(5000)), every(NOBODY),
  ];
  const ids = [NOBODY, 'abc', '%00', '..%2f..%2fetc%2fpasswd', '%E0%A4%A'];

  const admin = await logInAdmin();
  assert.ok(admin, 'the admin could not sign in');
  const crashed = new Set();
  const answers = {};
  for (const [method, path] of addresses) {
    if (method === 'DELETE' && path === '/api/auth/me') continue;
    const writes = method !== 'GET' && method !== 'DELETE';
    const ready = path.replace(/:\w+/g, NOBODY);
    // A new server and new accounts each time: nobody runs into the rate limit, or keeps
    // what junk did to them at the address before.
    const fresh = http.createServer(createApp());
    await new Promise((resolve) => fresh.listen(0, resolve));
    const at = `http://127.0.0.1:${fresh.address().port}`;
    const tokens = ['', (await signUp()).token, (await signUp({ role: 'creator' })).token, admin];
    await Promise.all(
      tokens.map(async (token) => {
        const jobs = writes
          ? bodies.map((body) => [ready, body])
          : [[`${ready}?page=-1&limit=x&q=${encodeURIComponent('([')}&status=zzz&role=%5B&sort=__proto__`], [`${ready}?q=%00`]];
        if (/:\w/.test(path)) for (const id of ids) jobs.push([path.replace(/:\w+/g, id), writes ? {} : undefined]);
        for (const [address, body] of jobs) {
          const { status, data } = await call(method, address, token, body, at).catch((err) => ({
            status: 599,
            data: { error: err.message },
          }));
          answers[status] = (answers[status] || 0) + 1;
          // 503: switched off here, such as payments and email without keys
          if (status >= 500 && status !== 503) {
            crashed.add(`${method} ${address.slice(0, 90)} ${JSON.stringify(body)?.slice(0, 60)}: ${status} ${data.error || data.text}`);
          }
        }
      })
    );
    fresh.closeAllConnections();
    await new Promise((resolve) => fresh.close(resolve));
  }
  // "Too many requests" would mean that the junk never arrived.
  assert.equal(answers[429] || 0, 0);
  assert.deepEqual([...crashed], []);
  assert.equal((await call('GET', '/api/health')).status, 200);
});

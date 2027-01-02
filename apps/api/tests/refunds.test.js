// Approvals and refunds must work without anyone in the admin panel.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { runNextJob } from '../src/jobs/queue.js';
import { CreatorLedger } from '../src/models/CreatorLedger.js';
import { Episode } from '../src/models/Episode.js';
import { Job } from '../src/models/Job.js';
import { PaymentOrder } from '../src/models/PaymentOrder.js';
import { PromptPack } from '../src/models/PromptPack.js';
import { PromptPurchase } from '../src/models/PromptPurchase.js';
import { Refund } from '../src/models/Refund.js';
import { Series } from '../src/models/Series.js';
import { PolicyDocument } from '../src/models/PolicyDocument.js';
import { SiteSettings } from '../src/models/SiteSettings.js';
import { User } from '../src/models/User.js';
import { promptProblem } from '../src/promptPacks.js';
import { settleDueRefunds } from '../src/services/refunds.js';
import { seedDatabaseIfEmpty } from '../src/seed.js';
import { ensureSiteDefaults } from '../src/setup.js';
import { signToken } from '../src/middleware/auth.js';

const DAY = 86400000;
const SECRET = 'whsec_refunds';
let server;
let base;
let creator;
let admin;
let people = 0;

// Stands in for Razorpay and keeps what was asked of it.
const realFetch = globalThis.fetch;
const razorpay = { refunds: [], refuse: '', orderPayments: {} };
globalThis.fetch = async (url, options = {}) => {
  const path = String(url).split('api.razorpay.com/v1')[1];
  if (!path) return realFetch(url, options);
  const json = (status, body) => new Response(JSON.stringify(body), { status });
  if (path === '/orders') return json(200, { id: `order_${crypto.randomUUID().slice(0, 12)}` });
  const ofOrder = path.match(/^\/orders\/(.+)\/payments$/);
  if (ofOrder) return json(200, { items: razorpay.orderPayments[ofOrder[1]] || [] });
  if (razorpay.refuse) return json(400, { error: { description: razorpay.refuse } });
  const key = options.headers['X-Refund-Idempotency'];
  razorpay.refunds.push({ payment: path.split('/')[2], key, ...JSON.parse(options.body) });
  return json(200, { id: `rfnd_${key}`, status: 'processed' });
};

const call = async (method, url, token, body, headers = {}) => {
  const res = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...headers },
    body: body && (typeof body === 'string' ? body : JSON.stringify(body)),
  });
  return { status: res.status, ...(await res.json()) };
};

async function person(fields = {}) {
  people += 1;
  const user = await User.create({
    name: `Person ${people}`,
    email: `person${people}@example.com`,
    passwordHash: 'x',
    ...fields,
  });
  return { _id: user._id, token: signToken(user) };
}

async function videoWithPrompt(fullPromptText = 'A red kite flies over old Jaipur at sunrise, slow crane shot') {
  const series = await Series.findOne({ slug: 'jaipur-clockwork' }).lean();
  const last = await Episode.findOne({ seriesId: series._id }).sort({ episodeNumber: -1 }).lean();
  const episode = await Episode.create({
    seriesId: series._id,
    episodeNumber: last.episodeNumber + 1,
    title: 'Kite',
    videoUrl: 'https://example.com/v.mp4',
  });
  const pack = await PromptPack.create({
    creatorId: creator._id,
    seriesId: series._id,
    episodeId: episode._id,
    title: 'Kite prompt',
    previewText: 'Kite',
    fullPromptText,
    priceMinor: 10000,
  });
  return { pack, episode };
}

const webhook = (event, payload) => {
  const body = JSON.stringify({ event, payload });
  return call('POST', '/api/payments/razorpay/webhook', '', body, {
    'x-razorpay-signature': crypto.createHmac('sha256', SECRET).update(body).digest('hex'),
  });
};
const captured = (orderId, paymentId) =>
  webhook('payment.captured', { payment: { entity: { id: paymentId, order_id: orderId, amount: 10000 } } });

const newOrder = (buyer, pack) =>
  call('POST', '/api/payments/razorpay/create-order', buyer.token, {
    purpose: 'prompt_pack',
    promptPackId: pack._id,
  });

async function buy(buyer, pack) {
  const { order } = await newOrder(buyer, pack);
  const paymentId = `pay_${crypto.randomUUID().slice(0, 12)}`;
  await captured(order.razorpayOrderId, paymentId);
  const purchase = await PromptPurchase.findOne({ paymentOrderId: order.id }).lean();
  return { order, paymentId, purchase, purchaseId: String(purchase._id) };
}

const claim = (buyer, purchaseId, reason = 'wrong_video') =>
  call('POST', '/api/refunds', buyer.token, { purchaseId, reason });
const statusOf = async (purchaseId) => (await Refund.findOne({ purchaseId }).lean()).status;
const saleOf = (order) => CreatorLedger.findOne({ idempotencyKey: `prompt_rzp:${order.id}` }).lean();
const runJobs = async () => {
  while (await runNextJob());
};
const sentFor = (paymentId) => razorpay.refunds.filter((r) => r.payment === paymentId);

test.before(async () => {
  await connectDatabase();
  await seedDatabaseIfEmpty();
  await Promise.all([Refund.init(), PromptPurchase.init(), CreatorLedger.init(), Job.init()]);
  Object.assign(env, {
    razorpayKeyId: 'rzp_live_x',
    razorpayKeySecret: 'secret',
    razorpayWebhookSecret: SECRET,
  });
  server = http.createServer(createApp());
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  const tokenFor = async (email) => {
    const user = await User.findOne({ email });
    return { _id: user._id, token: signToken(user) };
  };
  creator = await tokenFor('creator@storyloom.in');
  admin = await tokenFor('admin@storyloom.in');
});

test.beforeEach(() => {
  razorpay.refuse = '';
});

test.after(async () => {
  globalThis.fetch = realFetch;
  await new Promise((resolve) => server.close(resolve));
  await disconnectDatabase();
});

test('a new creator and their series are public at once, unless an admin turned them down', async () => {
  const { signupId, devOtp } = await call('POST', '/api/auth/register', '', {
    name: 'New Creator',
    email: 'new@example.com',
    password: 'Password@123',
    role: 'creator',
  });
  const { user, token } = await call('POST', '/api/auth/register/verify', '', { signupId, otp: devOtp });
  assert.equal(user.creatorStatus, 'approved');
  const make = () =>
    call('POST', '/api/series', token, { title: 'First', synopsis: 'A story', genre: 'Drama' });
  const { series } = await make();
  assert.equal(series.status, 'approved');

  await call('PATCH', `/api/admin/series/${series._id}/moderate`, admin.token, { status: 'rejected' });
  assert.equal((await make()).series.status, 'pending');

  await User.updateOne({ email: 'new@example.com' }, { $set: { creatorStatus: 'rejected' } });
  const again = await call('POST', '/api/auth/apply-creator', token, {});
  assert.equal(again.user.creatorStatus, 'pending');
});

test('a site with old settings is switched on once, and an admin can switch it off for good', async () => {
  const waiting = await person({ role: 'creator', creatorStatus: 'pending' });
  await SiteSettings.collection.updateOne(
    { key: 'global' },
    { $set: { autoApproveCreators: false }, $unset: { autoApproveSeries: '' } }
  );
  await ensureSiteDefaults();
  assert.equal((await User.findById(waiting._id).lean()).creatorStatus, 'approved');
  assert.equal((await SiteSettings.findOne().lean()).autoApproveCreators, true);

  // The admin panel sends back every field it was given.
  const { settings } = await call('GET', '/api/admin/site-settings', admin.token);
  const off = { ...settings, autoApproveCreators: false, autoApproveSeries: false };
  assert.equal((await call('PUT', '/api/admin/site-settings', admin.token, off)).status, 200);
  await ensureSiteDefaults();
  assert.equal((await SiteSettings.findOne().lean()).autoApproveCreators, false);
  await SiteSettings.updateOne({}, { $set: { autoApproveCreators: true, autoApproveSeries: true } });
});

test('stored texts get the new brand name once, and an admin can write the old one later', async () => {
  const old = 'StoryLoom respects you. Write to support@storyloom.in.';
  await PolicyDocument.updateOne({ slug: 'privacy' }, { $set: { contentMarkdown: old, version: 3 } });
  await SiteSettings.updateOne(
    {},
    { $set: { brandInTexts: '', faqs: [{ question: 'Is StoryLoom free?', answer: 'Yes' }] } }
  );
  await ensureSiteDefaults();
  const policy = await PolicyDocument.findOne({ slug: 'privacy' }).lean();
  assert.equal(policy.contentMarkdown, 'Cinerasa respects you. Write to support@storyloom.in.');
  assert.equal(policy.version, 4);
  assert.equal(policy.history[0].contentMarkdown, old);
  assert.equal((await SiteSettings.findOne().lean()).faqs[0].question, 'Is Cinerasa free?');

  await PolicyDocument.updateOne({ slug: 'privacy' }, { $set: { contentMarkdown: 'Once StoryLoom' } });
  await ensureSiteDefaults();
  assert.equal((await PolicyDocument.findOne({ slug: 'privacy' }).lean()).contentMarkdown, 'Once StoryLoom');
});

test('three different viewers reporting a series hide it, and an admin can bring it back', async () => {
  const series = await Series.findOne({ slug: 'the-monsoon-postman' }).lean();
  const video = await Episode.findOne({ seriesId: series._id, accessType: 'free' }).lean();
  const report = (token) => call('POST', `/api/series/${series._id}/report`, token, { reason: 'inappropriate' });
  const status = async () => (await Series.findById(series._id).lean()).status;
  const viewers = [await person(), await person(), await person()];
  for (const token of ['', '', '', viewers[0].token, viewers[0].token, viewers[0].token, viewers[1].token]) {
    await report(token);
  }
  assert.equal(await status(), 'approved');
  await report(viewers[2].token);
  assert.equal(await status(), 'pending');
  assert.equal((await call('GET', `/api/episodes/${video._id}/watch`, viewers[0].token)).status, 404);

  await call('PATCH', `/api/admin/series/${series._id}/moderate`, admin.token, { status: 'approved' });
  await report(viewers[2].token);
  assert.equal(await status(), 'approved');
});

test('an empty or junk prompt cannot be sold', () => {
  for (const junk of ['short', 'https://example.com/my-long-prompt-link', 'test test test test test test test']) {
    assert.ok(promptProblem(junk), junk);
  }
  assert.equal(promptProblem('बारिश में चाय की दुकान, धीमा कैमरा, सुनहरी रोशनी'), '');
  assert.equal(promptProblem('雨の夜、東京の路地を歩く猫。ネオンの光が水たまりに映る。'), '');
});

test('paying twice for one prompt sends the second payment back by itself', async () => {
  const buyer = await person();
  const { pack } = await videoWithPrompt();
  const [{ order: first }, { order: second }] = [await newOrder(buyer, pack), await newOrder(buyer, pack)];
  // Both payments, each reported twice, at the same moment.
  await Promise.all([
    captured(first.razorpayOrderId, 'pay_A'),
    captured(second.razorpayOrderId, 'pay_B'),
    captured(first.razorpayOrderId, 'pay_A'),
    captured(second.razorpayOrderId, 'pay_B'),
  ]);
  await runJobs();
  assert.equal(sentFor('pay_A').length + sentFor('pay_B').length, 1);
  assert.equal(await PromptPurchase.countDocuments({ buyerUserId: buyer._id, status: 'completed' }), 1);
  assert.equal((await PromptPack.findById(pack._id).lean()).salesCount, 1);
  assert.equal(await CreatorLedger.countDocuments({ note: /Kite prompt/, status: 'pending' }), 1);

  // A second payment on the same order.
  const kept = sentFor('pay_A').length ? second : first;
  await captured(kept.razorpayOrderId, 'pay_C');
  await captured(kept.razorpayOrderId, 'pay_C');
  await runJobs();
  assert.equal(sentFor('pay_C').length, 1);
  assert.equal((await PaymentOrder.findById(kept.id).lean()).status, 'paid');
});

test('"charged twice" checks Razorpay for a payment the site never heard about', async () => {
  const buyer = await person();
  const { pack } = await videoWithPrompt();
  const { order: lost } = await newOrder(buyer, pack);
  const { purchaseId } = await buy(buyer, pack);
  assert.equal((await claim(buyer, purchaseId, 'charged_twice')).status, 409);
  razorpay.orderPayments[lost.razorpayOrderId] = [{ id: 'pay_lost', status: 'captured' }];
  assert.equal((await claim(buyer, purchaseId, 'charged_twice')).doubleCharges, 1);
  await runJobs();
  assert.equal(sentFor('pay_lost').length, 1);
  assert.equal((await PromptPurchase.findById(purchaseId).lean()).status, 'completed');
});

test('a missing prompt is refunded at once, and a prompt that is there is not', async () => {
  const buyer = await person();
  const good = await buy(buyer, (await videoWithPrompt()).pack);
  assert.equal((await claim(buyer, good.purchaseId, 'missing')).status, 409);

  const bad = await buy(buyer, (await videoWithPrompt('aaaaaaaaaaaaaaaaaaaaaaaaaaaaa')).pack);
  assert.equal((await claim(buyer, bad.purchaseId, 'missing')).refund.status, 'approved');
  await runJobs();
  assert.equal(await statusOf(bad.purchaseId), 'refunded');
  assert.equal(sentFor(bad.paymentId)[0].amount, 10000);
  assert.equal((await saleOf(bad.order)).status, 'reversed');
});

test('wrong video: the creator agrees, so the buyer is paid back and the sale stops', async () => {
  const buyer = await person();
  const { pack } = await videoWithPrompt();
  const { purchaseId, order, paymentId } = await buy(buyer, pack);
  assert.equal((await claim(await person(), purchaseId)).status, 404);
  const { refund } = await claim(buyer, purchaseId);
  assert.equal(refund.status, 'waiting_creator');
  assert.ok((await saleOf(order)).availableAt > new Date(Date.now() + 9 * DAY));

  const other = await person({ role: 'creator', creatorStatus: 'approved' });
  const answer = (who) => call('POST', `/api/refunds/${refund._id}/answer`, who.token, { agree: true });
  assert.equal((await answer(other)).status, 404);
  const { claims } = await call('GET', '/api/refunds/claims', creator.token);
  assert.ok(claims.some((c) => c._id === refund._id));
  assert.equal((await answer(creator)).claim.status, 'approved');
  await runJobs();
  assert.equal(sentFor(paymentId).length, 1);
  assert.equal((await PromptPack.findById(pack._id).lean()).status, 'archived');
  const { purchases } = await call('GET', '/api/prompts/my-purchases', buyer.token);
  assert.equal(purchases.length, 0);
  assert.equal((await newOrder(buyer, pack)).status, 404);
});

test('wrong video: a silent creator loses the claim, but a buyer cannot live off silence', async () => {
  const buyer = await person();
  const results = [];
  for (let i = 0; i < 4; i += 1) {
    const { purchaseId } = await buy(buyer, (await videoWithPrompt()).pack);
    await claim(buyer, purchaseId);
    await settleDueRefunds(new Date(Date.now() + 2 * DAY));
    assert.equal(await statusOf(purchaseId), 'waiting_creator');
    await settleDueRefunds(new Date(Date.now() + 3 * DAY + 1000));
    await runJobs();
    results.push(await statusOf(purchaseId));
  }
  assert.deepEqual(results, ['refunded', 'refunded', 'refunded', 'contested']);
});

test('wrong video: the creator disagrees and nobody else complains, so the claim closes', async () => {
  const buyer = await person();
  const { purchaseId, order, paymentId } = await buy(buyer, (await videoWithPrompt()).pack);
  const { refund } = await claim(buyer, purchaseId);
  const url = `/api/refunds/${refund._id}/answer`;
  assert.equal((await call('POST', url, creator.token, { agree: false, note: 'It is right' })).claim.status, 'contested');
  await settleDueRefunds(new Date(Date.now() + 9 * DAY));
  assert.equal(await statusOf(purchaseId), 'contested');
  await settleDueRefunds(new Date(Date.now() + 10 * DAY + 1000));
  assert.equal(await statusOf(purchaseId), 'declined');
  await runJobs();
  assert.equal(sentFor(paymentId).length, 0);
  assert.equal((await saleOf(order)).status, 'pending');
  assert.equal((await claim(buyer, purchaseId)).refund.status, 'declined');
});

test('wrong video: three buyers settle it against the creator', async () => {
  const { pack } = await videoWithPrompt();
  const sales = [];
  for (let i = 0; i < 3; i += 1) {
    const buyer = await person();
    sales.push({ buyer, ...(await buy(buyer, pack)) });
  }
  const { refund } = await claim(sales[0].buyer, sales[0].purchaseId);
  await call('POST', `/api/refunds/${refund._id}/answer`, creator.token, { agree: false });
  await claim(sales[1].buyer, sales[1].purchaseId);
  assert.equal((await claim(sales[2].buyer, sales[2].purchaseId)).refund.status, 'approved');
  await runJobs();
  for (const s of sales) assert.equal(await statusOf(s.purchaseId), 'refunded');
  assert.equal((await PromptPack.findById(pack._id).lean()).status, 'archived');
});

test('no refund after 7 days', async () => {
  const buyer = await person();
  const { purchaseId } = await buy(buyer, (await videoWithPrompt()).pack);
  await PromptPurchase.collection.updateOne(
    { buyerUserId: buyer._id },
    { $set: { createdAt: new Date(Date.now() - 8 * DAY) } }
  );
  assert.equal((await claim(buyer, purchaseId)).status, 400);
});

test('money that Razorpay cannot return yet is tried again, never twice, and then handed to a person', async () => {
  const buyer = await person();
  const { pack } = await videoWithPrompt('bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb');
  const { purchaseId, paymentId, order } = await buy(buyer, pack);
  razorpay.refuse = 'Your account does not have enough balance to carry out the refund operation.';
  await claim(buyer, purchaseId, 'missing');
  await runJobs();
  assert.equal(await statusOf(purchaseId), 'approved');
  assert.equal((await saleOf(order)).status, 'reversed');
  assert.equal((await PromptPurchase.findById(purchaseId).lean()).status, 'completed');

  razorpay.refuse = '';
  await settleDueRefunds(new Date(Date.now() + 3600000));
  await settleDueRefunds(new Date(Date.now() + 3600000));
  await Job.updateMany({ status: 'queued' }, { $set: { runAt: new Date() } });
  await runJobs();
  assert.equal(sentFor(paymentId).length, 1);
  assert.equal(await statusOf(purchaseId), 'refunded');

  const { razorpayRefundId } = await Refund.findOne({ purchaseId }).lean();
  await webhook('refund.failed', { refund: { entity: { id: razorpayRefundId } } });
  assert.equal(await statusOf(purchaseId), 'failed');
  assert.ok((await call('GET', '/api/admin/refunds', admin.token)).failedCount >= 1);
});

import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { enqueue } from '../jobs/queue.js';
import { invalidate } from '../lib/cache.js';
import { isEmailConfigured } from '../lib/email.js';
import { logger } from '../lib/logger.js';
import { isRazorpayLive, razorpayRequest } from '../lib/razorpay.js';
import { CreatorLedger } from '../models/CreatorLedger.js';
import { PaymentOrder } from '../models/PaymentOrder.js';
import { PromptPack } from '../models/PromptPack.js';
import { PromptPurchase } from '../models/PromptPurchase.js';
import { Refund } from '../models/Refund.js';
import { User } from '../models/User.js';
import { promptProblem } from '../promptPacks.js';

// Money goes back only for a fault: the prompt is missing, is for another video, or was
// charged twice. Everything here is decided without an admin and without running the prompt.
const DAY = 86400000;
export const REFUND_DAYS = 7; // after paying
export const CREATOR_DAYS = 3; // the creator's time to answer
export const CLOSE_DAYS = 10; // a claim nobody else backs up is closed after this
export const MIN_COMPLAINTS = 3; // this many buyers, and at least this share of them,
export const MIN_COMPLAINT_SHARE = 0.2; // saying "wrong video" settles it
export const MAX_SILENT_REFUNDS = 3; // per buyer in 90 days, so silence can't be farmed
const GIVE_UP_DAYS = 7; // of trying to send the money

const OPEN = ['waiting_creator', 'contested'];
const refuse = (status, message) => Object.assign(new Error(message), { status });
const rupees = (minor) => `₹${(minor / 100).toLocaleString('en-IN')}`;
export const saleKey = (orderId) => `prompt_rzp:${orderId}`;

async function notify(to, subject, text) {
  try {
    if (to && (await isEmailConfigured())) await enqueue('email.send', { to, subject, text });
  } catch (err) {
    logger.error({ err: err.message }, 'could not queue a refund email');
  }
}
const emailOf = async (userId) => (await User.findById(userId).select('email').lean())?.email;

const send = (refund, uniqueKey) => enqueue('refund.send', { refundId: String(refund._id) }, { uniqueKey });

/** Sends one payment straight back. Safe to call again for the same payment. */
export async function refundPayment(order, reason, { paymentId, amountMinor } = {}) {
  const extra = Boolean(paymentId) && paymentId !== order.razorpayPaymentId;
  const key = extra ? `payment:${paymentId}` : `order:${order._id}`;
  const existing = await Refund.findOne({ key }).lean();
  if (existing) return existing;
  try {
    const refund = await Refund.create({
      key,
      reason,
      buyerUserId: order.userId,
      promptPackId: order.meta?.promptPackId || null,
      paymentOrderId: order._id,
      razorpayPaymentId: paymentId || order.razorpayPaymentId,
      amountMinor: amountMinor || order.amountMinor,
      status: 'approved',
      decidedBy: 'payment_check',
      decidedAt: new Date(),
    });
    await send(refund);
    return refund;
  } catch (err) {
    if (err?.code !== 11000) throw err;
    return Refund.findOne({ key }).lean();
  }
}

/** Starts a buyer's claim. Returns the refund, or throws with the reason there is none. */
export async function openClaim(user, { purchaseId, reason, details }) {
  const purchase = await PromptPurchase.findOne({ _id: purchaseId, buyerUserId: user._id }).lean();
  if (!purchase) throw refuse(404, 'Purchase not found');
  if (purchase.paymentMethod !== 'razorpay' || !purchase.paymentOrderId) {
    throw refuse(400, 'This prompt was free, so there is nothing to refund.');
  }
  const key = `claim:${purchase._id}`;
  const earlier = await Refund.findOne({ key }).lean();
  if (earlier) return earlier;
  if (purchase.status === 'refunded') throw refuse(409, 'This purchase was already refunded.');
  const now = Date.now();
  if (now - new Date(purchase.createdAt).getTime() > REFUND_DAYS * DAY) {
    throw refuse(400, `A refund can be asked for within ${REFUND_DAYS} days of paying.`);
  }
  const [pack, order] = await Promise.all([
    PromptPack.findById(purchase.promptPackId).lean(),
    PaymentOrder.findById(purchase.paymentOrderId).lean(),
  ]);
  if (!order) throw refuse(404, 'Payment not found');

  const isMissing = !pack || Boolean(promptProblem(pack.fullPromptText));
  if (reason === 'missing' && !isMissing) {
    throw refuse(
      409,
      'The prompt is there: open it under My prompts. If it is for a different video, choose that reason instead.'
    );
  }
  const closesAt = new Date(now + CLOSE_DAYS * DAY);
  let refund;
  try {
    refund = await Refund.create({
      key,
      reason,
      buyerUserId: user._id,
      creatorId: purchase.creatorId,
      promptPackId: purchase.promptPackId,
      purchaseId: purchase._id,
      paymentOrderId: order._id,
      razorpayPaymentId: order.razorpayPaymentId,
      amountMinor: order.amountMinor,
      details,
      ...(isMissing
        ? { status: 'approved', decidedBy: 'prompt_check', decidedAt: new Date(now) }
        : { status: 'waiting_creator', respondBy: new Date(now + CREATOR_DAYS * DAY), closesAt }),
    });
  } catch (err) {
    if (err?.code !== 11000) throw err;
    return Refund.findOne({ key }).lean();
  }
  // The creator can't withdraw this sale while the claim is open.
  await CreatorLedger.updateOne(
    { idempotencyKey: saleKey(order._id), status: 'pending' },
    { $max: { availableAt: closesAt } }
  );
  if (isMissing) {
    await send(refund);
    return refund;
  }
  await settleByComplaints(refund.promptPackId);
  refund = await Refund.findById(refund._id).lean();
  if (refund.status === 'waiting_creator') {
    await notify(
      await emailOf(refund.creatorId),
      'A buyer says your prompt is for a different video',
      `A buyer of "${pack.title}" says the prompt is not for that video. Answer in Creator Studio within ${CREATOR_DAYS} days. Without an answer, the buyer gets the money back.`
    );
  }
  return refund;
}

async function approve(refundId, decidedBy, set = {}) {
  const refund = await Refund.findOneAndUpdate(
    { _id: refundId, status: { $in: OPEN } },
    { $set: { ...set, status: 'approved', decidedBy, decidedAt: new Date() } },
    { returnDocument: 'after' }
  ).lean();
  if (refund) await send(refund);
  return refund;
}

async function stopSelling(promptPackId) {
  await PromptPack.updateOne({ _id: promptPackId, status: 'active' }, { $set: { status: 'archived' } });
  await invalidate('prompts');
}

// Several separate buyers saying the same thing is proof enough: stop the sale, pay them all back.
async function settleByComplaints(promptPackId) {
  const [complaints, buyers] = await Promise.all([
    Refund.countDocuments({ promptPackId, reason: 'wrong_video', status: { $ne: 'declined' } }),
    PromptPurchase.countDocuments({ promptPackId, paymentMethod: 'razorpay' }),
  ]);
  if (complaints < MIN_COMPLAINTS || complaints < buyers * MIN_COMPLAINT_SHARE) return;
  await stopSelling(promptPackId);
  for (const { _id } of await Refund.find({ promptPackId, status: { $in: OPEN } }).select('_id').lean()) {
    await approve(_id, 'several_buyers');
  }
}

export async function answerClaim(creator, refundId, { agree, note }) {
  const mine = { _id: refundId, creatorId: creator._id, status: 'waiting_creator' };
  const claim = await Refund.findOne(mine).lean();
  if (!claim) throw refuse(404, 'This claim is closed or is not yours.');
  if (agree) {
    await stopSelling(claim.promptPackId);
    return (await approve(claim._id, 'creator', { creatorNote: note })) || Refund.findById(claim._id).lean();
  }
  return (
    (await Refund.findOneAndUpdate(
      mine,
      { $set: { status: 'contested', creatorNote: note } },
      { returnDocument: 'after' }
    ).lean()) || Refund.findById(claim._id).lean()
  );
}

/** Runs every minute: closes claims whose time is up and retries money that is stuck. */
export async function settleDueRefunds(now = new Date()) {
  const silent = await Refund.find({ status: 'waiting_creator', respondBy: { $lte: now } })
    .limit(500)
    .lean();
  for (const claim of silent) {
    const earlier = await Refund.countDocuments({
      buyerUserId: claim.buyerUserId,
      decidedBy: 'creator_silent',
      createdAt: { $gt: new Date(now.getTime() - 90 * DAY) },
    });
    if (earlier < MAX_SILENT_REFUNDS) await approve(claim._id, 'creator_silent');
    else {
      await Refund.updateOne({ _id: claim._id, status: 'waiting_creator' }, { $set: { status: 'contested' } });
    }
  }

  await Refund.updateMany(
    { status: 'contested', closesAt: { $lte: now } },
    { $set: { status: 'declined', decidedBy: 'time_up', decidedAt: now } }
  );

  // For example when the Razorpay balance was too low. Once an hour, for a week.
  const stuck = await Refund.find({
    status: 'approved',
    decidedAt: { $lte: new Date(now.getTime() - 15 * 60000) },
  })
    .limit(500)
    .lean();
  for (const refund of stuck) {
    if (now - refund.decidedAt > GIVE_UP_DAYS * DAY) await markFailed({ _id: refund._id, status: 'approved' });
    else await send(refund, `refund:${refund._id}:${Math.floor(now.getTime() / 3600000)}`);
  }
}

async function markFailed(filter, lastError) {
  const refund = await Refund.findOneAndUpdate(
    filter,
    { $set: { status: 'failed', ...(lastError ? { lastError } : {}) } },
    { returnDocument: 'after' }
  ).lean();
  if (!refund) return;
  logger.error({ refundId: String(refund._id) }, 'a refund could not be paid');
  await notify(
    env.adminEmail,
    `A refund of ${rupees(refund.amountMinor)} could not be paid`,
    `Razorpay could not return payment ${refund.razorpayPaymentId}. Please refund it in the Razorpay dashboard. ${refund.lastError}`
  );
}

/** Razorpay's refund.failed webhook. */
export const refundBounced = (entity) =>
  markFailed(
    {
      status: { $in: ['approved', 'refunded'] },
      $or: [
        { razorpayRefundId: entity.id },
        ...(mongoose.isValidObjectId(entity.notes?.refundId) ? [{ _id: entity.notes.refundId }] : []),
      ],
    },
    'The bank returned the refund.'
  );

async function returnMoney(refund, order) {
  if (order.mode !== 'live') return ''; // a demo order moved no money
  if (!isRazorpayLive()) throw new Error('Razorpay keys are not set');
  try {
    const answer = await razorpayRequest('POST', `/payments/${refund.razorpayPaymentId}/refund`, {
      // The same key always means the same refund, so a retry can't pay twice.
      headers: { 'X-Refund-Idempotency': `refund-${refund._id}` },
      body: { amount: refund.amountMinor, speed: 'normal', notes: { refundId: String(refund._id) } },
    });
    if (answer.status === 'failed') throw new Error('Razorpay marked the refund as failed');
    return answer.id || '';
  } catch (err) {
    // Someone already returned it in the Razorpay dashboard.
    if (/fully refunded already|already been fully refunded/i.test(err.message)) return '';
    throw err;
  }
}

/** The refund.send job. Every step may run again after a crash. */
export async function sendRefund({ refundId }) {
  const refund = await Refund.findOne({ _id: refundId, status: 'approved' }).lean();
  if (!refund) return;
  const order = await PaymentOrder.findById(refund.paymentOrderId).lean();
  if (refund.purchaseId) {
    // First, so the creator can't withdraw it while Razorpay is slow.
    const sale = await CreatorLedger.findOneAndUpdate(
      { idempotencyKey: saleKey(order._id), status: 'pending' },
      { $set: { status: 'reversed' } }
    ).lean();
    if (!sale && (await CreatorLedger.exists({ idempotencyKey: saleKey(order._id), status: { $ne: 'reversed' } }))) {
      logger.error({ refundId }, 'refunded a sale that the creator had already withdrawn');
    }
  }
  let razorpayRefundId;
  try {
    razorpayRefundId = await returnMoney(refund, order);
  } catch (err) {
    await Refund.updateOne({ _id: refund._id }, { $set: { lastError: err.message.slice(0, 500) } });
    throw err;
  }
  if (refund.purchaseId) {
    const revoked = await PromptPurchase.updateOne(
      { _id: refund.purchaseId, status: 'completed' },
      { $set: { status: 'refunded' } }
    );
    if (revoked.modifiedCount) {
      await PromptPack.updateOne({ _id: refund.promptPackId, salesCount: { $gt: 0 } }, { $inc: { salesCount: -1 } });
      await invalidate('prompts');
    }
  }
  if (!refund.key.startsWith('payment:')) {
    await PaymentOrder.updateOne({ _id: order._id }, { $set: { status: 'refunded' } });
  }
  const done = await Refund.updateOne(
    { _id: refund._id, status: 'approved' },
    { $set: { status: 'refunded', razorpayRefundId, lastError: '' } }
  );
  if (done.modifiedCount) {
    await notify(
      await emailOf(refund.buyerUserId),
      `Your refund of ${rupees(refund.amountMinor)} is on its way`,
      `We returned ${rupees(refund.amountMinor)} to the way you paid. Banks usually take 5 to 7 working days to show it.`
    );
  }
}

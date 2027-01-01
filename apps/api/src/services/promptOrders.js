import { CreatorLedger } from '../models/CreatorLedger.js';
import { PaymentOrder } from '../models/PaymentOrder.js';
import { PromptPack } from '../models/PromptPack.js';
import { PromptPurchase } from '../models/PromptPurchase.js';
import { Refund } from '../models/Refund.js';
import { isRazorpayLive, razorpayRequest } from '../lib/razorpay.js';
import { refundPayment, saleKey } from './refunds.js';

const HOLD_MS = 7 * 86400000;

/**
 * Gives the buyer the prompt of a paid order and credits the creator. If the buyer already
 * has it, or it can't be delivered, the payment goes back instead. Safe to call again.
 */
export async function deliverPrompt(order) {
  if (await Refund.exists({ key: `order:${order._id}` })) return { refunded: 'charged_twice' };
  const pack = await PromptPack.findById(order.meta?.promptPackId).lean();
  if (!pack) {
    await refundPayment(order, 'not_delivered');
    return { refunded: 'not_delivered' };
  }
  let purchase = await PromptPurchase.findOne({ paymentOrderId: order._id }).lean();
  if (!purchase) {
    const versions = await PromptPack.distinct('_id', { episodeId: pack.episodeId });
    const owned = await PromptPurchase.exists({
      buyerUserId: order.userId,
      promptPackId: { $in: versions },
      status: 'completed',
    });
    if (!owned) {
      const mine = { buyerUserId: order.userId, promptPackId: pack._id };
      const { upsertedCount } = await PromptPurchase.updateOne(
        mine,
        {
          $setOnInsert: {
            ...mine,
            creatorId: pack.creatorId,
            paymentMethod: 'razorpay',
            paymentOrderId: order._id,
            priceMinor: order.amountMinor,
            status: 'completed',
            firstAccessedAt: new Date(),
          },
        },
        { upsert: true }
      ).catch((err) => {
        if (err?.code !== 11000) throw err;
        return { upsertedCount: 0 }; // another payment got there first
      });
      if (upsertedCount) await PromptPack.updateOne({ _id: pack._id }, { $inc: { salesCount: 1 } });
    }
    purchase = await PromptPurchase.findOne({ paymentOrderId: order._id }).lean();
    if (!purchase) {
      await refundPayment(order, 'charged_twice');
      return { refunded: 'charged_twice' };
    }
  }
  if (purchase.status === 'refunded') return {};

  // 80% Creator / 20% StoryLoom split
  if (String(pack.creatorId) !== String(order.userId)) {
    await CreatorLedger.updateOne(
      { idempotencyKey: saleKey(order._id) },
      {
        $setOnInsert: {
          entryGroupId: `grp_prompt_${order._id}`,
          creatorId: pack.creatorId,
          seriesId: pack.seriesId,
          sourceChannel: 'prompt_sale',
          direction: 'credit',
          amountMinor: Math.round(order.amountMinor * 0.8),
          status: 'pending',
          availableAt: new Date(Date.now() + HOLD_MS),
          idempotencyKey: saleKey(order._id),
          note: `Prompt pack sale (${pack.title})`,
        },
      },
      { upsert: true }
    ).catch((err) => {
      if (err?.code !== 11000) throw err;
    });
  }
  return { promptPackId: pack._id, unlocked: true };
}

/**
 * "I was charged twice": asks Razorpay about every unfinished order this buyer made for the
 * same video, and settles any that were paid. Returns how many payments go back.
 */
export async function findDoubleCharges(user, purchaseId, fulfillOrder) {
  const purchase = await PromptPurchase.findOne({ _id: purchaseId, buyerUserId: user._id }).lean();
  const pack = purchase && (await PromptPack.findById(purchase.promptPackId).lean());
  if (!pack) throw Object.assign(new Error('Purchase not found'), { status: 404 });
  const versions = (await PromptPack.distinct('_id', { episodeId: pack.episodeId })).map(String);
  const orders = await PaymentOrder.find({
    userId: user._id,
    purpose: 'prompt_pack',
    'meta.promptPackId': { $in: versions },
    _id: { $ne: purchase.paymentOrderId },
  })
    .sort({ createdAt: -1 })
    .limit(10);
  let found = 0;
  for (const order of orders) {
    if (['paid', 'refunded'].includes(order.status)) {
      // Already noticed, and on its way back.
      if (await Refund.exists({ paymentOrderId: order._id, reason: 'charged_twice' })) found += 1;
    } else if (order.mode === 'live' && isRazorpayLive()) {
      const { items = [] } = await razorpayRequest('GET', `/orders/${order.razorpayOrderId}/payments`);
      const paid = items.find((p) => p.status === 'captured');
      if (!paid) continue;
      await fulfillOrder(order, paid.id);
      found += 1;
    }
  }
  return found;
}

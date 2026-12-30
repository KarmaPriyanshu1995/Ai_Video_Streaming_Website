import crypto from 'node:crypto';
import express from 'express';
import { env } from '../config/env.js';
import { PaymentOrder } from '../models/PaymentOrder.js';
import { AdvertiserAccount } from '../models/AdvertiserAccount.js';
import { PromptPack } from '../models/PromptPack.js';
import { PromptPurchase } from '../models/PromptPurchase.js';
import { CreatorLedger } from '../models/CreatorLedger.js';
import { PRIVATE_USER_FIELDS, User } from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { CircuitBreaker } from '../lib/breaker.js';
import { idempotent } from '../middleware/idempotency.js';
import { fail } from '../lib/fail.js';

const router = express.Router();
const razorpay = new CircuitBreaker('Payment service', { isFailure: (err) => !(err.status < 500) });

const sameText = (a, b) => {
  const [x, y] = [Buffer.from(String(a)), Buffer.from(String(b))];
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

function isRazorpayLive() {
  return Boolean(env.razorpayKeyId && env.razorpayKeySecret);
}

// Demo orders and Razorpay test keys move no money, so production must refuse both.
function paymentsAvailable() {
  if (!env.isProd) return true;
  return isRazorpayLive() && !env.razorpayKeyId.startsWith('rzp_test_');
}

const PASS_PRICES_MINOR = { weekend_pass: 2900, monthly_vip: 14900 };

const PAYMENTS_OFF = { error: 'Payments are not available yet. Please try again later.' };

// Public config so Web knows whether live Razorpay Checkout or Demo Checkout is active
router.get('/config', (_req, res) => {
  return res.json({
    gateway: 'razorpay',
    liveConfigured: isRazorpayLive() && paymentsAvailable(),
    keyId: env.razorpayKeyId || '',
    currency: 'INR',
    mode: !paymentsAvailable() ? 'unavailable' : isRazorpayLive() ? 'live' : 'demo',
  });
});

// Create a Razorpay order (or Demo order if keys are not configured yet)
router.post('/razorpay/create-order', requireAuth, idempotent, async (req, res) => {
  try {
    if (!paymentsAvailable()) return res.status(503).json(PAYMENTS_OFF);

    const {
      purpose = 'ad_wallet',
      amountMinor = 9900,
      businessName = '',
      city = '',
      promptPackId = '',
    } = req.body || {};

    const allowedPurposes = [
      'ad_wallet',
      'coin_pack',
      'weekend_pass',
      'monthly_vip',
      'prompt_pack',
    ];
    if (!allowedPurposes.includes(purpose)) {
      return res.status(400).json({ error: 'Invalid payment purpose' });
    }

    let finalAmt = PASS_PRICES_MINOR[purpose] ?? Math.round(Number(amountMinor));
    if (purpose === 'prompt_pack') {
      if (!promptPackId) {
        return res.status(400).json({ error: 'promptPackId is required' });
      }
      const pack = await PromptPack.findById(promptPackId).lean();
      if (!pack || pack.status !== 'active' || pack.priceMinor < 2900) {
        return res.status(404).json({ error: 'Paid prompt pack not found' });
      }
      if (String(pack.creatorId) === String(req.user._id)) {
        return res.status(400).json({ error: 'This is your own prompt pack' });
      }
      const versions = await PromptPack.distinct('_id', { episodeId: pack.episodeId });
      const owned = await PromptPurchase.exists({
        buyerUserId: req.user._id,
        promptPackId: { $in: versions },
        status: 'completed',
      });
      if (owned) return res.status(409).json({ error: 'You already own the prompt for this video' });
      finalAmt = pack.priceMinor;
    }

    const amt = finalAmt;
    if (!Number.isFinite(amt) || amt < 1000) {
      return res.status(400).json({ error: 'Minimum payment amount is ₹10' });
    }
    if (purpose === 'ad_wallet' && amt < 9900) {
      return res.status(400).json({ error: 'Minimum Ad Wallet top-up is ₹99' });
    }

    const coinsToGrant =
      purpose === 'coin_pack'
        ? Math.round((amt / 100) * 2) // ₹10 = 20 coins, ₹50 = 100 coins
        : 0;

    let razorpayOrderId = `order_demo_${crypto.randomUUID().slice(0, 12)}`;
    let mode = 'demo';

    if (isRazorpayLive()) {
      const auth = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString('base64');
      const rzpBody = await razorpay.run(async () => {
        const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Basic ${auth}`,
          },
          body: JSON.stringify({
            amount: amt,
            currency: 'INR',
            receipt: `sl_${Date.now()}`,
            notes: {
              userId: String(req.user._id),
              purpose,
            },
          }),
          signal: AbortSignal.timeout(10000),
        }).catch((err) => {
          req.log.error({ err }, 'Razorpay did not answer');
          throw Object.assign(new Error('The payment service did not answer. Please try again.'), {
            status: 504,
          });
        });
        const body = await rzpRes.json().catch(() => ({}));
        if (!rzpRes.ok || !body.id) {
          const message = body?.error?.description || 'Failed to create Razorpay order';
          // Our own bad request is not an outage, so it must not trip the breaker.
          const status = rzpRes.status >= 400 && rzpRes.status < 500 ? 400 : 502;
          throw Object.assign(new Error(message), { status });
        }
        return body;
      });
      razorpayOrderId = rzpBody.id;
      mode = 'live';
    }

    const order = await PaymentOrder.create({
      userId: req.user._id,
      purpose,
      amountMinor: amt,
      currency: 'INR',
      coinsToGrant,
      razorpayOrderId,
      mode,
      status: 'created',
      meta: {
        businessName: String(businessName || ''),
        city: String(city || ''),
        promptPackId: String(promptPackId || ''),
      },
    });

    return res.status(201).json({
      order: {
        id: order._id,
        razorpayOrderId: order.razorpayOrderId,
        amountMinor: order.amountMinor,
        currency: order.currency,
        purpose: order.purpose,
        mode,
        keyId: env.razorpayKeyId || '',
      },
    });
  } catch (err) {
    return fail(res, err, 'Could not initialize payment order');
  }
});

async function fulfillOrder(order, paymentId) {
  // The browser and the webhook can both report the same payment at once.
  // Only the call that flips the status may credit the user.
  const claimed = await PaymentOrder.findOneAndUpdate(
    { _id: order._id, status: { $in: ['created', 'failed'] } },
    { $set: { status: 'paid', razorpayPaymentId: paymentId || `pay_demo_${Date.now()}` } },
    { returnDocument: 'after' }
  );
  if (!claimed) return { alreadyPaid: true };
  order.status = claimed.status;
  order.razorpayPaymentId = claimed.razorpayPaymentId;

  if (order.purpose === 'ad_wallet') {
    const user = await User.findById(order.userId).select('name creatorChannelName').lean();
    const setOnInsert = { ownerUserId: order.userId };
    const setFields = {};
    if (order.meta?.businessName) {
      setFields.businessName = order.meta.businessName;
    } else {
      setOnInsert.businessName =
        user?.creatorChannelName || `${user?.name || 'Local'}'s Business`;
    }
    if (order.meta?.city) setFields.city = order.meta.city;

    const account = await AdvertiserAccount.findOneAndUpdate(
      { ownerUserId: order.userId },
      {
        $inc: { walletBalanceMinor: order.amountMinor, totalDepositedMinor: order.amountMinor },
        $setOnInsert: setOnInsert,
        ...(Object.keys(setFields).length > 0 ? { $set: setFields } : {}),
      },
      { upsert: true, returnDocument: 'after' }
    ).lean();
    await User.updateOne({ _id: order.userId }, { $set: { isAdvertiserEnrolled: true } });
    return { account };
  }

  if (order.purpose === 'coin_pack') {
    const user = await User.findByIdAndUpdate(
      order.userId,
      { $inc: { coinBalance: order.coinsToGrant || 20 } },
      { returnDocument: 'after' }
    )
      .select(PRIVATE_USER_FIELDS)
      .lean();
    return { user };
  }

  if (order.purpose === 'weekend_pass' || order.purpose === 'monthly_vip') {
    const days = order.purpose === 'weekend_pass' ? 1 : 30;
    const expiresAt = new Date(Date.now() + days * 86400000);
    const user = await User.findByIdAndUpdate(
      order.userId,
      { $set: { activePassType: order.purpose, activePassExpiresAt: expiresAt } },
      { returnDocument: 'after' }
    )
      .select(PRIVATE_USER_FIELDS)
      .lean();
    return { user };
  }

  if (order.purpose === 'prompt_pack' && order.meta?.promptPackId) {
    const pack = await PromptPack.findById(order.meta.promptPackId).lean();
    if (pack) {
      await PromptPurchase.updateOne(
        { buyerUserId: order.userId, promptPackId: pack._id },
        {
          $setOnInsert: {
            buyerUserId: order.userId,
            promptPackId: pack._id,
            creatorId: pack.creatorId,
            paymentMethod: 'razorpay',
            paymentOrderId: order._id,
            priceMinor: order.amountMinor,
            status: 'completed',
            firstAccessedAt: new Date(),
          },
        },
        { upsert: true }
      );
      await PromptPack.updateOne({ _id: pack._id }, { $inc: { salesCount: 1 } });

      // 80% Creator / 20% StoryLoom split
      if (String(pack.creatorId) !== String(order.userId)) {
        const creatorShare = Math.round(order.amountMinor * 0.8);
        await CreatorLedger.updateOne(
          { idempotencyKey: `prompt_rzp:${order._id}` },
          {
            $setOnInsert: {
              entryGroupId: `grp_prompt_${order._id}`,
              creatorId: pack.creatorId,
              seriesId: pack.seriesId,
              sourceChannel: 'prompt_sale',
              direction: 'credit',
              amountMinor: creatorShare,
              status: 'pending',
              availableAt: new Date(Date.now() + 7 * 86400000),
              idempotencyKey: `prompt_rzp:${order._id}`,
              note: `Prompt pack sale (${pack.title})`,
            },
          },
          { upsert: true }
        );
      }
      return { promptPackId: pack._id, unlocked: true };
    }
  }

  return {};
}

// Verify Razorpay payment signature (or Demo payment) and credit wallet / coins / pass
router.post('/razorpay/verify', requireAuth, async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id = '',
      razorpay_signature = '',
    } = req.body || {};

    if (!razorpay_order_id) {
      return res.status(400).json({ error: 'razorpay_order_id is required' });
    }

    const order = await PaymentOrder.findOne({
      razorpayOrderId: razorpay_order_id,
      userId: req.user._id,
    });
    if (!order) {
      return res.status(404).json({ error: 'Payment order not found' });
    }

    if (env.isProd && (order.mode !== 'live' || !paymentsAvailable())) {
      return res.status(503).json(PAYMENTS_OFF);
    }

    if (order.mode === 'live') {
      const expected = crypto
        .createHmac('sha256', env.razorpayKeySecret)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');
      if (!razorpay_signature || !sameText(expected, razorpay_signature)) {
        await PaymentOrder.updateOne(
          { _id: order._id, status: 'created' },
          { $set: { status: 'failed' } }
        );
        return res.status(400).json({ error: 'Invalid Razorpay payment signature' });
      }
    }

    const fulfillment = await fulfillOrder(order, razorpay_payment_id);
    return res.json({ ok: true, order, ...fulfillment });
  } catch (err) {
    return fail(res, err, 'Payment verification failed');
  }
});

// Razorpay server-to-server webhook
router.post('/razorpay/webhook', async (req, res) => {
  try {
    // Without the secret anyone could post a fake "payment captured" event.
    if (!env.razorpayWebhookSecret && env.isProd) {
      return res.status(503).json({ error: 'Webhook is not configured' });
    }
    if (env.razorpayWebhookSecret) {
      const sig = req.headers['x-razorpay-signature'];
      const expected = crypto
        .createHmac('sha256', env.razorpayWebhookSecret)
        .update(req.rawBody || '')
        .digest('hex');
      if (!sameText(sig || '', expected)) {
        return res.status(401).json({ error: 'Invalid webhook signature' });
      }
    }

    const event = req.body?.event;
    const entity = req.body?.payload?.payment?.entity;
    if (event === 'payment.captured' && entity?.order_id) {
      const order = await PaymentOrder.findOne({ razorpayOrderId: entity.order_id });
      if (order) {
        await fulfillOrder(order, entity.id);
      }
    }
    return res.json({ ok: true });
  } catch (err) {
    return fail(res, err, 'Webhook processing failed');
  }
});

export default router;

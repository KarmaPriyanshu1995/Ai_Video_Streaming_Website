import express from 'express';
import mongoose from 'mongoose';
import { CreatorLedger } from '../models/CreatorLedger.js';
import { PayoutRequest } from '../models/PayoutRequest.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { idempotent } from '../middleware/idempotency.js';
import { fail } from '../lib/fail.js';

const router = express.Router();

export const MIN_PAYOUT_MINOR = 50000; // ₹500
const UPI_ID = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z][a-zA-Z0-9]{1,63}$/;

// Only prompt sales paid through Razorpay can be withdrawn. Ad credits are estimates and
// promo coins are given away free, so no money has come in to pay either of them out.
const withdrawable = (creatorId) => ({
  creatorId,
  sourceChannel: 'prompt_sale',
  direction: 'credit',
  idempotencyKey: { $regex: '^prompt_rzp:' },
  status: { $ne: 'reversed' },
});

const sum = (entries) => entries.reduce((total, e) => total + e.amountMinor, 0);

function publicPayout(p) {
  return {
    _id: p._id,
    amountMinor: p.amountMinor,
    status: p.status,
    upiId: p.upiId,
    transactionRef: p.transactionRef,
    adminNote: p.adminNote,
    createdAt: p.createdAt,
    processedAt: p.processedAt,
  };
}

router.get('/', requireAuth, requireRole('creator', 'admin'), async (req, res) => {
  try {
    const [entries, payouts] = await Promise.all([
      CreatorLedger.find(withdrawable(req.user._id)).sort({ createdAt: -1 }).lean(),
      PayoutRequest.find({ creatorId: req.user._id, amountMinor: { $gt: 0 } })
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
    ]);
    const now = Date.now();
    const pending = entries.filter((e) => e.status === 'pending');
    return res.json({
      salesCount: entries.length,
      totalMinor: sum(entries),
      onHoldMinor: sum(pending.filter((e) => new Date(e.availableAt).getTime() > now)),
      availableMinor: sum(pending.filter((e) => new Date(e.availableAt).getTime() <= now)),
      requestedMinor: sum(entries.filter((e) => e.status === 'escrow')),
      paidMinor: sum(entries.filter((e) => e.status === 'paid')),
      minPayoutMinor: MIN_PAYOUT_MINOR,
      recentSales: entries.slice(0, 10).map((e) => ({
        _id: e._id,
        note: e.note,
        amountMinor: e.amountMinor,
        availableAt: e.availableAt,
        createdAt: e.createdAt,
      })),
      payouts: payouts.map(publicPayout),
    });
  } catch (err) {
    return fail(res, err, 'Failed to load earnings');
  }
});

router.post('/payouts', requireAuth, requireRole('creator', 'admin'), idempotent, async (req, res) => {
  const upiId = String(req.body?.upiId || '').trim();
  if (!UPI_ID.test(upiId)) {
    return res.status(400).json({ error: 'Enter a valid UPI ID, such as name@bank.' });
  }

  const payoutId = new mongoose.Types.ObjectId();
  const release = () =>
    CreatorLedger.updateMany(
      { payoutId, status: 'escrow' },
      { $set: { status: 'pending', payoutId: null } }
    );
  try {
    // Claiming the entries first means two requests at once can never share a sale.
    await CreatorLedger.updateMany(
      { ...withdrawable(req.user._id), status: 'pending', availableAt: { $lte: new Date() } },
      { $set: { status: 'escrow', payoutId } }
    );
    const amountMinor = sum(await CreatorLedger.find({ payoutId }).lean());
    if (amountMinor < MIN_PAYOUT_MINOR) {
      await release();
      return res.status(400).json({
        error: `You need at least ₹${MIN_PAYOUT_MINOR / 100} available to request a payout.`,
      });
    }
    const payout = await PayoutRequest.create({
      _id: payoutId,
      creatorId: req.user._id,
      amountMinor,
      upiId,
      paymentMethod: 'UPI',
    });
    return res.status(201).json({ payout: publicPayout(payout) });
  } catch (err) {
    await release().catch((e) => req.log.error({ err: e }, 'could not release a payout'));
    return fail(res, err, 'Could not request the payout');
  }
});

export default router;

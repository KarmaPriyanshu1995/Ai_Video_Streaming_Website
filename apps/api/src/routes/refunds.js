import express from 'express';
import { z } from 'zod';
import { Refund } from '../models/Refund.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { fail } from '../lib/fail.js';
import { findDoubleCharges } from '../services/promptOrders.js';
import { answerClaim, openClaim } from '../services/refunds.js';
import { fulfillOrder } from './payments.js';

const router = express.Router();

const id = z.string().regex(/^[0-9a-f]{24}$/i, 'Invalid ID');
const claimSchema = z.object({
  purchaseId: id,
  reason: z.enum(['missing', 'wrong_video', 'charged_twice']),
  details: z.string().trim().max(500).optional().default(''),
});
const answerSchema = z.object({
  agree: z.boolean(),
  note: z.string().trim().max(500).optional().default(''),
});

const forBuyer = (r) => ({
  _id: r._id,
  purchaseId: r.purchaseId,
  title: r.promptPackId?.title,
  reason: r.reason,
  status: r.status,
  amountMinor: r.amountMinor,
  creatorNote: r.creatorNote,
  respondBy: r.respondBy,
  closesAt: r.closesAt,
  createdAt: r.createdAt,
});

const badInput = (res, error) => res.status(400).json({ error: error.issues[0]?.message || 'Invalid input' });

router.post('/', requireAuth, async (req, res) => {
  const parsed = claimSchema.safeParse(req.body);
  if (!parsed.success) return badInput(res, parsed.error);
  try {
    if (parsed.data.reason === 'charged_twice') {
      const found = await findDoubleCharges(req.user, parsed.data.purchaseId, fulfillOrder);
      if (!found) {
        return res.status(409).json({
          error: 'We found only one payment for this prompt. A payment that did not go through is returned by your bank by itself.',
        });
      }
      return res.json({ doubleCharges: found });
    }
    return res.status(201).json({ refund: forBuyer(await openClaim(req.user, parsed.data)) });
  } catch (err) {
    return fail(res, err, 'Could not ask for the refund');
  }
});

// Buyer: every refund of theirs, also the ones the system started by itself
router.get('/mine', requireAuth, async (req, res) => {
  try {
    const refunds = await Refund.find({ buyerUserId: req.user._id })
      .populate('promptPackId', 'title')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return res.json({ refunds: refunds.map(forBuyer) });
  } catch (err) {
    return fail(res, err, 'Failed to load your refunds');
  }
});

// Creator: claims about their prompts. The buyer's name is not shared.
router.get('/claims', requireAuth, requireRole('creator', 'admin'), async (req, res) => {
  try {
    const claims = await Refund.find({ creatorId: req.user._id, reason: 'wrong_video' })
      .populate('promptPackId', 'title')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    return res.json({ claims: claims.map((c) => ({ ...forBuyer(c), purchaseId: undefined, details: c.details })) });
  } catch (err) {
    return fail(res, err, 'Failed to load refund claims');
  }
});

router.post('/:id/answer', requireAuth, requireRole('creator', 'admin'), async (req, res) => {
  const parsed = answerSchema.safeParse(req.body);
  if (!parsed.success) return badInput(res, parsed.error);
  try {
    const claim = await answerClaim(req.user, req.params.id, parsed.data);
    return res.json({ claim: { ...forBuyer(claim), purchaseId: undefined } });
  } catch (err) {
    return fail(res, err, 'Could not save your answer');
  }
});

export default router;

import express from 'express';
import { PromptPack } from '../models/PromptPack.js';
import { PromptPurchase } from '../models/PromptPurchase.js';
import { Series } from '../models/Series.js';
import { User } from '../models/User.js';
import { CreatorLedger } from '../models/CreatorLedger.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import { logger } from '../config/logger.js';
import {
  computeCompleteness,
  validatePrice,
  promoCoinsCost,
  buildPackFields,
  projectPackForViewer,
} from '../services/promptPackService.js';

const router = express.Router();

// Creator: attach or update a Paid/Free Prompt Pack on their Series
router.post('/', requireAuth, requireRole('creator', 'admin'), async (req, res) => {
  try {
    const {
      seriesId,
      episodeId = null,
      title,
      aiTools = [],
      previewText,
      fullPromptText,
      negativePrompt = '',
      characterSeed = '',
      cameraSettings = '',
      audioCue = '',
      priceMinor = 4900,
    } = req.body || {};

    if (!seriesId || !title || !previewText || !fullPromptText) {
      return res.status(400).json({
        error: 'seriesId, title, previewText, and fullPromptText are required.',
      });
    }

    const series = await Series.findById(seriesId).lean();
    if (!series) {
      return res.status(404).json({ error: 'Series not found' });
    }
    if (req.user.role !== 'admin' && String(series.creatorId) !== String(req.user._id)) {
      return res.status(403).json({ error: 'You can only attach prompt packs to your own series' });
    }

    const priceError = validatePrice(priceMinor);
    if (priceError) {
      return res.status(400).json({ error: priceError });
    }

    const completeness = computeCompleteness({
      fullPromptText,
      negativePrompt,
      characterSeed,
      cameraSettings,
      audioCue,
    });
    if (completeness < 60) {
      return res.status(400).json({
        error:
          'Please include a detailed Scene Prompt (40+ chars) and at least Camera/Seed or Negative Prompt details.',
      });
    }

    const pack = await PromptPack.findOneAndUpdate(
      { seriesId: series._id, creatorId: series.creatorId, status: 'active' },
      {
        $set: buildPackFields({
          episodeId,
          title,
          aiTools,
          previewText,
          fullPromptText,
          negativePrompt,
          characterSeed,
          cameraSettings,
          audioCue,
          priceMinor,
        }),
      },
      { upsert: true, new: true }
    ).lean();

    return res.status(201).json({ pack, completeness });
  } catch (err) {
    logger.error({ err }, '[prompts] create failed');
    return res.status(500).json({ error: 'Failed to save prompt pack' });
  }
});

// Public / Authenticated: get Prompt Pack for a series (strictly redact full prompt unless entitled!)
router.get('/series/:seriesId', optionalAuth, async (req, res) => {
  try {
    const packs = await PromptPack.find({
      seriesId: req.params.seriesId,
      status: 'active',
    })
      .sort({ createdAt: -1 })
      .lean();

    if (packs.length === 0) {
      return res.json({ packs: [] });
    }

    let purchasedSet = new Set();
    if (req.user) {
      const purchases = await PromptPurchase.find({
        buyerUserId: req.user._id,
        promptPackId: { $in: packs.map((p) => p._id) },
        status: 'completed',
      })
        .select('promptPackId')
        .lean();
      purchasedSet = new Set(purchases.map((p) => String(p.promptPackId)));
    }

    const result = packs.map((p) =>
      projectPackForViewer(p, {
        isOwner: req.user && String(p.creatorId) === String(req.user._id),
        purchasedSet,
      })
    );

    return res.json({ packs: result });
  } catch {
    return res.status(500).json({ error: 'Failed to load prompt packs' });
  }
});

// Authenticated buyer: list all purchased Prompt Packs (for Account / Profile)
router.get('/my-purchases', requireAuth, async (req, res) => {
  try {
    const purchases = await PromptPurchase.find({
      buyerUserId: req.user._id,
      status: 'completed',
    })
      .populate({
        path: 'promptPackId',
        populate: { path: 'seriesId', select: 'title slug' },
      })
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ purchases });
  } catch {
    return res.status(500).json({ error: 'Failed to load purchased prompts' });
  }
});

// Mobile / Free unlock: unlock Prompt Pack with Promo Coins (or Free if priceMinor === 0)
router.post('/:id/unlock-coins', requireAuth, async (req, res) => {
  try {
    const pack = await PromptPack.findById(req.params.id).lean();
    if (!pack || pack.status !== 'active') {
      return res.status(404).json({ error: 'Prompt pack not found' });
    }

    const existing = await PromptPurchase.findOne({
      buyerUserId: req.user._id,
      promptPackId: pack._id,
      status: 'completed',
    }).lean();
    if (existing) {
      return res.json({ unlocked: true, alreadyUnlocked: true, pack });
    }

    const coinsCost = promoCoinsCost(pack.priceMinor);
    if (coinsCost > 0) {
      const debited = await User.findOneAndUpdate(
        { _id: req.user._id, coinBalance: { $gte: coinsCost } },
        { $inc: { coinBalance: -coinsCost } },
        { new: true }
      );
      if (!debited) {
        return res.status(402).json({
          error: `You need ${coinsCost} Promo Coins to unlock this pack. Earn coins from Scratch Cards in Reels & Rewards!`,
        });
      }
    }

    const purchase = await PromptPurchase.create({
      buyerUserId: req.user._id,
      promptPackId: pack._id,
      creatorId: pack.creatorId,
      paymentMethod: coinsCost === 0 ? 'free' : 'promo_coins',
      priceMinor: 0,
      coinsSpent: coinsCost,
      status: 'completed',
      firstAccessedAt: new Date(),
    });

    await PromptPack.updateOne({ _id: pack._id }, { $inc: { salesCount: 1 } });

    // Credit CreatorLedger if Promo Coins were used (80% of coin value = coinsCost * 40 paise)
    if (coinsCost > 0 && String(pack.creatorId) !== String(req.user._id)) {
      const creatorShare = coinsCost * 40;
      await CreatorLedger.updateOne(
        { idempotencyKey: `prompt_coin:${purchase._id}` },
        {
          $setOnInsert: {
            entryGroupId: `grp_prompt_${purchase._id}`,
            creatorId: pack.creatorId,
            seriesId: pack.seriesId,
            sourceChannel: 'prompt_sale',
            direction: 'credit',
            amountMinor: creatorShare,
            status: 'pending',
            availableAt: new Date(Date.now() + 7 * 86400000),
            idempotencyKey: `prompt_coin:${purchase._id}`,
            note: `Prompt pack unlock (${pack.title})`,
          },
        },
        { upsert: true }
      );
    }

    return res.status(201).json({ unlocked: true, purchase, pack });
  } catch (err) {
    logger.error({ err }, '[prompts] unlock-coins failed');
    return res.status(500).json({ error: 'Could not unlock prompt pack' });
  }
});

export default router;

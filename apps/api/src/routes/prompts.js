import express from 'express';
import { PromptPack } from '../models/PromptPack.js';
import { PromptPurchase } from '../models/PromptPurchase.js';
import { Series } from '../models/Series.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

function computeCompleteness({ fullPromptText, negativePrompt, characterSeed, cameraSettings, audioCue }) {
  let score = 0;
  if ((fullPromptText || '').trim().length >= 40) score += 45;
  if ((negativePrompt || '').trim().length >= 15) score += 15;
  if ((characterSeed || '').trim().length >= 3) score += 15;
  if ((cameraSettings || '').trim().length >= 5) score += 15;
  if ((audioCue || '').trim().length >= 3) score += 10;
  return score;
}

// Creator: publish a new Paid/Free Prompt Pack, on its own or attached to one of their Series.
// Always adds a pack, so what earlier buyers paid for never changes.
router.post('/', requireAuth, requireRole('creator', 'admin'), async (req, res) => {
  try {
    const {
      seriesId = null,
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

    if (req.user.role === 'creator' && req.user.creatorStatus !== 'approved') {
      return res.status(403).json({ error: 'Your creator account must be approved before you can sell prompts.' });
    }
    if (!title || !previewText || !fullPromptText) {
      return res.status(400).json({
        error: 'title, previewText, and fullPromptText are required.',
      });
    }

    const series = seriesId ? await Series.findById(seriesId).lean() : null;
    if (seriesId && !series) {
      return res.status(404).json({ error: 'Series not found' });
    }
    if (series && req.user.role !== 'admin' && String(series.creatorId) !== String(req.user._id)) {
      return res.status(403).json({ error: 'You can only attach prompt packs to your own series' });
    }

    const price = Math.round(Number(priceMinor));
    if (!Number.isInteger(price) || (price !== 0 && (price < 2900 || price > 99900))) {
      return res.status(400).json({
        error: 'Prompt pack price must be Free (₹0) or between ₹29 and ₹999.',
      });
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

    const pack = await PromptPack.create({
      seriesId: series?._id || null,
      creatorId: series?.creatorId || req.user._id,
      episodeId: series ? episodeId || null : null,
      title: String(title).trim().slice(0, 120),
      aiTools: Array.isArray(aiTools)
        ? aiTools.map((t) => String(t).trim()).filter(Boolean)
        : [],
      previewText: String(previewText).trim().slice(0, 300),
      fullPromptText: String(fullPromptText).trim(),
      negativePrompt: String(negativePrompt || '').trim(),
      characterSeed: String(characterSeed || '').trim(),
      cameraSettings: String(cameraSettings || '').trim(),
      audioCue: String(audioCue || '').trim(),
      priceMinor: price,
    });

    return res.status(201).json({ pack, completeness });
  } catch (err) {
    console.error('[prompts create]', err);
    return res.status(500).json({ error: 'Failed to save prompt pack' });
  }
});

// Public: the prompt store. Never includes the paid prompt itself.
router.get('/', async (_req, res) => {
  try {
    const packs = await PromptPack.find({ status: 'active' })
      .select('title aiTools previewText priceMinor salesCount seriesId creatorId')
      .populate({
        path: 'seriesId',
        select: 'title slug coverUrl genre status',
      })
      .populate('creatorId', 'name creatorChannelName')
      .sort({ salesCount: -1, createdAt: -1 })
      .limit(100)
      .lean();
    return res.json({ packs: packs.filter((p) => !p.seriesId || p.seriesId.status === 'approved') });
  } catch {
    return res.status(500).json({ error: 'Failed to load the prompt store' });
  }
});

// Creator (own packs) or admin: take a pack off sale. Buyers keep what they bought.
router.post('/:id/archive', requireAuth, requireRole('creator', 'admin'), async (req, res) => {
  try {
    const filter = { _id: req.params.id };
    if (req.user.role !== 'admin') filter.creatorId = req.user._id;
    const pack = await PromptPack.findOneAndUpdate(filter, { $set: { status: 'archived' } }).lean();
    if (!pack) return res.status(404).json({ error: 'Prompt pack not found' });
    return res.json({ ok: true });
  } catch {
    return res.status(500).json({ error: 'Could not remove the prompt pack' });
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

    const result = packs.map((p) => {
      const isOwner = req.user && String(p.creatorId) === String(req.user._id);
      const isFree = p.priceMinor === 0;
      const unlocked = Boolean(isOwner || isFree || purchasedSet.has(String(p._id)));

      const base = {
        _id: p._id,
        seriesId: p.seriesId,
        creatorId: p.creatorId,
        title: p.title,
        aiTools: p.aiTools,
        previewText: p.previewText,
        priceMinor: p.priceMinor,
        salesCount: p.salesCount,
        unlocked,
      };

      if (unlocked) {
        return {
          ...base,
          fullPromptText: p.fullPromptText,
          negativePrompt: p.negativePrompt,
          characterSeed: p.characterSeed,
          cameraSettings: p.cameraSettings,
          audioCue: p.audioCue,
        };
      }
      return base;
    });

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

// Claim a free pack. The path keeps its old name because the web and mobile apps call it.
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

    // Coins are given away free, so a coin sale would leave the creator with nothing to withdraw.
    if (pack.priceMinor !== 0) {
      return res.status(402).json({ error: 'This prompt pack can only be bought with a payment.' });
    }

    const purchase = await PromptPurchase.create({
      buyerUserId: req.user._id,
      promptPackId: pack._id,
      creatorId: pack.creatorId,
      paymentMethod: 'free',
      priceMinor: 0,
      status: 'completed',
      firstAccessedAt: new Date(),
    });

    await PromptPack.updateOne({ _id: pack._id }, { $inc: { salesCount: 1 } });

    return res.status(201).json({ unlocked: true, purchase, pack });
  } catch (err) {
    console.error('[prompts unlock-coins]', err);
    return res.status(500).json({ error: 'Could not unlock prompt pack' });
  }
});

export default router;

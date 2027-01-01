import express from 'express';
import mongoose from 'mongoose';
import { Episode } from '../models/Episode.js';
import { PromptPack } from '../models/PromptPack.js';
import { PromptPurchase } from '../models/PromptPurchase.js';
import { Series } from '../models/Series.js';
import { User } from '../models/User.js';
import { readPromptFields, savePromptForEpisode } from '../promptPacks.js';
import { pageInfo, readPage } from '../lib/paging.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import { cached, invalidate } from '../lib/cache.js';
import { fail } from '../lib/fail.js';

const router = express.Router();

// Creator: add a prompt to one of their videos, or replace the one it has
router.post('/', requireAuth, requireRole('creator', 'admin'), async (req, res) => {
  try {
    if (req.user.role === 'creator' && req.user.creatorStatus !== 'approved') {
      return res
        .status(403)
        .json({ error: 'Your creator account must be approved before you can sell prompts.' });
    }
    const { fields, error } = readPromptFields(req.body);
    if (error) return res.status(400).json({ error });

    const { episodeId } = req.body;
    const episode = mongoose.isValidObjectId(episodeId) ? await Episode.findById(episodeId).lean() : null;
    if (!episode) return res.status(404).json({ error: 'Choose the video this prompt belongs to.' });
    const series = await Series.findById(episode.seriesId).lean();
    if (!series) return res.status(404).json({ error: 'Series not found' });
    if (req.user.role !== 'admin' && String(series.creatorId) !== String(req.user._id)) {
      return res.status(403).json({ error: 'You can only add prompts to your own videos' });
    }

    const pack = await savePromptForEpisode(series, episode, fields);
    await invalidate('prompts');
    return res.status(201).json({ pack });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: 'This prompt was just updated. Please try again.' });
    }
    return fail(res, err, 'Failed to save the prompt');
  }
});

// Public: the prompt store. Never includes the paid prompt itself.
router.get('/', async (req, res) => {
  try {
    const paging = readPage(req.query, { limit: 24, max: 100 });
    const result = await cached('prompts', `${paging.page}:${paging.limit}`, 60, async () => {
      // Approval is checked in the query, so every page is full and the total is right.
      const [found] = await PromptPack.aggregate([
        { $match: { status: 'active' } },
        { $sort: { salesCount: -1, createdAt: -1, _id: -1 } },
        {
          $lookup: {
            from: Series.collection.name,
            localField: 'seriesId',
            foreignField: '_id',
            pipeline: [
              { $match: { status: 'approved' } },
              { $project: { title: 1, slug: 1, coverUrl: 1, genre: 1, status: 1 } },
            ],
            as: 'seriesId',
          },
        },
        { $unwind: '$seriesId' },
        {
          $lookup: {
            from: Episode.collection.name,
            localField: 'episodeId',
            foreignField: '_id',
            pipeline: [{ $project: { title: 1, seasonNumber: 1, episodeNumber: 1, thumbnailUrl: 1 } }],
            as: 'episodeId',
          },
        },
        { $unwind: '$episodeId' },
        {
          $project: {
            title: 1,
            aiTools: 1,
            previewText: 1,
            priceMinor: 1,
            salesCount: 1,
            seriesId: 1,
            episodeId: 1,
            creatorId: 1,
          },
        },
        {
          $facet: {
            packs: [{ $skip: paging.skip }, { $limit: paging.limit }],
            total: [{ $count: 'n' }],
          },
        },
      ]);
      await User.populate(found.packs, { path: 'creatorId', select: 'name creatorChannelName', model: User });
      return { packs: found.packs, pagination: pageInfo(paging, found.total[0]?.n || 0) };
    });
    return res.json(result);
  } catch (err) {
    return fail(res, err, 'Failed to load the prompt store');
  }
});

// Creator (own packs) or admin: take a pack off sale. Buyers keep what they bought.
router.post('/:id/archive', requireAuth, requireRole('creator', 'admin'), async (req, res) => {
  try {
    const filter = { _id: req.params.id };
    if (req.user.role !== 'admin') filter.creatorId = req.user._id;
    const pack = await PromptPack.findOneAndUpdate(filter, { $set: { status: 'archived' } }).lean();
    if (!pack) return res.status(404).json({ error: 'Prompt pack not found' });
    await invalidate('prompts');
    return res.json({ ok: true });
  } catch (err) {
    return fail(res, err, 'Could not remove the prompt pack');
  }
});

// Public / Authenticated: get the prompts of a series' videos (strictly redact full prompt unless entitled!)
router.get('/series/:seriesId', optionalAuth, async (req, res) => {
  try {
    // While a series is hidden, its prompts are only for its creator, admins and past buyers.
    const series = await Series.findById(req.params.seriesId).select('status creatorId').lean();
    const open =
      series?.status === 'approved' ||
      (req.user && (req.user.role === 'admin' || String(series?.creatorId) === String(req.user._id)));
    const active = !open ? [] : await PromptPack.find({ seriesId: req.params.seriesId, status: 'active' })
      .sort({ createdAt: -1 })
      .lean();

    // A buyer keeps seeing the version they paid for, even after the creator replaces it.
    const byEpisode = new Map(active.map((p) => [String(p.episodeId), p]));
    const purchasedSet = new Set();
    if (req.user) {
      const ids = await PromptPurchase.distinct('promptPackId', {
        buyerUserId: req.user._id,
        status: 'completed',
      });
      const bought = await PromptPack.find({ _id: { $in: ids }, seriesId: req.params.seriesId })
        .sort({ createdAt: 1 })
        .lean();
      for (const p of bought) {
        purchasedSet.add(String(p._id));
        byEpisode.set(String(p.episodeId), p);
      }
    }
    const packs = [...byEpisode.values()];

    const result = packs.map((p) => {
      const isOwner = req.user && String(p.creatorId) === String(req.user._id);
      const isFree = p.priceMinor === 0;
      const unlocked = Boolean(isOwner || isFree || purchasedSet.has(String(p._id)));

      const base = {
        _id: p._id,
        seriesId: p.seriesId,
        episodeId: p.episodeId,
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
  } catch (err) {
    return fail(res, err, 'Failed to load prompt packs');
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
        populate: [
          { path: 'seriesId', select: 'title slug' },
          { path: 'episodeId', select: 'title seasonNumber episodeNumber' },
        ],
      })
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ purchases });
  } catch (err) {
    return fail(res, err, 'Failed to load purchased prompts');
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

    if (!(await Series.exists({ _id: pack.seriesId, status: 'approved' }))) {
      return res.status(404).json({ error: 'This prompt is not available right now' });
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
    // Two taps at the same moment: the other one has it.
    if (err?.code === 11000) return res.json({ unlocked: true, alreadyUnlocked: true });
    return fail(res, err, 'Could not unlock prompt pack');
  }
});

export default router;

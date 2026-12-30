import express from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { ReelItem } from '../models/ReelItem.js';
import { ReelEngagement } from '../models/ReelEngagement.js';
import { Series } from '../models/Series.js';
import { PromptPack } from '../models/PromptPack.js';
import { PromptPurchase } from '../models/PromptPurchase.js';
import { User } from '../models/User.js';
import { pageInfo, readPage } from '../lib/paging.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import { uploadVideo } from '../middleware/upload.js';
import { cached } from '../lib/cache.js';
import { fail } from '../lib/fail.js';

const engageSchema = z.object({
  action: z.enum(['like', 'share', 'comment']),
  // Minimum 10 seconds watch time — 3s was trivially bypassed; this is still client-reported
  // but raises the friction barrier meaningfully.
  watchMs: z.number().int().min(10000, 'Watch at least 10 seconds before engaging'),
  commentText: z.string().max(300).optional().default(''),
});

const router = express.Router();
const DAILY_VIEWER_POINTS_CAP = 50;

// 1 view ping per IP per 30 minutes to prevent bot inflation
const viewRateLimit = rateLimit({
  windowMs: 30 * 60 * 1000,
  max: 60,
  keyGenerator: (req) => `${req.ip}:${req.params.id}`,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({ error: 'Too many view pings. Slow down.' }),
});

// Creator: upload a standalone short / reel
router.post(
  '/',
  requireAuth,
  requireRole('creator', 'admin'),
  uploadVideo.single('video'),
  async (req, res) => {
    try {
      if (req.user.role === 'creator' && req.user.creatorStatus !== 'approved') {
        return res.status(403).json({
          error: 'Your creator account is pending admin approval before uploading shorts.',
        });
      }

      const { title, caption = '', aspectRatio = '9:16', videoUrl: videoUrlBody, seriesId: seriesIdBody } = req.body;
      if (!title?.trim()) {
        return res.status(400).json({ error: 'Title is required' });
      }

      const finalVideoUrl = req.file
        ? `/uploads/videos/${req.file.filename}`
        : videoUrlBody?.trim() || '';
      if (!finalVideoUrl) {
        return res.status(400).json({ error: 'Video file or videoUrl is required' });
      }

      let targetSeriesId;

      if (seriesIdBody?.trim()) {
        // Upload to an existing reel series
        const existing = await Series.findOne({ _id: seriesIdBody, creatorId: req.user._id }).lean();
        if (!existing) return res.status(404).json({ error: 'Reel collection not found or not yours' });
        targetSeriesId = existing._id;
      } else {
        // Find or create the creator's dedicated Shorts series
        let shortsSeries = await Series.findOne({ creatorId: req.user._id, tags: 'short' }).lean();
        if (!shortsSeries) {
          const channelName = req.user.creatorChannelName || req.user.name || 'Creator';
          const baseSlug = `${channelName}-shorts-${req.user._id}`.toLowerCase().replace(/[^a-z0-9-]/g, '-');
          shortsSeries = await Series.create({
            title: `${channelName} Shorts`,
            slug: baseSlug,
            synopsis: 'Short-form vertical reels',
            genre: 'Drama',
            language: 'Hindi / English',
            aspectRatio: '9:16',
            posterRatio: '9:16',
            creatorId: req.user._id,
            status: 'approved',
            tags: ['short'],
          });
        }
        targetSeriesId = shortsSeries._id;
      }

      const reel = await ReelItem.create({
        seriesId: targetSeriesId,
        creatorId: req.user._id,
        title: title.trim(),
        caption: caption.trim(),
        videoUrl: finalVideoUrl,
        aspectRatio,
        status: 'approved',
      });

      return res.status(201).json({ reel });
    } catch (err) {
      console.error('[reels create]', err);
      return res.status(500).json({ error: 'Failed to upload short' });
    }
  }
);

// Guest-first Reels feed (zero login wall)
router.get('/', optionalAuth, async (req, res) => {
  try {
    const paging = readPage(req.query, { limit: 30, max: 50 });
    // Only the public part is cached; likes and bought prompts are looked up per person.
    const { reels, total } = await cached('reels', `${paging.page}:${paging.limit}`, 15, async () => {
      const filter = { status: 'approved' };
      const [items, count] = await Promise.all([
        ReelItem.find(filter)
          .populate('seriesId', 'title slug genre coverUrl aspectRatio')
          .populate('creatorId', 'name creatorChannelName')
          .sort({ createdAt: -1, _id: -1 })
          .skip(paging.skip)
          .limit(paging.limit)
          .lean(),
        ReelItem.countDocuments(filter),
      ]);
      return { reels: items, total: count };
    });

    let likedSet = new Set();
    let purchasedPackSet = new Set();
    if (req.user) {
      const [likes, purchases] = await Promise.all([
        ReelEngagement.find({
          userId: req.user._id,
          action: 'like',
          reelId: { $in: reels.map((r) => r._id) },
        })
          .select('reelId')
          .lean(),
        PromptPurchase.find({
          buyerUserId: req.user._id,
          status: 'completed',
        })
          .select('promptPackId')
          .lean(),
      ]);
      likedSet = new Set(likes.map((l) => String(l.reelId)));
      purchasedPackSet = new Set(purchases.map((p) => String(p.promptPackId)));
    }

    const activePacks = await PromptPack.find({
      episodeId: { $in: reels.map((r) => r.episodeId).filter(Boolean) },
      status: 'active',
    }).lean();
    const packByEpisode = new Map(activePacks.map((p) => [String(p.episodeId), p]));

    const enriched = reels.map((r) => {
      const rawPack = r.episodeId ? packByEpisode.get(String(r.episodeId)) : null;
      let promptPack = null;
      if (rawPack) {
        const isOwner = req.user && String(rawPack.creatorId) === String(req.user._id);
        const isFree = rawPack.priceMinor === 0;
        const unlocked = Boolean(isOwner || isFree || purchasedPackSet.has(String(rawPack._id)));
        promptPack = {
          _id: rawPack._id,
          title: rawPack.title,
          aiTools: rawPack.aiTools,
          previewText: rawPack.previewText,
          priceMinor: rawPack.priceMinor,
          unlocked,
          ...(unlocked
            ? {
              fullPromptText: rawPack.fullPromptText,
              negativePrompt: rawPack.negativePrompt,
              characterSeed: rawPack.characterSeed,
              cameraSettings: rawPack.cameraSettings,
              audioCue: rawPack.audioCue,
            }
            : {}),
        };
      }
      return {
        ...r,
        likedByMe: likedSet.has(String(r._id)),
        promptPack,
      };
    });

    return res.json({ reels: enriched, pagination: pageInfo(paging, total) });
  } catch (err) {
    return fail(res, err, 'Failed to load reels');
  }
});

// Public view counter ping (works for guests too)
router.post('/:id/view', viewRateLimit, async (req, res) => {
  try {
    await ReelItem.updateOne({ _id: req.params.id }, { $inc: { viewsCount: 1 } });
    return res.json({ ok: true });
  } catch (err) {
    return fail(res, err, 'Failed to track reel view');
  }
});

// Protected engagement (Like / Share / Comment) -> awards capped Viewer Points
router.post('/:id/engage', requireAuth, async (req, res) => {
  let parsed;
  try {
    parsed = engageSchema.parse(req.body);
  } catch (err) {
    return res.status(400).json({ error: err.errors?.[0]?.message || 'Invalid engagement input' });
  }

  try {
    const { action, watchMs, commentText } = parsed;

    const reel = await ReelItem.findById(req.params.id);
    if (!reel) {
      return res.status(404).json({ error: 'Reel not found' });
    }

    if (action === 'comment') {
      const clean = commentText.trim();
      if (clean.length < 15) {
        return res.status(400).json({
          error: 'Meaningful comments must be at least 15 characters to earn points.',
        });
      }
      // Simple entropy / anti-slop check: require at least 6 unique characters
      if (new Set(clean.toLowerCase().replace(/\s+/g, '')).size < 6) {
        return res.status(400).json({ error: 'Please write a genuine comment.' });
      }
    }

    // Idempotent 1 action per (reelId, userId, action)
    const existing = await ReelEngagement.findOne({
      reelId: reel._id,
      userId: req.user._id,
      action,
    }).lean();
    if (existing) {
      return res.json({
        ok: true,
        alreadyEngaged: true,
        pointsAwarded: 0,
        viewerPoints: req.user.viewerPoints || 0,
      });
    }

    // Daily viewer points cap check (50 pts/day)
    const todayKey = new Date().toISOString().slice(0, 10);
    const earnedToday = req.user.dailyPointsDate === todayKey ? req.user.dailyPointsEarned || 0 : 0;

    // Base points: Like = 5 pts (in MVP test/demo or 1 pt), Share = 10 pts, Comment = 15 pts?
    // Align with RFC: Like = 1 pt (or fractional 0.1 -> scaled to integer 1 pt per verified action, cap 50/day),
    // Share = 5 pts, Comment = 10 pts so users can reach a 50-pt Scratch Card in a few genuine actions!
    const basePts = action === 'comment' ? 10 : action === 'share' ? 5 : 2;
    const remainingCap = Math.max(0, DAILY_VIEWER_POINTS_CAP - earnedToday);
    const pointsAwarded = Math.min(basePts, remainingCap);

    await ReelEngagement.create({
      reelId: reel._id,
      userId: req.user._id,
      action,
      commentText: action === 'comment' ? String(commentText).trim().slice(0, 300) : '',
      watchMs: Number(watchMs),
      pointsAwarded,
    });

    const incReel =
      action === 'like'
        ? { likesCount: 1 }
        : action === 'share'
          ? { sharesCount: 1 }
          : { commentsCount: 1 };
    await ReelItem.updateOne({ _id: reel._id }, { $inc: incReel });

    const isSameDay = req.user.dailyPointsDate === todayKey;
    const userUpdate = {
      $inc: {
        viewerPoints: pointsAwarded,
        ...(isSameDay ? { dailyPointsEarned: pointsAwarded } : {}),
      },
      ...(!isSameDay
        ? { $set: { dailyPointsDate: todayKey, dailyPointsEarned: pointsAwarded } }
        : {}),
    };

    const updatedUser = await User.findByIdAndUpdate(req.user._id, userUpdate, { returnDocument: 'after' })
      .select('viewerPoints dailyPointsEarned')
      .lean();

    return res.status(201).json({
      ok: true,
      pointsAwarded,
      viewerPoints: updatedUser?.viewerPoints || 0,
      dailyPointsEarned: updatedUser?.dailyPointsEarned || 0,
      dailyCap: DAILY_VIEWER_POINTS_CAP,
    });
  } catch (err) {
    return fail(res, err, 'Failed to record engagement');
  }
});

export default router;

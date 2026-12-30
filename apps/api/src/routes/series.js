import express from 'express';
import { Series } from '../models/Series.js';
import { Episode } from '../models/Episode.js';
import { UnlockRecord } from '../models/UnlockRecord.js';
import { ContentReport } from '../models/ContentReport.js';
import { User } from '../models/User.js';
import { optionalAuth, requireAuth, requireAuthOrPublishKey, requireRole } from '../middleware/auth.js';
import { uploadCover } from '../middleware/upload.js';
import { cleanStagedFile, discardUpload, persistUpload, withPlayableVideo } from '../storage.js';

const router = express.Router();

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function makeSlug(title) {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') +
    '-' +
    Math.random().toString(36).slice(2, 6)
  );
}

// Public: list approved webseries
router.get('/', async (req, res) => {
  try {
    const { genre, q, featured } = req.query;
    const filter = { status: 'approved' };
    if (genre && genre !== 'All') filter.genre = genre;
    if (featured === 'true') filter.featured = true;
    if (q) {
      const safeQ = escapeRegex(String(q).trim().slice(0, 80));
      filter.$or = [
        { title: { $regex: safeQ, $options: 'i' } },
        { synopsis: { $regex: safeQ, $options: 'i' } },
      ];
    }
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 24)));
    const items = await Series.find(filter)
      .populate('creatorId', 'name creatorChannelName')
      .sort({ featured: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    const seriesIds = items.map((s) => s._id);
    const epCounts = await Episode.aggregate([
      { $match: { seriesId: { $in: seriesIds }, status: 'approved' } },
      { $group: { _id: '$seriesId', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(epCounts.map((e) => [e._id.toString(), e.count]));

    const result = items.map((s) => ({
      ...s,
      episodeCount: countMap.get(s._id.toString()) || 0,
    }));

    return res.json({ series: result });
  } catch {
    return res.status(500).json({ error: 'Failed to load webseries' });
  }
});

// Creator: list own series
router.get('/creator/mine', requireAuthOrPublishKey, requireRole('creator', 'admin'), async (req, res) => {
  try {
    const items = await Series.find({ creatorId: req.user._id }).sort({ createdAt: -1 }).lean();
    const seriesIds = items.map((s) => s._id);
    const episodes = await Episode.find({ seriesId: { $in: seriesIds } }).lean();
    const epBySeries = new Map();
    for (const ep of episodes) {
      const key = ep.seriesId.toString();
      if (!epBySeries.has(key)) epBySeries.set(key, []);
      epBySeries.get(key).push(ep);
    }
    const result = items.map((s) => {
      const eps = epBySeries.get(s._id.toString()) || [];
      return {
        ...s,
        episodeCount: eps.length,
        totalAdUnlocks: eps.reduce((acc, e) => acc + (e.adUnlocks || 0), 0),
      };
    });
    return res.json({ series: result });
  } catch {
    return res.status(500).json({ error: 'Failed to fetch creator series' });
  }
});

// Creator: executive analytics & wallet summary
router.get('/creator/analytics', requireAuth, requireRole('creator', 'admin'), async (req, res) => {
  try {
    const mySeries = await Series.find({ creatorId: req.user._id }).lean();
    const seriesIds = mySeries.map((s) => s._id);
    const episodes = await Episode.find({ seriesId: { $in: seriesIds } }).lean();
    const unlocks = await UnlockRecord.find({ seriesId: { $in: seriesIds } }).lean();

    const totalViews =
      mySeries.reduce((sum, s) => sum + (s.totalViews || 0), 0) ||
      episodes.reduce((sum, e) => sum + (e.views || 0), 0);

    const avgWatchMinutesPerView = 1.6;
    const estimatedWatchHours = Number(((totalViews * avgWatchMinutesPerView) / 60).toFixed(1));
    const totalAdUnlocks = episodes.reduce((sum, e) => sum + (e.adUnlocks || 0), 0);
    const unlockRevenue = unlocks.reduce((sum, u) => sum + (u.adRevenueEstimateUsd || 0.015), 0);
    const estimatedEarningsUsd = Number(
      Math.max(unlockRevenue, totalAdUnlocks * 0.012).toFixed(2)
    );
    const availableBalanceUsd = Number((estimatedEarningsUsd * 0.7).toFixed(2));
    const pendingBalanceUsd = Number((estimatedEarningsUsd - availableBalanceUsd).toFixed(2));

    // Build 7-day trend anchored on current views & unlocks
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const weights = [0.1, 0.12, 0.11, 0.15, 0.16, 0.19, 0.17];
    const dailyTrend = days.map((day, idx) => ({
      day,
      views: Math.round(totalViews * weights[idx]),
      unlocks: Math.round(totalAdUnlocks * weights[idx]),
    }));

    return res.json({
      analytics: {
        totalSeries: mySeries.length,
        totalEpisodes: episodes.length,
        totalViews,
        estimatedWatchHours,
        totalAdUnlocks,
        followersCount: Math.max(12, Math.round(totalViews * 0.045)),
        estimatedEarningsUsd,
        availableBalanceUsd,
        pendingBalanceUsd,
        payoutThresholdUsd: 50,
        dailyTrend,
      },
    });
  } catch {
    return res.status(500).json({ error: 'Failed to load creator analytics' });
  }
});

// Public: single series detail + episodes with unlock status
router.get('/:idOrSlug', optionalAuth, async (req, res) => {
  try {
    const { idOrSlug } = req.params;
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(idOrSlug);
    const query = isObjectId ? { _id: idOrSlug } : { slug: idOrSlug };

    const series = await Series.findOne(query)
      .populate('creatorId', 'name creatorChannelName creatorBio')
      .lean();

    if (!series) {
      return res.status(404).json({ error: 'Series not found' });
    }

    const isOwner = req.user && series.creatorId?._id?.toString() === req.user._id.toString();
    const isAdmin = req.user?.role === 'admin';
    if (series.status !== 'approved' && !isOwner && !isAdmin) {
      return res.status(404).json({ error: 'Series not available' });
    }

    const episodes = await Episode.find({ seriesId: series._id })
      .sort({ seasonNumber: 1, episodeNumber: 1 })
      .lean();

    const seasons = Array.from(new Set(episodes.map((e) => e.seasonNumber || 1))).sort(
      (a, b) => a - b
    );

    let unlockedIds = new Set();
    if (req.user) {
      const unlocks = await UnlockRecord.find({
        userId: req.user._id,
        seriesId: series._id,
      }).lean();
      unlockedIds = new Set(unlocks.map((u) => u.episodeId.toString()));
    }

    const enrichedEpisodes = await Promise.all(episodes.map(async (ep) => {
      const isUnlocked = Boolean(
        ep.accessType === 'free' || isOwner || isAdmin || unlockedIds.has(ep._id.toString())
      );
      if (isUnlocked) return { ...(await withPlayableVideo(ep)), isUnlocked };
      // The filename alone is enough to build the stream URL, so drop both.
      const { videoUrl: _videoUrl, videoFilename: _videoFilename, ...locked } = ep;
      return { ...locked, isUnlocked };
    }));

    return res.json({ series, episodes: enrichedEpisodes, seasons });
  } catch {
    return res.status(500).json({ error: 'Failed to load series detail' });
  }
});

// Creator: create new webseries
router.post(
  '/',
  requireAuthOrPublishKey,
  requireRole('creator', 'admin'),
  uploadCover.single('cover'),
  cleanStagedFile,
  async (req, res) => {
    try {
      if (req.user.role === 'creator' && req.user.creatorStatus !== 'approved') {
        return res.status(403).json({
          error: 'Your creator account is pending admin approval before publishing.',
        });
      }
      const {
        title,
        synopsis,
        genre,
        language,
        aiToolUsed,
        aiStack,
        aspectRatio,
        posterRatio,
        behindThePrompt,
        tags,
        coverUrl,
      } = req.body;
      if (!title || !synopsis || !genre) {
        return res.status(400).json({ error: 'Title, synopsis, and genre are required' });
      }

      const parsedStack = Array.isArray(aiStack)
        ? aiStack.map((s) => String(s).trim()).filter(Boolean)
        : typeof aiStack === 'string'
          ? aiStack.split(',').map((s) => s.trim()).filter(Boolean)
          : [];
      const finalRatio = ['16:9', '9:16', '21:9', '4:5', '1:1'].includes(aspectRatio)
        ? aspectRatio
        : '16:9';
      const finalPosterRatio = ['16:9', '9:16', '21:9', '4:5', '1:1'].includes(posterRatio)
        ? posterRatio
        : finalRatio;

      const uploadedCover = req.file ? `/uploads/covers/${req.file.filename}` : coverUrl || '';
      if (req.file) await persistUpload(req.file, 'covers');
      const series = await Series.create({
        title: String(title).trim(),
        slug: makeSlug(String(title)),
        synopsis: String(synopsis).trim(),
        genre,
        language: language || 'Hindi / English',
        aiToolUsed: aiToolUsed || parsedStack.join(' + ') || 'AI Video Story',
        aiStack: parsedStack,
        aspectRatio: finalRatio,
        posterRatio: finalPosterRatio,
        behindThePrompt: behindThePrompt ? String(behindThePrompt).trim() : '',
        coverUrl: uploadedCover,
        tags: typeof tags === 'string' ? tags.split(',').map((t) => t.trim()).filter(Boolean) : [],
        creatorId: req.user._id,
        status: req.user.role === 'admin' ? 'approved' : 'pending',
      }).catch(async (err) => {
        if (req.file) await discardUpload(req.file, 'covers');
        throw err;
      });

      return res.status(201).json({ series });
    } catch (err) {
      return res.status(err.status || 500).json({ error: err.message || 'Failed to create series' });
    }
  }
);

// Public / Viewer: Report UGC series or episode (Play Store UGC compliance)
router.post('/:id/report', optionalAuth, async (req, res) => {
  try {
    const { reason, details, episodeId } = req.body || {};
    const validReasons = ['copyright', 'inappropriate', 'harassment', 'misleading_ai', 'spam', 'other'];
    if (!validReasons.includes(reason)) {
      return res.status(400).json({ error: 'Please select a valid report reason' });
    }
    const series = await Series.findById(req.params.id).lean();
    if (!series) return res.status(404).json({ error: 'Series not found' });

    const report = await ContentReport.create({
      seriesId: series._id,
      episodeId: episodeId || null,
      reporterId: req.user?._id || null,
      reason,
      details: details ? String(details).slice(0, 500) : '',
    });
    return res.status(201).json({ ok: true, reportId: report._id });
  } catch {
    return res.status(500).json({ error: 'Could not submit report' });
  }
});

// Toggle series in user's Watchlist / Favorites
router.post('/:id/bookmark', requireAuth, async (req, res) => {
  try {
    const series = await Series.findById(req.params.id).lean();
    if (!series) return res.status(404).json({ error: 'Series not found' });

    const exists = req.user.bookmarks.some((b) => b.toString() === series._id.toString());
    if (exists) {
      req.user.bookmarks = req.user.bookmarks.filter((b) => b.toString() !== series._id.toString());
    } else {
      req.user.bookmarks.unshift(series._id);
    }
    await req.user.save();
    return res.json({ bookmarked: !exists, bookmarks: req.user.bookmarks });
  } catch {
    return res.status(500).json({ error: 'Could not update watchlist' });
  }
});

// Public Creator Studio Channel Storefront
router.get('/creator/:creatorId/public', async (req, res) => {
  try {
    const creator = await User.findById(req.params.creatorId)
      .select('name creatorChannelName creatorBio primaryGenre preferredAiTools')
      .lean();
    if (!creator) return res.status(404).json({ error: 'Studio not found' });

    const series = await Series.find({ creatorId: creator._id, status: 'approved' })
      .sort({ totalViews: -1 })
      .lean();
    return res.json({ creator, series });
  } catch {
    return res.status(500).json({ error: 'Could not load studio profile' });
  }
});

export default router;

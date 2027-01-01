import express from 'express';
import { Series } from '../models/Series.js';
import { Episode } from '../models/Episode.js';
import { UnlockRecord } from '../models/UnlockRecord.js';
import { ContentReport } from '../models/ContentReport.js';
import { User } from '../models/User.js';
import {
  optionalAuth,
  requireAuth,
  requireAuthOrPublishKey,
  requireRole,
  requireUploadAuthOrPublishKey,
} from '../middleware/auth.js';
import { cached, invalidate } from '../lib/cache.js';
import { optimizeImage } from '../lib/images.js';
import { pageInfo, readPage } from '../lib/paging.js';
import { uploadCover } from '../middleware/upload.js';
import { cleanStagedFile, discardUpload, persistUpload, withPlayableVideo } from '../storage.js';
import { fail } from '../lib/fail.js';
import { hideIfReported, newSeriesStatus } from '../services/approvals.js';

const router = express.Router();
const RATIOS = ['16:9', '9:16', '21:9', '4:5', '1:1'];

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

const SORTS = {
  featured: { featured: -1, createdAt: -1, _id: -1 },
  views: { totalViews: -1, _id: -1 },
  title: { title: 1, _id: 1 },
};

// Public: list approved webseries, one page at a time
router.get('/', async (req, res) => {
  try {
    const paging = readPage(req.query, { limit: 24, max: 50 });
    const genre = String(req.query.genre || '');
    const ratio = String(req.query.aspectRatio || '');
    const q = String(req.query.q || '').trim().slice(0, 80);
    const sort = Object.hasOwn(SORTS, req.query.sort) ? req.query.sort : 'featured';
    const filter = { status: 'approved' };
    if (genre && genre !== 'All') filter.genre = genre;
    if (RATIOS.includes(ratio)) filter.aspectRatio = ratio;
    if (req.query.featured === 'true') filter.featured = true;
    if (q) {
      const safeQ = escapeRegex(q);
      filter.$or = [
        { title: { $regex: safeQ, $options: 'i' } },
        { synopsis: { $regex: safeQ, $options: 'i' } },
      ];
    }

    const key = JSON.stringify([paging.page, paging.limit, sort, genre, filter.aspectRatio, filter.featured, q]);
    const result = await cached('series', key, 60, async () => {
      const [items, total] = await Promise.all([
        Series.find(filter)
          .collation({ locale: 'en' })
          .populate('creatorId', 'name creatorChannelName')
          .sort(SORTS[sort])
          .skip(paging.skip)
          .limit(paging.limit)
          .lean(),
        Series.countDocuments(filter),
      ]);
      const epCounts = await Episode.aggregate([
        { $match: { seriesId: { $in: items.map((s) => s._id) }, status: 'approved' } },
        { $group: { _id: '$seriesId', count: { $sum: 1 } } },
      ]);
      const countMap = new Map(epCounts.map((e) => [e._id.toString(), e.count]));
      return {
        series: items.map((s) => ({ ...s, episodeCount: countMap.get(s._id.toString()) || 0 })),
        pagination: pageInfo(paging, total),
      };
    });
    return res.json(result);
  } catch (err) {
    return fail(res, err, 'Failed to load webseries');
  }
});

// Creator: list own series
router.get('/creator/mine', requireAuthOrPublishKey, requireRole('creator', 'admin'), async (req, res) => {
  try {
    const items = await Series.find({ creatorId: req.user._id }).sort({ createdAt: -1 }).lean();
    const seriesIds = items.map((s) => s._id);
    const totals = await Episode.aggregate([
      { $match: { seriesId: { $in: seriesIds } } },
      { $group: { _id: '$seriesId', count: { $sum: 1 }, adUnlocks: { $sum: '$adUnlocks' } } },
    ]);
    const bySeries = new Map(totals.map((t) => [t._id.toString(), t]));
    const result = items.map((s) => ({
      ...s,
      episodeCount: bySeries.get(s._id.toString())?.count || 0,
      totalAdUnlocks: bySeries.get(s._id.toString())?.adUnlocks || 0,
    }));
    return res.json({ series: result });
  } catch (err) {
    return fail(res, err, 'Failed to fetch creator series');
  }
});

// Creator: executive analytics & wallet summary
router.get('/creator/analytics', requireAuth, requireRole('creator', 'admin'), async (req, res) => {
  try {
    const mySeries = await Series.find({ creatorId: req.user._id }).select('totalViews').lean();
    const seriesIds = mySeries.map((s) => s._id);
    const [[episodeTotals], [unlockTotals]] = await Promise.all([
      Episode.aggregate([
        { $match: { seriesId: { $in: seriesIds } } },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            views: { $sum: '$views' },
            adUnlocks: { $sum: '$adUnlocks' },
          },
        },
      ]),
      UnlockRecord.aggregate([
        { $match: { seriesId: { $in: seriesIds } } },
        {
          $group: {
            _id: null,
            revenue: {
              $sum: {
                $cond: [{ $gt: ['$adRevenueEstimateUsd', 0] }, '$adRevenueEstimateUsd', 0.015],
              },
            },
          },
        },
      ]),
    ]);

    const totalViews =
      mySeries.reduce((sum, s) => sum + (s.totalViews || 0), 0) || episodeTotals?.views || 0;

    const avgWatchMinutesPerView = 1.6;
    const estimatedWatchHours = Number(((totalViews * avgWatchMinutesPerView) / 60).toFixed(1));
    const totalAdUnlocks = episodeTotals?.adUnlocks || 0;
    const unlockRevenue = unlockTotals?.revenue || 0;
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
        totalEpisodes: episodeTotals?.count || 0,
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
  } catch (err) {
    return fail(res, err, 'Failed to load creator analytics');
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
  } catch (err) {
    return fail(res, err, 'Failed to load series detail');
  }
});

// Creator: create new webseries
router.post(
  '/',
  requireUploadAuthOrPublishKey,
  requireRole('creator', 'admin'),
  uploadCover.single('cover'),
  optimizeImage,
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
      const finalRatio = RATIOS.includes(aspectRatio)
        ? aspectRatio
        : '16:9';
      const finalPosterRatio = RATIOS.includes(posterRatio)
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
        status: await newSeriesStatus(req.user),
      }).catch(async (err) => {
        if (req.file) await discardUpload(req.file, 'covers');
        throw err;
      });
      await invalidate('series');

      return res.status(201).json({ series });
    } catch (err) {
      return fail(res, err, 'Failed to create series');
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
    await hideIfReported(series._id);
    return res.status(201).json({ ok: true, reportId: report._id });
  } catch (err) {
    return fail(res, err, 'Could not submit report');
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
  } catch (err) {
    return fail(res, err, 'Could not update watchlist');
  }
});

// Public Creator Studio Channel Storefront
router.get('/creator/:creatorId/public', async (req, res) => {
  try {
    const creator = await User.findById(req.params.creatorId)
      .select('name creatorChannelName creatorBio primaryGenre preferredAiTools')
      .lean();
    if (!creator) return res.status(404).json({ error: 'Studio not found' });

    const paging = readPage(req.query, { limit: 24, max: 50 });
    const filter = { creatorId: creator._id, status: 'approved' };
    const series = await Series.find(filter)
      .sort({ totalViews: -1, _id: -1 })
      .skip(paging.skip)
      .limit(paging.limit)
      .lean();
    const total = await Series.countDocuments(filter);
    return res.json({ creator, series, pagination: pageInfo(paging, total) });
  } catch (err) {
    return fail(res, err, 'Could not load studio profile');
  }
});

export default router;

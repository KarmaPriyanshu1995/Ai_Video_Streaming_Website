import express from 'express';
import { z } from 'zod';
import { PRIVATE_USER_FIELDS, User } from '../models/User.js';
import { Series } from '../models/Series.js';
import { Episode } from '../models/Episode.js';
import { UnlockRecord } from '../models/UnlockRecord.js';
import { AdConfig } from '../models/AdConfig.js';
import { SiteSettings } from '../models/SiteSettings.js';
import { PolicyDocument } from '../models/PolicyDocument.js';
import { OfferCampaign } from '../models/OfferCampaign.js';
import { PayoutRequest } from '../models/PayoutRequest.js';
import { CreatorLedger } from '../models/CreatorLedger.js';
import { AnalyticsEvent } from '../models/AnalyticsEvent.js';
import { ContentReport } from '../models/ContentReport.js';
import { AdCampaign } from '../models/AdCampaign.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { withPlayableVideo } from '../storage.js';
import { invalidate } from '../lib/cache.js';
import { performanceReport } from '../lib/metrics.js';
import { pageInfo, readPage } from '../lib/paging.js';
import { Job } from '../models/Job.js';
import { fail } from '../lib/fail.js';
import { Refund } from '../models/Refund.js';
import { PromptPurchase } from '../models/PromptPurchase.js';
import { showReels } from '../services/approvals.js';

const router = express.Router();

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const offerPatchSchema = z
  .object({
    title: z.string().min(1).max(120).optional(),
    offerType: z.enum(['free_pass', 'discount_pct', 'creator_bonus_pct']).optional(),
    value: z.number().min(0).max(1000).optional(),
    maxRedemptions: z.number().int().min(1).max(1000000).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

const payoutPatchSchema = z.object({
  status: z.enum(['pending', 'approved', 'paid', 'rejected']),
  transactionRef: z.string().max(120).optional(),
  adminNote: z.string().max(400).optional(),
});

const siteSettingsSchema = z
  .object({
    maintenanceMode: z.boolean().optional(),
    autoApproveCreators: z.boolean().optional(),
    autoApproveSeries: z.boolean().optional(),
    supportEmail: z.string().email().optional(),
    announcementEnabled: z.boolean().optional(),
    announcementText: z.string().max(240).optional(),
    announcementLink: z.string().max(120).optional(),
    creatorRevenueSplitPct: z.number().min(0).max(100).optional(),
    minPayoutUsd: z.number().min(1).max(10000).optional(),
    heroEyebrow: z.string().max(80).optional(),
    heroTitle: z.string().max(160).optional(),
    heroSubtitle: z.string().max(320).optional(),
    primaryCtaText: z.string().max(60).optional(),
    creatorPitchTitle: z.string().max(160).optional(),
    creatorPitchSubtitle: z.string().max(320).optional(),
  }); // the admin panel sends the whole document back, so other fields are dropped, not refused

router.use(requireAuth, requireRole('admin'));

const ADMIN_PAGE = { limit: 50, max: 100 };
const OPEN_PAYOUT = ['pending', 'approved'];

// One page of an admin list, newest first unless told otherwise
async function listPage(req, Model, filter, prepare = (query) => query, sort = { createdAt: -1, _id: -1 }) {
  const paging = readPage(req.query, ADMIN_PAGE);
  const [items, total] = await Promise.all([
    prepare(Model.find(filter)).sort(sort).skip(paging.skip).limit(paging.limit).lean(),
    Model.countDocuments(filter),
  ]);
  return { items, pagination: pageInfo(paging, total) };
}

// Response times, waiting jobs and the last backup, for the Performance tab
router.get('/performance', async (_req, res) => {
  try {
    const [performance, queued, failed, lastBackup] = await Promise.all([
      performanceReport(24),
      Job.countDocuments({ status: { $in: ['queued', 'running'] }, runAt: { $lte: new Date() } }),
      Job.find({ status: 'failed' }).sort({ finishedAt: -1 }).limit(10).select('type lastError finishedAt').lean(),
      Job.findOne({ type: 'backup.daily', status: 'done' }).sort({ finishedAt: -1 }).select('finishedAt').lean(),
    ]);
    return res.json({
      performance,
      jobs: { waiting: queued, failed },
      lastBackupAt: lastBackup?.finishedAt || null,
    });
  } catch (err) {
    return fail(res, err, 'Failed to load performance');
  }
});


// Dashboard overview stats
router.get('/stats', async (_req, res) => {
  try {
    const [
      totalUsers,
      totalCreators,
      pendingCreators,
      totalSeries,
      pendingSeries,
      totalEpisodes,
      totalUnlocks,
      revenueAgg,
    ] = await Promise.all([
      User.countDocuments({ role: 'viewer' }),
      User.countDocuments({ role: 'creator', creatorStatus: 'approved' }),
      User.countDocuments({ role: 'creator', creatorStatus: 'pending' }),
      Series.countDocuments(),
      Series.countDocuments({ status: 'pending' }),
      Episode.countDocuments(),
      UnlockRecord.countDocuments(),
      UnlockRecord.aggregate([
        { $group: { _id: null, totalRevenue: { $sum: '$adRevenueEstimateUsd' } } },
      ]),
    ]);

    return res.json({
      stats: {
        totalUsers,
        totalCreators,
        pendingCreators,
        totalSeries,
        pendingSeries,
        totalEpisodes,
        totalUnlocks,
        estimatedAdRevenueUsd: Number((revenueAgg[0]?.totalRevenue || 0).toFixed(3)),
      },
    });
  } catch (err) {
    return fail(res, err, 'Failed to load admin stats');
  }
});

// The admin home page: what is waiting for a decision, prompt sales, visits and people.
// Every number is counted from the database; nothing is estimated.
const DAY_MS = 86400000;
const TIME_ZONE = 'Asia/Kolkata';
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE });

router.get('/analytics/overview', async (_req, res) => {
  try {
    const now = Date.now();
    const since30d = new Date(now - 30 * DAY_MS);
    const days = Array.from({ length: 30 }, (_, i) => dayKey.format(now - (29 - i) * DAY_MS));
    const visit = { eventType: 'page_visit', createdAt: { $gte: since30d } };
    const sale = { paymentMethod: 'razorpay', status: 'completed' };
    const sum = (field) => ({ $group: { _id: null, count: { $sum: 1 }, totalMinor: { $sum: field } } });

    const [
      visitsPerDay,
      sessions,
      views,
      topSeries,
      accounts,
      newAccounts30d,
      creators,
      liveSeries,
      sales,
      sales30d,
      creatorShare,
      pendingSeries,
      openReports,
      pendingCreators,
      openPayouts,
      failedRefunds,
      pendingAds,
    ] = await Promise.all([
      AnalyticsEvent.aggregate([
        { $match: visit },
        {
          $group: {
            _id: { $dateToString: { date: '$createdAt', format: '%Y-%m-%d', timezone: TIME_ZONE } },
            n: { $sum: 1 },
          },
        },
      ]),
      AnalyticsEvent.aggregate([{ $match: visit }, { $group: { _id: '$sessionId' } }, { $count: 'n' }]),
      Series.aggregate([{ $group: { _id: null, n: { $sum: '$totalViews' } } }]),
      Series.find({ status: 'approved' })
        .sort({ totalViews: -1 })
        .limit(5)
        .select('title genre coverUrl totalViews')
        .lean(),
      User.countDocuments(),
      User.countDocuments({ createdAt: { $gte: since30d } }),
      User.countDocuments({ role: 'creator', creatorStatus: 'approved' }),
      Series.countDocuments({ status: 'approved' }),
      PromptPurchase.aggregate([{ $match: sale }, sum('$priceMinor')]),
      PromptPurchase.aggregate([
        { $match: { ...sale, createdAt: { $gte: since30d } } },
        sum('$priceMinor'),
      ]),
      CreatorLedger.aggregate([
        { $match: { sourceChannel: 'prompt_sale', direction: 'credit', status: { $ne: 'reversed' } } },
        sum('$amountMinor'),
      ]),
      Series.countDocuments({ status: 'pending' }),
      ContentReport.countDocuments({ status: 'open' }),
      User.countDocuments({ role: 'creator', creatorStatus: 'pending' }),
      PayoutRequest.countDocuments({ status: { $in: OPEN_PAYOUT } }),
      Refund.countDocuments({ status: 'failed' }),
      AdCampaign.countDocuments({ status: 'pending_review' }),
    ]);

    const perDay = new Map(visitsPerDay.map((d) => [d._id, d.n]));
    const totals = ([row]) => ({ count: row?.count || 0, totalMinor: row?.totalMinor || 0 });
    return res.json({
      analytics: {
        waiting: {
          series: pendingSeries,
          reports: openReports,
          creators: pendingCreators,
          payouts: openPayouts,
          refunds: failedRefunds,
          ads: pendingAds,
        },
        sales: {
          last30d: totals(sales30d),
          allTime: totals(sales),
          creatorShareMinor: totals(creatorShare).totalMinor,
        },
        dailyVisits: days.map((date) => ({ date, visits: perDay.get(date) || 0 })),
        uniqueVisitors: sessions[0]?.n || 0,
        totalVideoViews: views[0]?.n || 0,
        accounts,
        newAccounts30d,
        activeCreators: creators,
        liveSeries,
        topSeries,
      },
    });
  } catch (err) {
    return fail(res, err, 'Failed to load analytics overview');
  }
});

// List creators (filterable by status)
router.get('/creators', async (req, res) => {
  try {
    const { status } = req.query;
    const filter = { role: 'creator' };
    if (status && status !== 'all') filter.creatorStatus = String(status);
    const { items, pagination } = await listPage(req, User, filter, (q) => q.select(PRIVATE_USER_FIELDS));
    return res.json({ creators: items, pagination });
  } catch (err) {
    return fail(res, err, 'Failed to fetch creators');
  }
});

// Approve or reject creator
router.patch('/creators/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    if (!['approved', 'rejected', 'pending'].includes(status)) {
      return res.status(400).json({ error: 'Invalid creator status' });
    }
    const creator = await User.findByIdAndUpdate(
      req.params.id,
      { creatorStatus: status },
      { returnDocument: 'after' }
    ).select(PRIVATE_USER_FIELDS);
    if (!creator) return res.status(404).json({ error: 'Creator not found' });
    return res.json({ creator });
  } catch (err) {
    return fail(res, err, 'Failed to update creator status');
  }
});

// User & Creator Directory
router.get('/users', async (req, res) => {
  try {
    const { role, q } = req.query;
    const filter = {};
    if (role && role !== 'all') filter.role = String(role);
    if (q) {
      const safeQ = escapeRegex(String(q).trim().slice(0, 80));
      filter.$or = [
        { name: { $regex: safeQ, $options: 'i' } },
        { email: { $regex: safeQ, $options: 'i' } },
        { creatorChannelName: { $regex: safeQ, $options: 'i' } },
      ];
    }
    const { items, pagination } = await listPage(req, User, filter, (query) =>
      query.select(PRIVATE_USER_FIELDS)
    );
    return res.json({ users: items, pagination });
  } catch (err) {
    return fail(res, err, 'Failed to fetch users');
  }
});

router.patch('/users/:id/status', async (req, res) => {
  try {
    const { isActive } = req.body;
    if (typeof isActive !== 'boolean') {
      return res.status(400).json({ error: 'Say whether the account is active: true or false' });
    }
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isActive },
      { returnDocument: 'after' }
    ).select(PRIVATE_USER_FIELDS);
    if (!user) return res.status(404).json({ error: 'User not found' });
    return res.json({ user });
  } catch (err) {
    return fail(res, err, 'Failed to update user status');
  }
});

// List all series for moderation
router.get('/series', async (req, res) => {
  try {
    const { status } = req.query;
    const filter = {};
    if (status && status !== 'all') filter.status = String(status);
    const { items, pagination } = await listPage(req, Series, filter, (query) =>
      query.populate('creatorId', 'name email creatorChannelName')
    );
    return res.json({ series: items, pagination });
  } catch (err) {
    return fail(res, err, 'Failed to load series list');
  }
});

// Inline Episode Preview for Admin Moderation
router.get('/series/:id/episodes', async (req, res) => {
  try {
    const episodes = await Episode.find({ seriesId: req.params.id })
      .sort({ episodeNumber: 1 })
      .lean();
    return res.json({ episodes: await Promise.all(episodes.map(withPlayableVideo)) });
  } catch (err) {
    return fail(res, err, 'Failed to load episodes');
  }
});

// Approve / reject / feature series
router.patch('/series/:id/moderate', async (req, res) => {
  try {
    const { status, featured, rejectionReason } = req.body;
    const update = {};
    if (status && ['approved', 'rejected', 'pending'].includes(status)) {
      update.status = status;
      update.hiddenByReports = false;
    }
    if (typeof featured === 'boolean') {
      update.featured = featured;
    }
    if (typeof rejectionReason === 'string') {
      update.rejectionReason = rejectionReason;
    }
    const series = await Series.findByIdAndUpdate(req.params.id, update, { returnDocument: 'after' }).lean();
    if (!series) return res.status(404).json({ error: 'Series not found' });
    if (update.status) {
      await showReels(series._id, update.status === 'approved');
      // Decided, so old reports don't count towards hiding it again.
      await ContentReport.updateMany(
        { seriesId: series._id, status: 'open' },
        { $set: { status: update.status === 'approved' ? 'dismissed' : 'reviewed' } }
      );
    }
    await invalidate('series', 'prompts', 'reels');
    return res.json({ series });
  } catch (err) {
    return fail(res, err, 'Failed to moderate series');
  }
});

// UGC Content Reports Moderation
router.get('/reports', async (req, res) => {
  try {
    const { items, pagination } = await listPage(req, ContentReport, req.query.status === 'open' ? { status: 'open' } : {}, (query) =>
      query.populate('seriesId', 'title slug status genre coverUrl featured totalViews').populate('reporterId', 'name email')
    );
    return res.json({ reports: items, pagination });
  } catch (err) {
    return fail(res, err, 'Failed to load reports');
  }
});

router.patch('/reports/:id', async (req, res) => {
  try {
    const { status } = req.body;
    if (!['open', 'reviewed', 'dismissed'].includes(status)) {
      return res.status(400).json({ error: 'Invalid report status' });
    }
    const report = await ContentReport.findByIdAndUpdate(
      req.params.id,
      { status },
      { returnDocument: 'after' }
    ).lean();
    if (!report) return res.status(404).json({ error: 'Report not found' });
    return res.json({ report });
  } catch (err) {
    return fail(res, err, 'Failed to update report');
  }
});

// Offers & Campaigns CRUD
router.get('/offers', async (req, res) => {
  try {
    const { items, pagination } = await listPage(req, OfferCampaign, {});
    return res.json({ offers: items, pagination });
  } catch (err) {
    return fail(res, err, 'Failed to load offers');
  }
});

router.post('/offers', async (req, res) => {
  try {
    const { code, title, offerType, value, maxRedemptions, expiresAt } = req.body;
    if (!code || !title) {
      return res.status(400).json({ error: 'Code and title are required' });
    }
    const offer = await OfferCampaign.create({
      code: String(code).toUpperCase().trim(),
      title: String(title).trim(),
      offerType: offerType || 'free_pass',
      value: Number(value || 1),
      maxRedemptions: Number(maxRedemptions || 500),
      expiresAt: expiresAt ? new Date(expiresAt) : new Date(Date.now() + 30 * 86400000),
    });
    await invalidate('config');
    return res.status(201).json({ offer });
  } catch (err) {
    if (err?.code === 11000) return res.status(409).json({ error: 'This code already exists.' });
    return fail(res, err, 'Failed to create offer');
  }
});

router.patch('/offers/:id', async (req, res) => {
  try {
    const parsed = offerPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid offer input' });
    }
    const offer = await OfferCampaign.findByIdAndUpdate(req.params.id, parsed.data, {
      returnDocument: 'after',
    }).lean();
    if (!offer) return res.status(404).json({ error: 'Offer not found' });
    await invalidate('config');
    return res.json({ offer });
  } catch (err) {
    return fail(res, err, 'Failed to update offer');
  }
});

router.delete('/offers/:id', async (req, res) => {
  try {
    await OfferCampaign.findByIdAndDelete(req.params.id);
    await invalidate('config');
    return res.json({ ok: true });
  } catch (err) {
    return fail(res, err, 'Failed to delete offer');
  }
});

// Refunds decide themselves; this is only to see them. "failed" ones need paying by hand.
router.get('/refunds', async (req, res) => {
  try {
    const [{ items, pagination }, failedCount] = await Promise.all([
      listPage(req, Refund, {}, (query) =>
        query.populate('promptPackId', 'title').populate('buyerUserId', 'name email')
      ),
      Refund.countDocuments({ status: 'failed' }),
    ]);
    return res.json({ refunds: items, pagination, failedCount });
  } catch (err) {
    return fail(res, err, 'Failed to load refunds');
  }
});

// Creator Payout Requests
router.get('/payouts', async (req, res) => {
  try {
    const { items, pagination } = await listPage(req, PayoutRequest, req.query.status === 'open' ? { status: { $in: OPEN_PAYOUT } } : {}, (query) =>
      query.populate('creatorId', 'name email creatorChannelName')
    );
    return res.json({ payouts: items, pagination });
  } catch (err) {
    return fail(res, err, 'Failed to load payouts');
  }
});

router.patch('/payouts/:id', async (req, res) => {
  try {
    const parsed = payoutPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid payout input' });
    }
    const { status, transactionRef, adminNote } = parsed.data;
    const update = {
      status,
      processedBy: req.user._id,
      processedAt: new Date(),
    };
    if (typeof transactionRef === 'string') update.transactionRef = transactionRef.trim();
    if (typeof adminNote === 'string') update.adminNote = adminNote;
    if (status === 'paid' && !update.transactionRef) {
      return res.status(400).json({ error: 'Enter the UTR or transaction reference first.' });
    }
    // Paid and rejected are final: reopening one could pay the same sales twice.
    const payout = await PayoutRequest.findOneAndUpdate(
      { _id: req.params.id, status: { $in: ['pending', 'approved'] } },
      update,
      { returnDocument: 'after' }
    )
      .populate('creatorId', 'name email creatorChannelName')
      .lean();
    if (!payout) {
      const exists = await PayoutRequest.exists({ _id: req.params.id });
      return exists
        ? res.status(409).json({ error: 'This payout is already closed.' })
        : res.status(404).json({ error: 'Payout request not found' });
    }
    if (status === 'paid') {
      await CreatorLedger.updateMany({ payoutId: payout._id }, { $set: { status: 'paid' } });
    } else if (status === 'rejected') {
      await CreatorLedger.updateMany(
        { payoutId: payout._id },
        { $set: { status: 'pending', payoutId: null } }
      );
    }
    return res.json({ payout });
  } catch (err) {
    return fail(res, err, 'Failed to update payout');
  }
});

// Global Site Settings & Marketing CMS
router.get('/site-settings', async (_req, res) => {
  try {
    let settings = await SiteSettings.findOne({ key: 'global' }).lean();
    if (!settings) settings = await SiteSettings.create({ key: 'global' });
    return res.json({ settings });
  } catch (err) {
    return fail(res, err, 'Failed to load site settings');
  }
});

router.put('/site-settings', async (req, res) => {
  try {
    const parsed = siteSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid site settings' });
    }
    const settings = await SiteSettings.findOneAndUpdate(
      { key: 'global' },
      { $set: parsed.data },
      { returnDocument: 'after', upsert: true }
    ).lean();
    await invalidate('config');
    return res.json({ settings });
  } catch (err) {
    return fail(res, err, 'Failed to save site settings');
  }
});

// Legal & Policy Documents CMS
router.get('/policies', async (_req, res) => {
  try {
    const policies = await PolicyDocument.find().sort({ slug: 1 }).lean();
    return res.json({ policies });
  } catch (err) {
    return fail(res, err, 'Failed to load policies');
  }
});

router.put('/policies/:slug', async (req, res) => {
  try {
    const { title, contentMarkdown } = req.body;
    const existing = await PolicyDocument.findOne({ slug: req.params.slug });
    if (!existing) {
      const created = await PolicyDocument.create({
        slug: req.params.slug,
        title: title || req.params.slug,
        contentMarkdown: contentMarkdown || '',
        version: 1,
        updatedBy: req.user._id,
      });
      await invalidate('config');
      return res.json({ policy: created });
    }

    existing.history.unshift({
      version: existing.version,
      contentMarkdown: existing.contentMarkdown,
      updatedAt: existing.updatedAt,
      updatedByName: req.user.name,
    });
    existing.history = existing.history.slice(0, 10);
    if (title) existing.title = title;
    if (typeof contentMarkdown === 'string') existing.contentMarkdown = contentMarkdown;
    existing.version += 1;
    existing.updatedBy = req.user._id;
    await existing.save();
    await invalidate('config');

    return res.json({ policy: existing });
  } catch (err) {
    return fail(res, err, 'Failed to update policy');
  }
});

// Get & update global AdSense / AdMob / Unlock rules
router.get('/ad-config', async (_req, res) => {
  try {
    let config = await AdConfig.findOne({ key: 'global' }).lean();
    if (!config) config = await AdConfig.create({ key: 'global' });
    return res.json({ config });
  } catch (err) {
    return fail(res, err, 'Failed to load ad config');
  }
});

router.put('/ad-config', async (req, res) => {
  try {
    const allowed = [
      'adsensePublisherId',
      'adsenseBannerSlotId',
      'adsenseRewardedSlotId',
      'admobAppIdAndroid',
      'admobAppIdIos',
      'admobRewardedUnitId',
      'admobBannerUnitId',
      'enableRewardedAds',
      'enableDailyPass',
      'enableTimerUnlock',
      'dailyFreePassesPerDay',
      'defaultTimerHours',
      'mvpDemoAdDurationSec',
    ];
    const update = {};
    for (const key of allowed) {
      if (key in req.body) update[key] = req.body[key];
    }
    const config = await AdConfig.findOneAndUpdate(
      { key: 'global' },
      { $set: update },
      { returnDocument: 'after', upsert: true }
    ).lean();
    await invalidate('config');
    return res.json({ config });
  } catch (err) {
    return fail(res, err, 'Failed to update ad config');
  }
});

// Admin: list & moderate self-serve small-business ad campaigns
router.get('/ad-campaigns', async (req, res) => {
  try {
    const [{ items, pagination }, pendingReview] = await Promise.all([
      listPage(req, AdCampaign, {}),
      AdCampaign.countDocuments({ status: 'pending_review' }),
    ]);
    return res.json({ campaigns: items, pagination, pendingReview });
  } catch (err) {
    return fail(res, err, 'Failed to load ad campaigns');
  }
});

router.patch('/ad-campaigns/:id', async (req, res) => {
  try {
    const { action, moderationNote = '' } = req.body || {};
    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ error: 'action must be approve or reject' });
    }
    const status = action === 'approve' ? 'active' : 'rejected';
    const campaign = await AdCampaign.findByIdAndUpdate(
      req.params.id,
      { $set: { status, moderationNote: String(moderationNote || '') } },
      { returnDocument: 'after' }
    ).lean();
    if (!campaign) {
      return res.status(404).json({ error: 'Campaign not found' });
    }
    return res.json({ campaign });
  } catch (err) {
    return fail(res, err, 'Failed to moderate ad campaign');
  }
});

export default router;

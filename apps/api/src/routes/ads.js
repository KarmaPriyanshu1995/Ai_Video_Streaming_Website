import express from 'express';
import { AdvertiserAccount } from '../models/AdvertiserAccount.js';
import { AdCampaign } from '../models/AdCampaign.js';
import { AdEvent } from '../models/AdEvent.js';
import { CreatorLedger } from '../models/CreatorLedger.js';
import { User } from '../models/User.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { uploadAdCreative } from '../middleware/upload.js';

const router = express.Router();

const MIN_TOPUP_MINOR = 9900; // ₹99 minimum top-up for small businesses
const MIN_DAILY_BUDGET_MINOR = 4900; // ₹49/day minimum daily budget

// Get or auto-initialize advertiser account for current user
router.get('/account', requireAuth, async (req, res) => {
  try {
    let account = await AdvertiserAccount.findOne({ ownerUserId: req.user._id }).lean();
    if (!account) {
      account = await AdvertiserAccount.create({
        ownerUserId: req.user._id,
        businessName: req.user.creatorChannelName || `${req.user.name}'s Business`,
      });
    }
    if (!req.user.isAdvertiserEnrolled) {
      await User.updateOne({ _id: req.user._id }, { $set: { isAdvertiserEnrolled: true } });
    }
    return res.json({ account });
  } catch {
    return res.status(500).json({ error: 'Failed to load advertiser account' });
  }
});

// Top up advertiser wallet (minimum ₹99 = 9900 paise)
router.post('/wallet/topup', requireAuth, async (req, res) => {
  try {
    const amountMinor = Math.round(Number(req.body?.amountMinor || 0));
    const businessName = String(req.body?.businessName || '').trim();
    const city = String(req.body?.city || '').trim();

    if (!Number.isFinite(amountMinor) || amountMinor < MIN_TOPUP_MINOR) {
      return res.status(400).json({ error: 'Minimum wallet top-up is ₹99 (9900 paise).' });
    }

    const setOnInsert = { ownerUserId: req.user._id };
    const setFields = {};
    if (businessName) {
      setFields.businessName = businessName;
    } else {
      setOnInsert.businessName =
        req.user.creatorChannelName || `${req.user.name}'s Business`;
    }
    if (city) setFields.city = city;

    const update = {
      $inc: { walletBalanceMinor: amountMinor, totalDepositedMinor: amountMinor },
      $setOnInsert: setOnInsert,
      ...(Object.keys(setFields).length > 0 ? { $set: setFields } : {}),
    };

    const account = await AdvertiserAccount.findOneAndUpdate(
      { ownerUserId: req.user._id },
      update,
      { upsert: true, new: true }
    ).lean();

    return res.json({ account });
  } catch {
    return res.status(500).json({ error: 'Wallet top-up failed' });
  }
});

// List advertiser's own campaigns
router.get('/campaigns', requireAuth, async (req, res) => {
  try {
    const campaigns = await AdCampaign.find({ ownerUserId: req.user._id })
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ campaigns });
  } catch {
    return res.status(500).json({ error: 'Failed to load campaigns' });
  }
});

// Upload image or video creative for a campaign (JPG/PNG/WebP or MP4/MOV/WebM up to 50MB)
router.post('/upload-creative', requireAuth, uploadAdCreative.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Please select an image or video file' });
  }
  const mediaType = req.file.mimetype.startsWith('video/') ? 'video' : 'image';
  return res.status(201).json({
    mediaUrl: `/uploads/ads/${req.file.filename}`,
    mediaType,
  });
});

// Create a micro-budget ad campaign (₹49/day min)
router.post('/campaigns', requireAuth, async (req, res) => {
  try {
    const {
      businessName,
      title,
      objective = 'awareness_cpm',
      format = 'banner',
      placement = 'both',
      targetCity = 'All India',
      targetPostalCode = '',
      radiusKm = 10,
      targetAgeGroup = 'all',
      targetGender = 'all',
      dailyBudgetMinor = MIN_DAILY_BUDGET_MINOR,
      totalBudgetMinor = MIN_DAILY_BUDGET_MINOR,
      bidMinor = 1000,
      headline,
      ctaText = 'Visit Now',
      destinationUrl = '',
      mediaUrl = '',
      mediaType = 'none',
      scratchInventoryTotal = 0,
      scratchOfferHeadline = '',
      couponCodes = [],
      foilTheme = 'terracotta',
    } = req.body || {};

    if (!title || !headline || !destinationUrl) {
      return res.status(400).json({ error: 'Title, headline, and destination URL are required.' });
    }
    if (Number(dailyBudgetMinor) < MIN_DAILY_BUDGET_MINOR) {
      return res.status(400).json({ error: 'Minimum daily budget is ₹49/day.' });
    }
    if (Number(totalBudgetMinor) < Number(dailyBudgetMinor)) {
      return res.status(400).json({ error: 'Total budget must be at least 1 day budget.' });
    }

    let account = await AdvertiserAccount.findOne({ ownerUserId: req.user._id });
    if (!account) {
      account = await AdvertiserAccount.create({
        ownerUserId: req.user._id,
        businessName: businessName || `${req.user.name}'s Business`,
      });
    }
    if (account.walletBalanceMinor < Number(dailyBudgetMinor)) {
      return res.status(402).json({
        error: 'Insufficient ad wallet balance. Please add at least ₹99 to launch your campaign.',
      });
    }

    const campaign = await AdCampaign.create({
      advertiserId: account._id,
      ownerUserId: req.user._id,
      businessName: businessName || account.businessName,
      title: String(title).trim(),
      objective,
      format,
      placement,
      targetCity: String(targetCity || 'All India').trim(),
      targetPostalCode: String(targetPostalCode || '').trim(),
      radiusKm: Math.min(100, Math.max(1, Number(radiusKm) || 10)),
      targetAgeGroup: String(targetAgeGroup || 'all'),
      targetGender: String(targetGender || 'all'),
      dailyBudgetMinor: Number(dailyBudgetMinor),
      totalBudgetMinor: Number(totalBudgetMinor),
      bidMinor: Math.max(25, Number(bidMinor) || 1000),
      headline: String(headline).trim(),
      ctaText: String(ctaText || 'Visit Now').trim(),
      destinationUrl: String(destinationUrl).trim(),
      mediaUrl: String(mediaUrl || '').trim(),
      mediaType: ['image', 'video', 'none'].includes(mediaType) ? mediaType : 'none',
      scratchInventoryTotal: Number(scratchInventoryTotal) || 0,
      scratchInventoryRemaining: Number(scratchInventoryTotal) || 0,
      scratchOfferHeadline: String(scratchOfferHeadline || '').trim(),
      couponCodes: Array.isArray(couponCodes)
        ? couponCodes.map((c) => String(c).trim()).filter(Boolean)
        : [],
      foilTheme: String(foilTheme || 'terracotta'),
      status: 'pending_review',
    });

    return res.status(201).json({ campaign });
  } catch (err) {
    console.error('[ads create campaign]', err);
    return res.status(500).json({ error: 'Failed to create campaign' });
  }
});

// Toggle pause / resume for own active/paused campaign
router.patch('/campaigns/:id/status', requireAuth, async (req, res) => {
  try {
    const { status } = req.body || {};
    if (!['active', 'paused'].includes(status)) {
      return res.status(400).json({ error: 'Status must be active or paused' });
    }
    const campaign = await AdCampaign.findOne({
      _id: req.params.id,
      ownerUserId: req.user._id,
    });
    if (!campaign) {
      return res.status(404).json({ error: 'Campaign not found' });
    }
    if (campaign.status === 'pending_review' || campaign.status === 'rejected') {
      return res.status(400).json({ error: 'Campaign must be approved by Admin first.' });
    }
    campaign.status = status;
    await campaign.save();
    return res.json({ campaign });
  } catch {
    return res.status(500).json({ error: 'Failed to update campaign status' });
  }
});

// Real-time Ad Serve (Web + Mobile): picks winning direct small-business ad or falls back to AdMob/AdSense
router.get('/serve', optionalAuth, async (req, res) => {
  try {
    const placement = String(req.query.placement || 'web'); // 'web' | 'mobile_app'
    const format = String(req.query.format || 'banner'); // 'banner' | 'video_rewarded' | 'video_infeed'
    const city = String(req.query.city || '').trim();

    const cityFilters = [{ targetCity: 'All India' }, { targetCity: '' }];
    if (city) {
      cityFilters.push({ targetCity: new RegExp(`^${city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });
    }

    const candidates = await AdCampaign.find({
      status: 'active',
      format,
      placement: { $in: ['both', placement] },
      $or: cityFilters,
      $expr: { $lt: ['$spentMinor', '$totalBudgetMinor'] },
    })
      .sort({ bidMinor: -1, createdAt: 1 })
      .limit(5)
      .lean();

    for (const c of candidates) {
      const account = await AdvertiserAccount.findById(c.advertiserId)
        .select('walletBalanceMinor')
        .lean();
      if (account && account.walletBalanceMinor >= 25) {
        return res.json({
          source: 'direct_sold',
          campaign: {
            _id: c._id,
            businessName: c.businessName,
            headline: c.headline,
            ctaText: c.ctaText,
            destinationUrl: c.destinationUrl,
            mediaUrl: c.mediaUrl,
            mediaType: c.mediaType,
            format: c.format,
            targetCity: c.targetCity,
          },
        });
      }
    }

    return res.json({ source: 'third_party_fallback' });
  } catch {
    return res.json({ source: 'third_party_fallback' });
  }
});

// Track direct-sold ad impression / click / completion and credit creator 60%
router.post('/track', optionalAuth, async (req, res) => {
  try {
    const { campaignId, eventType = 'impression', creatorId, seriesId, episodeId } = req.body || {};
    if (!campaignId) {
      return res.status(400).json({ error: 'campaignId is required' });
    }
    const campaign = await AdCampaign.findById(campaignId);
    if (!campaign || campaign.status !== 'active') {
      return res.status(404).json({ error: 'Active campaign not found' });
    }

    // Micro-cost calculation in paise
    let chargeMinor = 0;
    const incFields = {};
    if (eventType === 'impression') {
      incFields.impressions = 1;
      if (campaign.objective === 'awareness_cpm') {
        chargeMinor = Math.max(1, Math.round(campaign.bidMinor / 1000));
      }
    } else if (eventType === 'click') {
      incFields.clicks = 1;
      if (campaign.objective === 'traffic_cpc') {
        chargeMinor = campaign.bidMinor;
      }
    } else if (eventType === 'completion') {
      incFields.completions = 1;
      if (campaign.objective === 'rewarded_cpv') {
        chargeMinor = campaign.bidMinor;
      }
    }

    if (chargeMinor > 0) {
      const debited = await AdvertiserAccount.findOneAndUpdate(
        { _id: campaign.advertiserId, walletBalanceMinor: { $gte: chargeMinor } },
        { $inc: { walletBalanceMinor: -chargeMinor } },
        { new: true }
      );
      if (!debited) {
        campaign.status = 'exhausted';
        await campaign.save();
        return res.json({ ok: false, exhausted: true });
      }
      incFields.spentMinor = chargeMinor;
    }

    await AdCampaign.updateOne({ _id: campaign._id }, { $inc: incFields });

    const {
      city = campaign.targetCity || 'All India',
      deviceType = 'web',
      ageGroup = 'unknown',
      gender = 'unknown',
    } = req.body || {};

    await AdEvent.create({
      campaignId: campaign._id,
      eventType,
      chargeMinor,
      city: String(city || 'All India').trim(),
      deviceType: ['mobile', 'web', 'unknown'].includes(deviceType) ? deviceType : 'web',
      ageGroup: ['18-24', '25-34', '35-44', '45+', 'unknown'].includes(ageGroup)
        ? ageGroup
        : 'unknown',
      gender: ['male', 'female', 'other', 'unknown'].includes(gender) ? gender : 'unknown',
      dayKey: new Date().toISOString().slice(0, 10),
    });

    // Credit creator 60% share if viewing creator content
    if (chargeMinor > 0 && creatorId && String(creatorId) !== String(campaign.ownerUserId)) {
      const creatorShare = Math.floor(chargeMinor * 0.6);
      if (creatorShare > 0) {
        const availableAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        await CreatorLedger.create({
          entryGroupId: `grp_direct_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          creatorId,
          seriesId: seriesId || null,
          episodeId: episodeId || null,
          sourceChannel: 'ad_direct',
          direction: 'credit',
          amountMinor: creatorShare,
          status: 'pending',
          availableAt,
          idempotencyKey: `direct:${campaign._id}:${eventType}:${Date.now()}:${Math.random().toString(36).slice(2, 7)}`,
          note: `Direct-sold ad (${campaign.businessName})`,
        });
      }
    }

    return res.json({ ok: true, chargeMinor });
  } catch {
    return res.status(500).json({ error: 'Failed to track ad event' });
  }
});

// Campaign-level analytics: 7-day trend, Geo, Age Group, Gender & Device breakdown
router.get('/campaigns/:id/analytics', requireAuth, async (req, res) => {
  try {
    const campaign = await AdCampaign.findOne({
      _id: req.params.id,
      ownerUserId: req.user._id,
    }).lean();
    if (!campaign) {
      return res.status(404).json({ error: 'Campaign not found' });
    }

    const events = await AdEvent.find({ campaignId: campaign._id }).lean();

    // Build 7-day trend
    const dailyMap = new Map();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
      dailyMap.set(d, { day: d.slice(5), impressions: 0, clicks: 0, spendRupees: 0 });
    }

    const geoMap = new Map();
    const ageCounts = { '18-24': 0, '25-34': 0, '35-44': 0, '45+': 0, unknown: 0 };
    const genderCounts = { male: 0, female: 0, other: 0, unknown: 0 };
    const deviceCounts = { mobile: 0, web: 0 };

    for (const ev of events) {
      const d = dailyMap.get(ev.dayKey);
      if (d) {
        if (ev.eventType === 'impression') d.impressions += 1;
        if (ev.eventType === 'click') d.clicks += 1;
        d.spendRupees = Number((d.spendRupees + (ev.chargeMinor || 0) / 100).toFixed(2));
      }

      const cityKey = ev.city || 'All India';
      const g = geoMap.get(cityKey) || { city: cityKey, impressions: 0, clicks: 0, spendRupees: 0 };
      if (ev.eventType === 'impression') g.impressions += 1;
      if (ev.eventType === 'click') g.clicks += 1;
      g.spendRupees = Number((g.spendRupees + (ev.chargeMinor || 0) / 100).toFixed(2));
      geoMap.set(cityKey, g);

      if (ev.ageGroup in ageCounts) ageCounts[ev.ageGroup] += 1;
      if (ev.gender in genderCounts) genderCounts[ev.gender] += 1;
      if (ev.deviceType === 'mobile') deviceCounts.mobile += 1;
      else deviceCounts.web += 1;
    }

    const totalEvents = events.length || 1;
    const toPctList = (obj, labels) =>
      Object.entries(obj).map(([k, count]) => ({
        label: labels[k] || k,
        count,
        pct: events.length ? Math.round((count / totalEvents) * 100) : 0,
      }));

    const imps = campaign.impressions || 0;
    const clicks = campaign.clicks || 0;
    const comps = campaign.completions || 0;

    return res.json({
      campaign,
      summary: {
        impressions: imps,
        clicks,
        completions: comps,
        ctr: imps > 0 ? Number(((clicks / imps) * 100).toFixed(2)) : 0,
        completionRate: imps > 0 ? Number(((comps / imps) * 100).toFixed(2)) : 0,
        spentMinor: campaign.spentMinor || 0,
        avgCpcMinor: clicks > 0 ? Math.round((campaign.spentMinor || 0) / clicks) : 0,
        avgCpmMinor: imps > 0 ? Math.round(((campaign.spentMinor || 0) / imps) * 1000) : 0,
      },
      dailyTrend: Array.from(dailyMap.values()),
      geoBreakdown: Array.from(geoMap.values())
        .sort((a, b) => b.impressions + b.clicks - (a.impressions + a.clicks))
        .slice(0, 8),
      ageBreakdown: toPctList(ageCounts, {
        '18-24': '18–24 yrs',
        '25-34': '25–34 yrs',
        '35-44': '35–44 yrs',
        '45+': '45+ yrs',
        unknown: 'Undisclosed',
      }),
      genderBreakdown: toPctList(genderCounts, {
        male: 'Male',
        female: 'Female',
        other: 'Non-binary / Other',
        unknown: 'Undisclosed',
      }),
      deviceBreakdown: toPctList(deviceCounts, {
        mobile: 'Mobile App',
        web: 'Website',
      }),
    });
  } catch {
    return res.status(500).json({ error: 'Failed to load campaign analytics' });
  }
});

export default router;

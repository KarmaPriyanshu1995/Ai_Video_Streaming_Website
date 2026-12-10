import express from 'express';
import { AdvertiserAccount } from '../models/AdvertiserAccount.js';
import { AdCampaign } from '../models/AdCampaign.js';
import { CreatorLedger } from '../models/CreatorLedger.js';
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
      dailyBudgetMinor = MIN_DAILY_BUDGET_MINOR,
      totalBudgetMinor = MIN_DAILY_BUDGET_MINOR,
      bidMinor = 1000,
      headline,
      ctaText = 'Visit Now',
      destinationUrl = '',
      mediaUrl = '',
      mediaType = 'none',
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
      dailyBudgetMinor: Number(dailyBudgetMinor),
      totalBudgetMinor: Number(totalBudgetMinor),
      bidMinor: Math.max(25, Number(bidMinor) || 1000),
      headline: String(headline).trim(),
      ctaText: String(ctaText || 'Visit Now').trim(),
      destinationUrl: String(destinationUrl).trim(),
      mediaUrl: String(mediaUrl || '').trim(),
      mediaType: ['image', 'video', 'none'].includes(mediaType) ? mediaType : 'none',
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

export default router;

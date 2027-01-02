import express from 'express';
import { SiteSettings } from '../models/SiteSettings.js';
import { PolicyDocument } from '../models/PolicyDocument.js';
import { OfferCampaign } from '../models/OfferCampaign.js';
import { AnalyticsEvent } from '../models/AnalyticsEvent.js';
import { cached } from '../lib/cache.js';
import { fail } from '../lib/fail.js';

const router = express.Router();

// Public Site Settings + Active Announcement + Active Offers
router.get('/site-config', async (_req, res) => {
  try {
    const config = await cached('config', 'site', 300, async () => ({
      settings:
        (await SiteSettings.findOne({ key: 'global' }).lean()) ||
        (await SiteSettings.create({ key: 'global' })),
      activeOffers: await OfferCampaign.find({ isActive: true }).sort({ createdAt: -1 }).limit(50).lean(),
    }));
    return res.json(config);
  } catch (err) {
    return fail(res, err, 'Failed to load site config');
  }
});

// Public Legal & Policy Documents
router.get('/policies/:slug', async (req, res) => {
  try {
    const policy = await cached('config', `policy:${req.params.slug}`, 300, () =>
      PolicyDocument.findOne({ slug: req.params.slug }).select('-history -updatedBy').lean()
    );
    if (!policy) {
      return res.status(404).json({ error: 'Policy document not found' });
    }
    return res.json({ policy });
  } catch (err) {
    return fail(res, err, 'Failed to load policy');
  }
});

// Lightweight Analytics Event Tracker
router.post('/analytics/track', async (req, res) => {
  try {
    const { eventType, sessionId, seriesId, episodeId, aspectRatio, path } = req.body || {};
    if (!['page_visit', 'video_view', 'ad_unlock', 'signup', 'creator_enroll'].includes(eventType)) {
      return res.status(400).json({ error: 'Invalid eventType' });
    }
    await AnalyticsEvent.create({
      eventType,
      sessionId: sessionId || 'anon',
      seriesId: seriesId || null,
      episodeId: episodeId || null,
      aspectRatio: aspectRatio || '16:9',
      path: path || '/',
    });
    return res.status(201).json({ ok: true });
  } catch (err) {
    return fail(res, err, 'Failed to track event');
  }
});

export default router;

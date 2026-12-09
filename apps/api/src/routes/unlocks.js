import express from 'express';
import { Episode } from '../models/Episode.js';
import { UnlockRecord } from '../models/UnlockRecord.js';
import { AdConfig } from '../models/AdConfig.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

// Get public ad configuration for Web (AdSense) and Mobile (AdMob)
router.get('/config', async (_req, res) => {
  try {
    let config = await AdConfig.findOne({ key: 'global' }).lean();
    if (!config) {
      config = await AdConfig.create({ key: 'global' });
    }
    return res.json({ config });
  } catch {
    return res.status(500).json({ error: 'Failed to load ad config' });
  }
});

// Unlock an episode via Rewarded Ad (AdSense / AdMob / MVP Demo), Daily Pass, or Timer
router.post('/:episodeId/unlock', requireAuth, async (req, res) => {
  try {
    const { method = 'ad_reward', adProvider = 'mvp_demo' } = req.body || {};
    const episode = await Episode.findById(req.params.episodeId);
    if (!episode) {
      return res.status(404).json({ error: 'Episode not found' });
    }

    const existing = await UnlockRecord.findOne({
      userId: req.user._id,
      episodeId: episode._id,
    });
    if (existing) {
      return res.json({ unlocked: true, record: existing, alreadyUnlocked: true });
    }

    const config = (await AdConfig.findOne({ key: 'global' }).lean()) || {
      enableRewardedAds: true,
      enableDailyPass: true,
      enableTimerUnlock: true,
    };

    if (method === 'ad_reward') {
      if (!config.enableRewardedAds) {
        return res.status(400).json({ error: 'Rewarded ads are currently disabled' });
      }
      const record = await UnlockRecord.create({
        userId: req.user._id,
        seriesId: episode.seriesId,
        episodeId: episode._id,
        method: 'ad_reward',
        adProvider,
        adRevenueEstimateUsd: 0.015,
      });
      await Episode.updateOne({ _id: episode._id }, { $inc: { adUnlocks: 1 } });
      return res.status(201).json({ unlocked: true, record });
    }

    if (method === 'daily_pass') {
      if (!config.enableDailyPass) {
        return res.status(400).json({ error: 'Daily pass is currently disabled' });
      }
      const now = new Date();
      if (req.user.dailyPassLastUsedAt) {
        const hoursSince = (now.getTime() - new Date(req.user.dailyPassLastUsedAt).getTime()) / 3600000;
        if (hoursSince < 24) {
          return res.status(429).json({
            error: `Daily free pass already used. Next pass available in ${Math.ceil(24 - hoursSince)}h.`,
          });
        }
      }
      req.user.dailyPassLastUsedAt = now;
      await req.user.save();

      const record = await UnlockRecord.create({
        userId: req.user._id,
        seriesId: episode.seriesId,
        episodeId: episode._id,
        method: 'daily_pass',
        adProvider: 'none',
      });
      return res.status(201).json({ unlocked: true, record });
    }

    if (method === 'timer') {
      if (!config.enableTimerUnlock) {
        return res.status(400).json({ error: 'Timer unlock is disabled' });
      }
      const record = await UnlockRecord.create({
        userId: req.user._id,
        seriesId: episode.seriesId,
        episodeId: episode._id,
        method: 'timer',
        adProvider: 'none',
      });
      return res.status(201).json({ unlocked: true, record });
    }

    return res.status(400).json({ error: 'Unsupported unlock method' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to unlock episode' });
  }
});

// Google AdMob Server-Side Verification (SSV) Callback
// Configure in AdMob Console: https://api.yourdomain.com/api/unlocks/admob-ssv?custom_data={USER_ID}:{EPISODE_ID}&transaction_id={TRANSACTION_ID}&signature={SIGNATURE}&key_id={KEY_ID}
router.get('/admob-ssv', async (req, res) => {
  try {
    const { custom_data, transaction_id, signature, key_id } = req.query;
    if (!custom_data || !transaction_id) {
      return res.status(400).json({ error: 'Missing custom_data or transaction_id' });
    }

    // Deduplicate replay callbacks by transaction_id
    const existingTx = await UnlockRecord.findOne({ transactionId: String(transaction_id) }).lean();
    if (existingTx) {
      return res.status(200).json({ ok: true, duplicate: true });
    }

    // Parse custom_data ("userId:episodeId")
    const [userId, episodeId] = String(custom_data).split(':');
    if (!userId || !episodeId) {
      return res.status(400).json({ error: 'Invalid custom_data format' });
    }

    // Note: In production with live AdMob keys, verify ECDSA signature using Google's public keys for key_id
    void signature;
    void key_id;

    const episode = await Episode.findById(episodeId);
    if (!episode) {
      return res.status(200).json({ ok: true, ignored: 'episode_not_found' });
    }

    await UnlockRecord.findOneAndUpdate(
      { userId, episodeId: episode._id },
      {
        $setOnInsert: {
          userId,
          seriesId: episode.seriesId,
          episodeId: episode._id,
          method: 'ad_reward',
          adProvider: 'admob',
          adRevenueEstimateUsd: 0.015,
          transactionId: String(transaction_id),
        },
      },
      { upsert: true, new: true }
    );
    await Episode.updateOne({ _id: episode._id }, { $inc: { adUnlocks: 1 } });

    return res.status(200).json({ ok: true });
  } catch {
    return res.status(200).json({ ok: false });
  }
});

export default router;

import express from 'express';
import { Episode } from '../models/Episode.js';
import { Series } from '../models/Series.js';
import { UnlockRecord } from '../models/UnlockRecord.js';
import { AdConfig } from '../models/AdConfig.js';
import { CreatorLedger } from '../models/CreatorLedger.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { env } from '../config/env.js';
import { cached } from '../lib/cache.js';
import { fail } from '../lib/fail.js';

const router = express.Router();

// Get public ad configuration for Web (AdSense) and Mobile (AdMob)
router.get('/config', async (_req, res) => {
  try {
    const config = await cached(
      'config',
      'ads',
      300,
      async () =>
        (await AdConfig.findOne({ key: 'global' }).lean()) || AdConfig.create({ key: 'global' })
    );
    return res.json({ config });
  } catch (err) {
    return fail(res, err, 'Failed to load ad config');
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

      // Credit CreatorLedger (60% creator share of ~₹1.25 / $0.015 rewarded ad = 75 paise)
      const parentSeries = await Series.findById(episode.seriesId).select('creatorId').lean();
      if (parentSeries?.creatorId) {
        const availableAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        await CreatorLedger.updateOne(
          { idempotencyKey: `ad_unlock:${record._id}` },
          {
            $setOnInsert: {
              entryGroupId: `grp_ad_${record._id}`,
              creatorId: parentSeries.creatorId,
              seriesId: episode.seriesId,
              episodeId: episode._id,
              sourceChannel: adProvider === 'direct_ad' ? 'ad_direct' : 'ad_fallback',
              direction: 'credit',
              amountMinor: 75,
              status: 'pending',
              availableAt,
              idempotencyKey: `ad_unlock:${record._id}`,
              note: `Rewarded ad unlock (${adProvider})`,
            },
          },
          { upsert: true }
        );
      }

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
      if (episode.accessType !== 'timer_locked') {
        return res.status(400).json({ error: 'This episode does not use timer unlock' });
      }
      const hoursElapsed = (Date.now() - new Date(episode.createdAt).getTime()) / 3600000;
      if (hoursElapsed < episode.timerHours) {
        const remainingHours = Math.ceil(episode.timerHours - hoursElapsed);
        return res.status(429).json({
          error: `Timer not complete yet. Available in ${remainingHours}h.`,
          remainingHours,
        });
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
    return fail(res, err, 'Failed to unlock episode');
  }
});

// Google AdMob Server-Side Verification (SSV) Callback
// Enable by setting ADMOB_SSV_ENABLED=true in env AFTER implementing ECDSA signature verification.
// See: https://developers.google.com/admob/android/rewarded-video-ssv
router.get('/admob-ssv', async (req, res) => {
  // Route is disabled until real ECDSA signature verification is implemented.
  // Enabling without it allows any external caller to forge reward grants.
  if (!env.admobSsvEnabled) {
    return res.status(404).json({ error: 'Not found' });
  }

  try {
    const { custom_data, transaction_id, signature, key_id } = req.query;
    if (!custom_data || !transaction_id || !signature || !key_id) {
      return res.status(400).json({ error: 'Missing required SSV parameters' });
    }

    // TODO: Verify ECDSA signature using Google's public keys fetched from:
    // https://www.gstatic.com/admob/reward/verifier-keys.json
    // key_id identifies which public key to use; signature is base64url-encoded.
    // Reject any request where signature verification fails.

    // Deduplicate replay callbacks by transaction_id
    const existingTx = await UnlockRecord.findOne({ transactionId: String(transaction_id) }).lean();
    if (existingTx) {
      return res.status(200).json({ ok: true, duplicate: true });
    }

    const [userId, episodeId] = String(custom_data).split(':');
    if (!userId || !episodeId) {
      return res.status(400).json({ error: 'Invalid custom_data format' });
    }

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
      { upsert: true, returnDocument: 'after' }
    );
    await Episode.updateOne({ _id: episode._id }, { $inc: { adUnlocks: 1 } });

    return res.status(200).json({ ok: true });
  } catch {
    return res.status(200).json({ ok: false });
  }
});

// Creator / Admin: view unified revenue-share ledger (Pending vs. Cleared & Channel Breakdown)
router.get('/creator-ledger', requireAuth, requireRole('creator', 'admin'), async (req, res) => {
  try {
    const entries = await CreatorLedger.find({ creatorId: req.user._id, status: { $ne: 'reversed' } })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    let pendingMinor = 0;
    let clearedMinor = 0;
    const byChannel = {};

    for (const e of entries) {
      const signed = e.direction === 'debit' ? -e.amountMinor : e.amountMinor;
      if (e.status === 'pending') pendingMinor += signed;
      if (e.status === 'cleared') clearedMinor += signed;
      byChannel[e.sourceChannel] = (byChannel[e.sourceChannel] || 0) + signed;
    }

    return res.json({
      pendingMinor,
      clearedMinor,
      byChannel,
      entries,
    });
  } catch (err) {
    return fail(res, err, 'Failed to load creator ledger');
  }
});

export default router;

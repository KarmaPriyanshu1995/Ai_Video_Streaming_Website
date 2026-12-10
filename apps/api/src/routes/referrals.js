import crypto from 'crypto';
import express from 'express';
import { Episode } from '../models/Episode.js';
import { Series } from '../models/Series.js';
import { UnlockRecord } from '../models/UnlockRecord.js';
import { ReferralAttribution } from '../models/ReferralAttribution.js';
import { CreatorLedger } from '../models/CreatorLedger.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';

const router = express.Router();
const DAILY_SHARE_UNLOCK_CAP = 2;
const GROWTH_POOL_BONUS_MINOR = 25; // ₹0.25 (25 paise) per verified referral unlock

function hashValue(val) {
  return crypto
    .createHash('sha256')
    .update(String(val || 'unknown'))
    .digest('hex')
    .slice(0, 24);
}

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

// Create a Share-to-Unlock referral token for a locked episode
router.post('/create-share', requireAuth, async (req, res) => {
  try {
    const { episodeId, deviceHash = '' } = req.body || {};
    if (!episodeId) {
      return res.status(400).json({ error: 'episodeId is required' });
    }

    const episode = await Episode.findById(episodeId).lean();
    if (!episode) {
      return res.status(404).json({ error: 'Episode not found' });
    }
    const series = await Series.findById(episode.seriesId).lean();
    if (!series) {
      return res.status(404).json({ error: 'Series not found' });
    }

    const already = await UnlockRecord.findOne({
      userId: req.user._id,
      episodeId: episode._id,
      status: { $ne: 'revoked_refund' },
    }).lean();
    if (already) {
      return res.json({ alreadyUnlocked: true });
    }

    // Enforce daily cap on share-referral unlocks per user
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recentShareUnlocks = await UnlockRecord.countDocuments({
      userId: req.user._id,
      method: 'share_referral',
      createdAt: { $gte: since24h },
    });
    if (recentShareUnlocks >= DAILY_SHARE_UNLOCK_CAP) {
      return res.status(429).json({
        error: `Daily limit of ${DAILY_SHARE_UNLOCK_CAP} Share-to-Unlock episodes reached. Watch a short ad or try again tomorrow.`,
      });
    }

    const shareToken = crypto.randomBytes(10).toString('hex');
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const sharerIpHash = hashValue(getClientIp(req));
    const sharerDeviceHash = deviceHash ? hashValue(deviceHash) : '';

    await ReferralAttribution.create({
      shareToken,
      sharerUserId: req.user._id,
      seriesId: series._id,
      episodeId: episode._id,
      creatorId: series.creatorId,
      sharerIpHash,
      sharerDeviceHash,
      creatorBonusMinor: GROWTH_POOL_BONUS_MINOR,
      expiresAt,
    });

    const sharePath = `/series/${series.slug}?ep=${episode.episodeNumber}&share=${shareToken}`;
    return res.status(201).json({
      shareToken,
      sharePath,
      remainingToday: Math.max(0, DAILY_SHARE_UNLOCK_CAP - recentShareUnlocks),
      expiresAt,
    });
  } catch (err) {
    console.error('[referrals create-share]', err);
    return res.status(500).json({ error: 'Failed to create share link' });
  }
});

// Verify a friend's click/open on a shared referral link and unlock the sharer's episode
router.post('/verify-click', optionalAuth, async (req, res) => {
  try {
    const { shareToken, deviceHash = '' } = req.body || {};
    if (!shareToken) {
      return res.status(400).json({ error: 'shareToken is required' });
    }

    const ref = await ReferralAttribution.findOne({ shareToken });
    if (!ref) {
      return res.status(404).json({ error: 'Referral link not found or expired' });
    }
    if (ref.expiresAt < new Date()) {
      ref.status = 'expired';
      await ref.save();
      return res.status(410).json({ error: 'Referral link has expired' });
    }
    if (ref.status === 'verified') {
      return res.json({ verified: true, alreadyVerified: true });
    }

    const visitorIpHash = hashValue(getClientIp(req));
    const visitorDeviceHash = deviceHash ? hashValue(deviceHash) : '';

    // Anti-abuse: block self-click by same userId or same deviceHash
    if (req.user && String(req.user._id) === String(ref.sharerUserId)) {
      return res.status(403).json({
        error: 'Share link must be opened by a friend, not the same account.',
      });
    }
    if (visitorDeviceHash && ref.sharerDeviceHash && visitorDeviceHash === ref.sharerDeviceHash) {
      return res.status(403).json({
        error: 'Share link must be opened on a friend’s device.',
      });
    }

    // Check daily cap again at verification time
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recentShareUnlocks = await UnlockRecord.countDocuments({
      userId: ref.sharerUserId,
      method: 'share_referral',
      createdAt: { $gte: since24h },
    });
    if (recentShareUnlocks >= DAILY_SHARE_UNLOCK_CAP) {
      ref.status = 'rejected_fraud';
      await ref.save();
      return res.status(429).json({ error: 'Sharer reached daily referral unlock limit' });
    }

    ref.status = 'verified';
    ref.redeemedByUserId = req.user?._id || null;
    ref.redeemedByIpHash = visitorIpHash;
    ref.redeemedByDeviceHash = visitorDeviceHash;
    ref.verifiedAt = new Date();
    await ref.save();

    await UnlockRecord.updateOne(
      { userId: ref.sharerUserId, episodeId: ref.episodeId },
      {
        $setOnInsert: {
          userId: ref.sharerUserId,
          seriesId: ref.seriesId,
          episodeId: ref.episodeId,
          method: 'share_referral',
          adProvider: 'none',
          status: 'active',
          sourceRefId: ref._id,
        },
      },
      { upsert: true }
    );

    // Credit Creator Growth Pool bonus idempotently
    await CreatorLedger.updateOne(
      { idempotencyKey: `growth_pool:${ref._id}` },
      {
        $setOnInsert: {
          entryGroupId: `grp_ref_${ref._id}`,
          creatorId: ref.creatorId,
          seriesId: ref.seriesId,
          episodeId: ref.episodeId,
          sourceChannel: 'growth_pool',
          direction: 'credit',
          amountMinor: ref.creatorBonusMinor || GROWTH_POOL_BONUS_MINOR,
          status: 'cleared',
          availableAt: new Date(),
          idempotencyKey: `growth_pool:${ref._id}`,
          note: 'Verified viral Share-to-Unlock bonus',
        },
      },
      { upsert: true }
    );

    return res.json({ verified: true, unlockedForSharer: true });
  } catch (err) {
    console.error('[referrals verify-click]', err);
    return res.status(500).json({ error: 'Failed to verify referral link' });
  }
});

// Sharer polls or checks whether their share link has unlocked the episode
router.get('/status/:shareToken', requireAuth, async (req, res) => {
  try {
    const ref = await ReferralAttribution.findOne({
      shareToken: req.params.shareToken,
      sharerUserId: req.user._id,
    }).lean();
    if (!ref) {
      return res.status(404).json({ error: 'Share link not found' });
    }
    return res.json({
      status: ref.status,
      verified: ref.status === 'verified',
      verifiedAt: ref.verifiedAt,
    });
  } catch {
    return res.status(500).json({ error: 'Failed to check share status' });
  }
});

export default router;

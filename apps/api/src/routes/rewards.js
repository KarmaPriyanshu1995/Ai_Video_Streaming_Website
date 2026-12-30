import express from 'express';
import { ScratchCard } from '../models/ScratchCard.js';
import { AdCampaign } from '../models/AdCampaign.js';
import { User } from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { idempotent } from '../middleware/idempotency.js';
import { fail } from '../lib/fail.js';

const router = express.Router();
const SCRATCH_CARD_COST_PTS = 50;

// Affiliate / House fallback catalog for 3-Tier Cold-Start Waterfall
const AFFILIATE_FALLBACKS = [
  {
    brandName: 'Partner Café & Dining Deal',
    rewardTitle: 'Flat ₹100 Off Partner Order',
    couponCode: 'LOOM100',
    redemptionUrl: 'https://storyloom.in/offers',
    foilTheme: 'petrol',
  },
  {
    brandName: 'StoryLoom Partner Store',
    rewardTitle: '15% Off Weekend Delivery',
    couponCode: 'LOOM15',
    redemptionUrl: 'https://storyloom.in/offers',
    foilTheme: 'terracotta',
  },
];

// Get Viewer Points wallet + sealed scratch cards (never expose couponCode until revealed!)
router.get('/wallet', requireAuth, async (req, res) => {
  try {
    const cards = await ScratchCard.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    const sealedCards = cards.map((c) => {
      if (c.status === 'unscratched') {
        return {
          _id: c._id,
          brandName: c.brandName,
          foilTheme: c.foilTheme,
          status: c.status,
          sourceTier: c.sourceTier,
          costPts: c.costPts,
          expiresAt: c.expiresAt,
          createdAt: c.createdAt,
        };
      }
      return c;
    });

    return res.json({
      viewerPoints: req.user.viewerPoints || 0,
      coinBalance: req.user.coinBalance || 0,
      scratchCardCostPts: SCRATCH_CARD_COST_PTS,
      scratchCards: sealedCards,
    });
  } catch (err) {
    return fail(res, err, 'Failed to load rewards wallet');
  }
});

// Redeem 50 Viewer Points for an Unscratched Card using 3-Tier Cold-Start Waterfall
router.post('/scratch-cards/redeem', requireAuth, idempotent, async (req, res) => {
  try {
    const city = String(req.body?.city || '').trim();

    const debitedUser = await User.findOneAndUpdate(
      { _id: req.user._id, viewerPoints: { $gte: SCRATCH_CARD_COST_PTS } },
      { $inc: { viewerPoints: -SCRATCH_CARD_COST_PTS } },
      { returnDocument: 'after' }
    );
    if (!debitedUser) {
      return res.status(400).json({
        error: `You need at least ${SCRATCH_CARD_COST_PTS} Viewer Points to unlock a Scratch Card.`,
      });
    }

    const expiresAt = new Date(Date.now() + 14 * 86400000);
    let cardPayload = null;

    // Tier 1: Direct Geofenced Scratch Card Campaign
    const cityFilters = [{ targetCity: 'All India' }, { targetCity: '' }];
    if (city) {
      cityFilters.push({
        targetCity: new RegExp(`^${city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
      });
    }
    const directCampaign = await AdCampaign.findOne({
      status: 'active',
      format: 'scratch_card',
      scratchInventoryRemaining: { $gt: 0 },
      $or: cityFilters,
    })
      .sort({ createdAt: 1 })
      .lean();

    if (directCampaign) {
      const code =
        directCampaign.couponCodes && directCampaign.couponCodes.length > 0
          ? directCampaign.couponCodes[0]
          : `LOOM-${String(directCampaign._id).slice(-4).toUpperCase()}`;
      cardPayload = {
        userId: req.user._id,
        costPts: SCRATCH_CARD_COST_PTS,
        sourceTier: 'direct_brand',
        campaignId: directCampaign._id,
        brandName: directCampaign.businessName,
        foilTheme: directCampaign.foilTheme || 'terracotta',
        status: 'unscratched',
        rewardType: 'coupon',
        rewardTitle: directCampaign.scratchOfferHeadline || directCampaign.headline,
        couponCode: code,
        redemptionUrl: directCampaign.destinationUrl,
        expiresAt,
      };
    } else if (Math.random() < 0.55) {
      // Tier 2: Affiliate / Partner Coupon Fallback
      const pick = AFFILIATE_FALLBACKS[Math.floor(Math.random() * AFFILIATE_FALLBACKS.length)];
      cardPayload = {
        userId: req.user._id,
        costPts: SCRATCH_CARD_COST_PTS,
        sourceTier: 'affiliate_fallback',
        brandName: pick.brandName,
        foilTheme: pick.foilTheme,
        status: 'unscratched',
        rewardType: 'coupon',
        rewardTitle: pick.rewardTitle,
        couponCode: pick.couponCode,
        redemptionUrl: pick.redemptionUrl,
        expiresAt,
      };
    } else {
      // Tier 3: Platform House Reward (Promo Coins)
      const coinsAwarded = 10 + Math.floor(Math.random() * 16); // 10-25 coins
      cardPayload = {
        userId: req.user._id,
        costPts: SCRATCH_CARD_COST_PTS,
        sourceTier: 'house_reward',
        brandName: 'StoryLoom Originals',
        foilTheme: 'sand',
        status: 'unscratched',
        rewardType: 'promo_coins',
        rewardTitle: `${coinsAwarded} Bonus Promo Coins`,
        coinsAwarded,
        expiresAt,
      };
    }

    const card = await ScratchCard.create(cardPayload);

    // Return SEALED card (no couponCode / rewardTitle yet!)
    return res.status(201).json({
      viewerPoints: debitedUser.viewerPoints,
      card: {
        _id: card._id,
        brandName: card.brandName,
        foilTheme: card.foilTheme,
        status: card.status,
        sourceTier: card.sourceTier,
        expiresAt: card.expiresAt,
      },
    });
  } catch (err) {
    return fail(res, err, 'Could not issue scratch card');
  }
});

// Touch-reveal a Scratch Card: ONLY NOW deducts Tier 1 campaign inventory & reveals reward!
router.post('/scratch-cards/:id/reveal', requireAuth, async (req, res) => {
  try {
    const mine = { _id: req.params.id, userId: req.user._id };
    // Only one of several taps may flip the card, so its coins are added once.
    const card = await ScratchCard.findOneAndUpdate(
      { ...mine, status: 'unscratched' },
      { $set: { status: 'revealed', revealedAt: new Date() } },
      { returnDocument: 'after' }
    );
    if (!card) {
      const seen = await ScratchCard.findOne(mine);
      return seen
        ? res.json({ alreadyRevealed: true, card: seen, coinBalance: req.user.coinBalance || 0 })
        : res.status(404).json({ error: 'Scratch card not found' });
    }

    // Billing trigger: deduct 1 card from Tier 1 Advertiser inventory ONLY on touch-reveal
    if (card.sourceTier === 'direct_brand' && card.campaignId) {
      const updatedCamp = await AdCampaign.findOneAndUpdate(
        { _id: card.campaignId, scratchInventoryRemaining: { $gt: 0 } },
        { $inc: { scratchInventoryRemaining: -1, impressions: 1 } },
        { returnDocument: 'after' }
      );
      if (updatedCamp && updatedCamp.scratchInventoryRemaining <= 0) {
        updatedCamp.status = 'exhausted';
        await updatedCamp.save();
      }
    }

    // Credit Promo Coins if house_reward
    let coinBalance = req.user.coinBalance || 0;
    if (card.rewardType === 'promo_coins' && card.coinsAwarded > 0) {
      const updatedUser = await User.findByIdAndUpdate(
        req.user._id,
        { $inc: { coinBalance: card.coinsAwarded } },
        { returnDocument: 'after' }
      )
        .select('coinBalance')
        .lean();
      coinBalance = updatedUser?.coinBalance || coinBalance;
    }

    return res.json({
      revealed: true,
      coinBalance,
      card,
    });
  } catch (err) {
    return fail(res, err, 'Failed to reveal scratch card');
  }
});

export default router;

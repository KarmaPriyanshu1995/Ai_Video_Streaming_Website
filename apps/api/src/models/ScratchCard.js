import mongoose from 'mongoose';

const scratchCardSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    costPts: { type: Number, default: 50 },
    sourceTier: {
      type: String,
      enum: ['direct_brand', 'affiliate_fallback', 'house_reward'],
      required: true,
    },
    campaignId: { type: mongoose.Schema.Types.ObjectId, ref: 'AdCampaign', default: null },
    brandName: { type: String, required: true },
    foilTheme: { type: String, default: 'terracotta' },
    status: {
      type: String,
      enum: ['unscratched', 'revealed', 'claimed', 'expired'],
      default: 'unscratched',
      index: true,
    },
    // Sealed server-side until POST /reveal is called
    rewardType: {
      type: String,
      enum: ['coupon', 'promo_coins', 'ep_unlock'],
      required: true,
    },
    rewardTitle: { type: String, required: true },
    couponCode: { type: String, default: '' },
    redemptionUrl: { type: String, default: '' },
    coinsAwarded: { type: Number, default: 0 },
    revealedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

export const ScratchCard = mongoose.model('ScratchCard', scratchCardSchema);

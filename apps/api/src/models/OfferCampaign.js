import mongoose from 'mongoose';

const offerCampaignSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    offerType: {
      type: String,
      enum: ['free_pass', 'discount_pct', 'creator_bonus_pct'],
      default: 'free_pass',
    },
    value: { type: Number, default: 1 },
    startsAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, default: () => new Date(Date.now() + 30 * 86400000) },
    maxRedemptions: { type: Number, default: 500 },
    redemptionCount: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const OfferCampaign = mongoose.model('OfferCampaign', offerCampaignSchema);

import mongoose from 'mongoose';

const adCampaignSchema = new mongoose.Schema(
  {
    advertiserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AdvertiserAccount',
      required: true,
      index: true,
    },
    ownerUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    businessName: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    objective: {
      type: String,
      enum: ['awareness_cpm', 'traffic_cpc', 'rewarded_cpv'],
      default: 'awareness_cpm',
    },
    format: {
      type: String,
      enum: ['banner', 'video_rewarded', 'video_infeed', 'scratch_card'],
      default: 'banner',
    },
    placement: {
      type: String,
      enum: ['both', 'web', 'mobile_app'],
      default: 'both',
    },
    // Hyper-local targeting for small businesses
    targetCountry: { type: String, default: 'India', trim: true },
    targetCity: { type: String, default: 'All India', trim: true, index: true },
    targetPostalCode: { type: String, default: '', trim: true },
    radiusKm: { type: Number, default: 10, min: 1, max: 100 },
    targetAgeGroup: { type: String, default: 'all' },
    targetGender: { type: String, default: 'all' },
    // Micro-budgeting (integer paise: ₹49/day = 4900)
    dailyBudgetMinor: { type: Number, required: true, min: 4900 },
    totalBudgetMinor: { type: Number, required: true, min: 4900 },
    bidMinor: { type: Number, required: true, min: 25 }, // min ₹0.25 CPV, ₹1 CPC, ₹10 CPM
    spentMinor: { type: Number, default: 0, min: 0 },
    // Creative
    headline: { type: String, required: true, trim: true },
    ctaText: { type: String, default: 'Learn More', trim: true },
    destinationUrl: { type: String, required: true, trim: true },
    mediaUrl: { type: String, default: '', trim: true },
    mediaType: { type: String, enum: ['image', 'video', 'none'], default: 'none' },
    // Scratch Card Ad inventory (billed only on touch-reveal)
    scratchInventoryTotal: { type: Number, default: 0 },
    scratchInventoryRemaining: { type: Number, default: 0 },
    scratchOfferHeadline: { type: String, default: '', trim: true },
    couponCodes: [{ type: String }],
    foilTheme: { type: String, default: 'terracotta' },
    // Metrics
    impressions: { type: Number, default: 0 },
    clicks: { type: Number, default: 0 },
    completions: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['pending_review', 'active', 'paused', 'rejected', 'exhausted'],
      default: 'pending_review',
      index: true,
    },
    moderationNote: { type: String, default: '' },
  },
  { timestamps: true }
);

adCampaignSchema.index({ status: 1, placement: 1, targetCity: 1 });

export const AdCampaign = mongoose.model('AdCampaign', adCampaignSchema);

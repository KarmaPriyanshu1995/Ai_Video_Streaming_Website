import mongoose from 'mongoose';

const referralAttributionSchema = new mongoose.Schema(
  {
    shareToken: { type: String, required: true, unique: true, index: true },
    sharerUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    seriesId: { type: mongoose.Schema.Types.ObjectId, ref: 'Series', required: true },
    episodeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Episode', required: true },
    creatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: ['pending', 'verified', 'expired', 'rejected_fraud'],
      default: 'pending',
    },
    sharerIpHash: { type: String, default: '' },
    sharerDeviceHash: { type: String, default: '' },
    redeemedByUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    redeemedByIpHash: { type: String, default: '' },
    redeemedByDeviceHash: { type: String, default: '' },
    creatorBonusMinor: { type: Number, default: 25 }, // 25 paise Growth Pool micro-bonus
    verifiedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

referralAttributionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const ReferralAttribution = mongoose.model(
  'ReferralAttribution',
  referralAttributionSchema
);

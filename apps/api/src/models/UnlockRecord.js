import mongoose from 'mongoose';

const unlockRecordSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    seriesId: { type: mongoose.Schema.Types.ObjectId, ref: 'Series', required: true },
    episodeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Episode', required: true },
    method: {
      type: String,
      enum: ['ad_reward', 'share_referral', 'daily_pass', 'timer', 'paid_coin', 'binge_pass'],
      required: true,
    },
    adProvider: {
      type: String,
      enum: ['direct_ad', 'adsense', 'admob', 'mvp_demo', 'none'],
      default: 'none',
    },
    status: {
      type: String,
      enum: ['active', 'revoked_refund'],
      default: 'active',
    },
    sourceRefId: { type: mongoose.Schema.Types.ObjectId, default: undefined },
    adRevenueEstimateUsd: { type: Number, default: 0 },
    transactionId: { type: String, default: undefined },
    unlockedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

unlockRecordSchema.index({ userId: 1, episodeId: 1 }, { unique: true });
unlockRecordSchema.index({ seriesId: 1 });
unlockRecordSchema.index({ transactionId: 1 }, { unique: true, sparse: true });

export const UnlockRecord = mongoose.model('UnlockRecord', unlockRecordSchema);

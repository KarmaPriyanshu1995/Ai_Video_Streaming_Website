import mongoose from 'mongoose';

const reelEngagementSchema = new mongoose.Schema(
  {
    reelId: { type: mongoose.Schema.Types.ObjectId, ref: 'ReelItem', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    action: { type: String, enum: ['like', 'share', 'comment'], required: true },
    commentText: { type: String, default: '' },
    watchMs: { type: Number, default: 0 },
    pointsAwarded: { type: Number, default: 0 },
    shadow: { type: Boolean, default: false },
  },
  { timestamps: true }
);

reelEngagementSchema.index({ reelId: 1, userId: 1, action: 1 }, { unique: true });

export const ReelEngagement = mongoose.model('ReelEngagement', reelEngagementSchema);

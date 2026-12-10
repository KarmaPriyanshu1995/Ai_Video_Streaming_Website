import mongoose from 'mongoose';

const adEventSchema = new mongoose.Schema(
  {
    campaignId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AdCampaign',
      required: true,
      index: true,
    },
    eventType: {
      type: String,
      enum: ['impression', 'click', 'completion'],
      required: true,
    },
    chargeMinor: { type: Number, default: 0 },
    city: { type: String, default: 'Unknown', trim: true },
    deviceType: { type: String, enum: ['mobile', 'web', 'unknown'], default: 'web' },
    ageGroup: {
      type: String,
      enum: ['18-24', '25-34', '35-44', '45+', 'unknown'],
      default: 'unknown',
    },
    gender: {
      type: String,
      enum: ['male', 'female', 'other', 'unknown'],
      default: 'unknown',
    },
    dayKey: { type: String, required: true, index: true },
  },
  { timestamps: true }
);

adEventSchema.index({ campaignId: 1, dayKey: 1 });

export const AdEvent = mongoose.model('AdEvent', adEventSchema);

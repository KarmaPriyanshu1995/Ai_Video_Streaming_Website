import mongoose from 'mongoose';

const analyticsEventSchema = new mongoose.Schema(
  {
    eventType: {
      type: String,
      enum: ['page_visit', 'video_view', 'ad_unlock', 'signup', 'creator_enroll'],
      required: true,
      index: true,
    },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    sessionId: { type: String, default: 'anon' },
    seriesId: { type: mongoose.Schema.Types.ObjectId, ref: 'Series', default: null },
    episodeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Episode', default: null },
    aspectRatio: { type: String, default: '16:9' },
    path: { type: String, default: '/' },
  },
  { timestamps: true }
);

analyticsEventSchema.index({ createdAt: -1, eventType: 1 });

export const AnalyticsEvent = mongoose.model('AnalyticsEvent', analyticsEventSchema);

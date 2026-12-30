import mongoose from 'mongoose';

const episodeSchema = new mongoose.Schema(
  {
    seriesId: { type: mongoose.Schema.Types.ObjectId, ref: 'Series', required: true, index: true },
    seasonNumber: { type: Number, default: 1, min: 1 },
    episodeNumber: { type: Number, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    videoUrl: { type: String, required: true },
    videoFilename: { type: String, default: '' },
    thumbnailUrl: { type: String, default: '' },
    durationSec: { type: Number, default: 120 },
    aspectRatio: {
      type: String,
      enum: ['16:9', '9:16', '21:9', '4:5', '1:1'],
      default: '16:9',
    },
    videoWidth: { type: Number, default: 0 },
    videoHeight: { type: Number, default: 0 },
    accessType: {
      type: String,
      enum: ['free', 'ad_locked', 'timer_locked'],
      default: 'ad_locked',
    },
    timerHours: { type: Number, default: 2 },
    views: { type: Number, default: 0 },
    adUnlocks: { type: Number, default: 0 },
    // The publishing tool's own id for a video, so a retry never publishes it twice
    sourceId: { type: String },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'approved',
    },
  },
  { timestamps: true }
);

episodeSchema.index({ seriesId: 1, seasonNumber: 1, episodeNumber: 1 }, { unique: true });

episodeSchema.index(
  { sourceId: 1 },
  { unique: true, partialFilterExpression: { sourceId: { $type: 'string' } } }
);

export const Episode = mongoose.model('Episode', episodeSchema);

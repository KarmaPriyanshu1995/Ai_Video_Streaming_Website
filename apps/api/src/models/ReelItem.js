import mongoose from 'mongoose';

const reelItemSchema = new mongoose.Schema(
  {
    seriesId: { type: mongoose.Schema.Types.ObjectId, ref: 'Series', required: true, index: true },
    creatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    caption: { type: String, default: '', trim: true },
    videoUrl: { type: String, required: true, trim: true },
    posterUrl: { type: String, default: '', trim: true },
    aspectRatio: { type: String, default: '9:16' },
    viewsCount: { type: Number, default: 0 },
    likesCount: { type: Number, default: 0 },
    sharesCount: { type: Number, default: 0 },
    commentsCount: { type: Number, default: 0 },
    status: { type: String, enum: ['approved', 'hidden'], default: 'approved' },
  },
  { timestamps: true }
);

export const ReelItem = mongoose.model('ReelItem', reelItemSchema);

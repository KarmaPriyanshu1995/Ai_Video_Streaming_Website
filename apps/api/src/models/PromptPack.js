import mongoose from 'mongoose';

const promptPackSchema = new mongoose.Schema(
  {
    creatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    seriesId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Series',
      required: true,
      index: true,
    },
    // The video this prompt made
    episodeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Episode', required: true },
    title: { type: String, required: true, trim: true },
    aiTools: [{ type: String, trim: true }],
    previewText: { type: String, required: true, trim: true },
    // Protected production recipe fields (stripped server-side unless entitled)
    fullPromptText: { type: String, required: true, trim: true },
    negativePrompt: { type: String, default: '', trim: true },
    characterSeed: { type: String, default: '', trim: true },
    cameraSettings: { type: String, default: '', trim: true },
    audioCue: { type: String, default: '', trim: true },
    priceMinor: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: (v) => Number.isInteger(v) && (v === 0 || (v >= 2900 && v <= 99900)),
        message: 'Price must be Free (0) or between ₹29 and ₹999',
      },
    },
    salesCount: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ['active', 'archived'], default: 'active', index: true },
  },
  { timestamps: true }
);

promptPackSchema.index({ seriesId: 1, status: 1 });
promptPackSchema.index({ status: 1, salesCount: -1, createdAt: -1 });
promptPackSchema.index(
  { episodeId: 1 },
  { unique: true, partialFilterExpression: { status: 'active' } }
);

export const PromptPack = mongoose.model('PromptPack', promptPackSchema);

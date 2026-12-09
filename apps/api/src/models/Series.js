import mongoose from 'mongoose';

const seriesSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    synopsis: { type: String, required: true, trim: true },
    genre: {
      type: String,
      required: true,
      enum: ['Drama', 'Sci-Fi', 'Mystery', 'Folklore', 'Comedy', 'Thriller', 'Romance', 'Documentary'],
    },
    language: { type: String, default: 'Hindi / English' },
    aiToolUsed: { type: String, default: 'AI Video Story' },
    behindThePrompt: { type: String, default: '' },
    coverUrl: { type: String, default: '' },
    tags: [{ type: String, trim: true }],
    creatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    rejectionReason: { type: String, default: '' },
    totalViews: { type: Number, default: 0 },
    featured: { type: Boolean, default: false },
    // Phase 2 extensibility
    aiStudioJobId: { type: String, default: null },
  },
  { timestamps: true }
);

seriesSchema.index({ title: 'text', synopsis: 'text', tags: 'text' });

export const Series = mongoose.model('Series', seriesSchema);

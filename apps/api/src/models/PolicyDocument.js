import mongoose from 'mongoose';

const policyHistorySchema = new mongoose.Schema(
  {
    version: { type: Number, required: true },
    contentMarkdown: { type: String, required: true },
    updatedAt: { type: Date, default: Date.now },
    updatedByName: { type: String, default: 'Admin' },
  },
  { _id: false }
);

const policyDocumentSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      enum: ['privacy', 'terms', 'creator-guidelines', 'cookies-refund'],
    },
    title: { type: String, required: true },
    contentMarkdown: { type: String, required: true },
    version: { type: Number, default: 1 },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    history: { type: [policyHistorySchema], default: [] },
  },
  { timestamps: true }
);

export const PolicyDocument = mongoose.model('PolicyDocument', policyDocumentSchema);

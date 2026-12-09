import mongoose from 'mongoose';

const contentReportSchema = new mongoose.Schema(
  {
    seriesId: { type: mongoose.Schema.Types.ObjectId, ref: 'Series', required: true, index: true },
    episodeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Episode', default: null },
    reporterId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reason: {
      type: String,
      required: true,
      enum: ['copyright', 'inappropriate', 'harassment', 'misleading_ai', 'spam', 'other'],
    },
    details: { type: String, default: '', maxlength: 500 },
    status: {
      type: String,
      enum: ['open', 'reviewed', 'dismissed'],
      default: 'open',
    },
  },
  { timestamps: true }
);

export const ContentReport = mongoose.model('ContentReport', contentReportSchema);

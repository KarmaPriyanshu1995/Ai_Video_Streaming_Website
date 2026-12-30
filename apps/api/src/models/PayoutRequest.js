import mongoose from 'mongoose';

const payoutRequestSchema = new mongoose.Schema(
  {
    creatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amountUsd: { type: Number, min: 1 }, // Older requests only
    amountMinor: { type: Number, default: 0, min: 0 }, // INR paise
    upiId: { type: String, default: '', trim: true },
    status: {
      type: String,
      enum: ['pending', 'approved', 'paid', 'rejected'],
      default: 'pending',
    },
    paymentMethod: { type: String, default: 'UPI / Bank Transfer' },
    transactionRef: { type: String, default: '' },
    adminNote: { type: String, default: '' },
    processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    processedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const PayoutRequest = mongoose.model('PayoutRequest', payoutRequestSchema);

import mongoose from 'mongoose';

export const REFUND_REASONS = ['missing', 'wrong_video', 'charged_twice', 'not_delivered'];

const refundSchema = new mongoose.Schema(
  {
    // One refund per purchase, and one per extra payment, however often it is asked for.
    key: { type: String, required: true, unique: true },
    reason: { type: String, enum: REFUND_REASONS, required: true },
    buyerUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    creatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    promptPackId: { type: mongoose.Schema.Types.ObjectId, ref: 'PromptPack', default: null },
    // Empty when an extra payment goes back and the buyer keeps the prompt.
    purchaseId: { type: mongoose.Schema.Types.ObjectId, ref: 'PromptPurchase', default: null },
    paymentOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'PaymentOrder', required: true },
    razorpayPaymentId: { type: String, default: '' },
    amountMinor: { type: Number, required: true, min: 0 },
    details: { type: String, default: '', maxlength: 500 },
    creatorNote: { type: String, default: '', maxlength: 500 },
    status: {
      type: String,
      // waiting_creator -> contested -> declined, or any of the first two -> approved -> refunded.
      // failed: Razorpay could not return the money, so a person has to.
      enum: ['waiting_creator', 'contested', 'approved', 'refunded', 'declined', 'failed'],
      required: true,
    },
    decidedBy: {
      type: String,
      enum: ['', 'payment_check', 'prompt_check', 'creator', 'creator_silent', 'several_buyers', 'time_up'],
      default: '',
    },
    respondBy: { type: Date, default: null },
    closesAt: { type: Date, default: null },
    decidedAt: { type: Date, default: null },
    razorpayRefundId: { type: String, default: '' },
    lastError: { type: String, default: '' },
  },
  { timestamps: true }
);

refundSchema.index({ status: 1, respondBy: 1 });
refundSchema.index({ status: 1, closesAt: 1 });
refundSchema.index({ buyerUserId: 1, createdAt: -1 });
refundSchema.index({ creatorId: 1, reason: 1, createdAt: -1 });
refundSchema.index({ promptPackId: 1, reason: 1 });
refundSchema.index({ razorpayRefundId: 1 });

export const Refund = mongoose.model('Refund', refundSchema);

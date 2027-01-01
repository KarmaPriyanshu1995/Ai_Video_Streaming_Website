import mongoose from 'mongoose';

const promptPurchaseSchema = new mongoose.Schema(
  {
    buyerUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    promptPackId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PromptPack',
      required: true,
      index: true,
    },
    creatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    paymentMethod: {
      type: String,
      enum: ['razorpay', 'promo_coins', 'free'],
      required: true,
    },
    paymentOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'PaymentOrder', default: null },
    priceMinor: { type: Number, default: 0, min: 0 },
    coinsSpent: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ['completed', 'refunded'], default: 'completed' },
    firstAccessedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

promptPurchaseSchema.index({ paymentOrderId: 1 });
promptPurchaseSchema.index({ buyerUserId: 1, promptPackId: 1 }, { unique: true });

export const PromptPurchase = mongoose.model('PromptPurchase', promptPurchaseSchema);

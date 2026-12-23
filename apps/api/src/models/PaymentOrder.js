import mongoose from 'mongoose';

const paymentOrderSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    purpose: {
      type: String,
      enum: ['ad_wallet', 'coin_pack', 'weekend_pass', 'monthly_vip', 'prompt_pack'],
      required: true,
    },
    amountMinor: { type: Number, required: true, min: 100 }, // INR Paise
    currency: { type: String, default: 'INR' },
    coinsToGrant: { type: Number, default: 0 },
    razorpayOrderId: { type: String, required: true, unique: true, index: true },
    razorpayPaymentId: { type: String, default: '' },
    mode: { type: String, enum: ['live', 'demo'], default: 'demo' },
    status: {
      type: String,
      enum: ['created', 'paid', 'failed', 'refunded'],
      default: 'created',
    },
    meta: {
      businessName: { type: String, default: '' },
      city: { type: String, default: '' },
      promptPackId: { type: String, default: '' },
    },
  },
  { timestamps: true }
);

export const PaymentOrder = mongoose.model('PaymentOrder', paymentOrderSchema);

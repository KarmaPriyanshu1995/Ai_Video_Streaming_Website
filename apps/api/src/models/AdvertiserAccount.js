import mongoose from 'mongoose';

const advertiserAccountSchema = new mongoose.Schema(
  {
    ownerUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    businessName: { type: String, required: true, trim: true },
    businessCategory: { type: String, default: 'Local Business', trim: true },
    city: { type: String, default: '', trim: true },
    gstin: { type: String, default: '', trim: true },
    walletBalanceMinor: { type: Number, default: 0, min: 0 }, // Paise (₹1 = 100)
    totalDepositedMinor: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

export const AdvertiserAccount = mongoose.model('AdvertiserAccount', advertiserAccountSchema);

import mongoose from 'mongoose';

const creatorLedgerSchema = new mongoose.Schema(
  {
    entryGroupId: { type: String, required: true, index: true },
    creatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    seriesId: { type: mongoose.Schema.Types.ObjectId, ref: 'Series', default: null },
    episodeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Episode', default: null },
    sourceChannel: {
      type: String,
      enum: [
        'ad_direct',
        'ad_fallback',
        'growth_pool',
        'coin_unlock',
        'pass_pool',
        'tip',
        'prompt_sale',
      ],
      required: true,
    },
    direction: { type: String, enum: ['credit', 'debit'], default: 'credit' },
    amountMinor: { type: Number, required: true, min: 0 }, // Integer minor units (paise/cents)
    status: {
      type: String,
      enum: ['pending', 'cleared', 'escrow', 'paid', 'reversed'], // reversed: the sale was refunded
      default: 'pending',
    },
    availableAt: { type: Date, required: true },
    idempotencyKey: { type: String, required: true, unique: true },
    // Set while a payout request holds this entry, and kept once it is paid.
    payoutId: { type: mongoose.Schema.Types.ObjectId, ref: 'PayoutRequest', default: null, index: true },
    note: { type: String, default: '' },
  },
  { timestamps: true }
);

creatorLedgerSchema.index({ creatorId: 1, status: 1, createdAt: -1 });

export const CreatorLedger = mongoose.model('CreatorLedger', creatorLedgerSchema);

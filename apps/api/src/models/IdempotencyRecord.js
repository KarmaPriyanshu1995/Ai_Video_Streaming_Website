import mongoose from 'mongoose';

const idempotencyRecordSchema = new mongoose.Schema({
  _id: { type: String },
  requestHash: { type: String, required: true },
  done: { type: Boolean, default: false },
  status: { type: Number },
  body: { type: mongoose.Schema.Types.Mixed },
  lockedUntil: { type: Date },
  createdAt: { type: Date, default: Date.now, expires: 86400 },
});

export const IdempotencyRecord = mongoose.model('IdempotencyRecord', idempotencyRecordSchema);

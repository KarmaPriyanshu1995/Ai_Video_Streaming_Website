import mongoose from 'mongoose';

// A sign-up that is waiting for its email code. The account is made only once the code is right,
// so nobody can hold an address that isn't theirs. MongoDB deletes these after an hour.
const signupRequestSchema = new mongoose.Schema(
  {
    _id: { type: String },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    account: { type: Object, required: true },
    codeHash: { type: String, required: true },
    codeExpiresAt: { type: Date, required: true },
    attempts: { type: Number, default: 0 },
    sentCount: { type: Number, default: 1 },
    lastSentAt: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now, expires: 60 * 60 },
  },
  { versionKey: false }
);

export const SignupRequest = mongoose.model('SignupRequest', signupRequestSchema);

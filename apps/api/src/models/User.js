import mongoose from 'mongoose';

// Never sent to anyone, admins included.
export const PRIVATE_USER_FIELDS =
  '-passwordHash -resetOtpCode -resetOtpExpiresAt -resetOtpAttempts';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['viewer', 'creator', 'admin'], default: 'viewer' },
    isCreatorEnrolled: { type: Boolean, default: false },
    isAdvertiserEnrolled: { type: Boolean, default: false },
    creatorStatus: {
      type: String,
      enum: ['none', 'pending', 'approved', 'rejected'],
      default: 'none',
    },
    creatorBio: { type: String, default: '' },
    creatorChannelName: { type: String, default: '' },
    primaryGenre: { type: String, default: 'Drama' },
    preferredAiTools: [{ type: String }],
    creatorTermsAcceptedAt: { type: Date, default: null },
    resetOtpCode: { type: String, default: null },
    resetOtpExpiresAt: { type: Date, default: null },
    resetOtpAttempts: { type: Number, default: 0 },
    passwordChangedAt: { type: Date, default: null },
    avatarUrl: { type: String, default: '' },
    dailyPassLastUsedAt: { type: Date, default: null },
    coinBalance: { type: Number, default: 0, min: 0 },
    viewerPoints: { type: Number, default: 0, min: 0 },
    dailyPointsEarned: { type: Number, default: 0, min: 0 },
    dailyPointsDate: { type: String, default: '' },
    activePassType: { type: String, default: 'none' },
    activePassExpiresAt: { type: Date, default: null },
    bookmarks: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Series' }],
    continueWatching: [
      {
        seriesId: { type: mongoose.Schema.Types.ObjectId, ref: 'Series' },
        episodeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Episode' },
        seasonNumber: { type: Number, default: 1 },
        episodeNumber: { type: Number, default: 1 },
        updatedAt: { type: Date, default: Date.now },
      },
    ],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

userSchema.index({ role: 1, createdAt: -1 });

export const User = mongoose.model('User', userSchema);

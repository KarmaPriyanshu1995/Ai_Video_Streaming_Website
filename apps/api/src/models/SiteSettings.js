import mongoose from 'mongoose';

const faqSchema = new mongoose.Schema(
  {
    question: { type: String, required: true },
    answer: { type: String, required: true },
  },
  { _id: false }
);

const siteSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'global', unique: true },
    maintenanceMode: { type: Boolean, default: false },
    autoApproveCreators: { type: Boolean, default: true },
    autoApproveSeries: { type: Boolean, default: true },
    supportEmail: { type: String, default: 'support@storyloom.in' },
    announcementEnabled: { type: Boolean, default: true },
    announcementText: {
      type: String,
      default: 'Launch Season: Watch Pilot Episodes Free & Unlock Chapters Your Way.',
    },
    announcementLink: { type: String, default: '/browse' },
    creatorRevenueSplitPct: { type: Number, default: 60 },
    minPayoutUsd: { type: Number, default: 50 },
    heroEyebrow: { type: String, default: 'Serialized AI Cinema' },
    heroTitle: { type: String, default: 'Original AI Webseries, Chapter by Chapter.' },
    heroSubtitle: {
      type: String,
      default: 'No monthly paywall. Watch free with short creator-supporting ads or your Daily Free Pass.',
    },
    primaryCtaText: { type: String, default: 'Watch Episode 1 Free' },
    creatorPitchTitle: {
      type: String,
      default: 'Publish your AI video webseries & grow with ad-supported unlocks',
    },
    creatorPitchSubtitle: {
      type: String,
      default: 'Free series hosting • Real-time views & ad-unlock analytics • Built for independent AI filmmakers.',
    },
    // The brand name last written into the stored texts. See services/brand.js.
    brandInTexts: { type: String, default: '' },
    faqs: { type: [faqSchema], default: [] },
  },
  { timestamps: true }
);

export const SiteSettings = mongoose.model('SiteSettings', siteSettingsSchema);

import bcrypt from 'bcryptjs';
import { env } from './config/env.js';
import { User } from './models/User.js';
import { AdConfig } from './models/AdConfig.js';
import { SiteSettings } from './models/SiteSettings.js';
import { PolicyDocument } from './models/PolicyDocument.js';

export const DEMO_PASSWORD = 'Demo@1234';
const DEMO_EMAILS = [
  'admin@storyloom.in',
  'creator@storyloom.in',
  'neha@storyloom.in',
  'viewer@storyloom.in',
  'advertiser@storyloom.in',
];
const MIN_ADMIN_PASSWORD_LENGTH = 12;

// Settings and legal pages that every environment needs, demo data or not.
export async function ensureSiteDefaults() {
  if ((await AdConfig.countDocuments()) === 0) {
    await AdConfig.create({
      key: 'global',
      adsensePublisherId: '',
      adsenseBannerSlotId: '',
      adsenseRewardedSlotId: '',
      enableRewardedAds: true,
      enableDailyPass: true,
      enableTimerUnlock: true,
      dailyFreePassesPerDay: 1,
      defaultTimerHours: 2,
      mvpDemoAdDurationSec: 5,
    });
  }

  if ((await SiteSettings.countDocuments()) === 0) {
    await SiteSettings.create({
      key: 'global',
      announcementEnabled: true,
      announcementText: 'Launch Season: Watch Pilot Episodes Free & Unlock Chapters Your Way.',
      announcementLink: '/browse',
      creatorRevenueSplitPct: 60,
      minPayoutUsd: 50,
      faqs: [
        {
          question: 'Is StoryLoom free to watch?',
          answer: 'Yes! Pilot episodes are always free, and you can unlock subsequent chapters by watching a short sponsored ad or using your Daily Free Pass.',
        },
        {
          question: 'How do AI creators publish webseries?',
          answer: 'Create a Creator Profile, submit your series and episodes, and track views and ad-unlocks from your Creator Studio.',
        },
      ],
    });
  }

  if ((await PolicyDocument.countDocuments()) === 0) {
    await PolicyDocument.create([
      {
        slug: 'privacy',
        title: 'Privacy Policy (DPDP Act & GDPR)',
        contentMarkdown:
          '# Privacy Policy\n\nStoryLoom respects your privacy under India’s **Digital Personal Data Protection (DPDP) Act** and GDPR.\n\n## Data We Collect\n- Account details (name, email, role)\n- Watch & unlock history to grant episode access\n- AdSense / AdMob ad-completion signals\n\n## Children & Minor Safety\nStoryLoom does not perform behavioral tracking or serve targeted ads to users under 18.\n\n## Retention & Deletion\nData is retained only while your account is active. You may export or delete your account anytime in-app or by emailing `support@storyloom.in`.\n\n## Grievance Officer (India DPDP Act)\nGrievance Officer: **StoryLoom Compliance Team** — `grievance@storyloom.in`',
        version: 1,
      },
      {
        slug: 'terms',
        title: 'Terms & Conditions',
        contentMarkdown:
          '# Terms & Conditions\n\nBy using StoryLoom, viewers and creators agree to publish only original or properly licensed AI-generated video stories and respect community moderation guidelines.',
        version: 1,
      },
      {
        slug: 'creator-guidelines',
        title: 'Creator Monetization & Content Guidelines',
        contentMarkdown:
          '# Creator Guidelines\n\n1. Label the AI tools used accurately.\n2. No copyright infringement, deepfake impersonation, or prohibited content.\n3. Ad-unlock revenue is calculated transparently in your Creator Wallet.',
        version: 1,
      },
      {
        slug: 'cookies-refund',
        title: 'Cookie & Refund Policy',
        contentMarkdown:
          '# Cookie & Refund Policy\n\nStoryLoom uses essential session storage and Google AdSense cookies where enabled. MVP episode unlocks are free via ads and daily passes.',
        version: 1,
      },
    ]);
  }
}

// Earlier versions seeded demo accounts into production. Any that still accept the
// public password are switched off, which also ends sessions already signed in.
export async function disableDemoAccountsInProduction() {
  if (!env.isProd) return;
  const accounts = await User.find({ email: { $in: DEMO_EMAILS }, isActive: true });
  for (const account of accounts) {
    if (await bcrypt.compare(DEMO_PASSWORD, account.passwordHash)) {
      await User.updateOne({ _id: account._id }, { $set: { isActive: false } });
      console.warn(`[setup] Disabled ${account.email}: it still used the public demo password.`);
    }
  }
}

// Creates the owner's admin account from ADMIN_EMAIL and ADMIN_PASSWORD.
// An existing account is never promoted or given a new password: anyone can register
// an address on the site, and a session they already hold would become an admin session.
export async function ensureOwnerAdmin() {
  const { adminEmail, adminPassword } = env;
  if (!adminEmail && !adminPassword) {
    if (env.isProd && !(await User.exists({ role: 'admin', isActive: true }))) {
      console.warn('[setup] No admin account yet. Set ADMIN_EMAIL and ADMIN_PASSWORD, then restart.');
    }
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
    console.error('[setup] Admin not created: ADMIN_EMAIL is not a valid email address.');
    return;
  }

  const existing = await User.findOne({ email: adminEmail });
  if (existing) {
    if (existing.role !== 'admin' || !existing.isActive) {
      console.error(
        '[setup] Admin not created: ADMIN_EMAIL already belongs to another or disabled account. Use a different email.'
      );
    }
    return;
  }

  if (adminPassword.length < MIN_ADMIN_PASSWORD_LENGTH) {
    console.error(
      `[setup] Admin not created: ADMIN_PASSWORD must be at least ${MIN_ADMIN_PASSWORD_LENGTH} characters.`
    );
    return;
  }

  await User.create({
    name: 'Platform Admin',
    email: adminEmail,
    passwordHash: await bcrypt.hash(adminPassword, 10),
    role: 'admin',
    isCreatorEnrolled: true,
    creatorStatus: 'approved',
  });
  console.log('[setup] Admin account created. ADMIN_PASSWORD can now be removed from the environment.');
}

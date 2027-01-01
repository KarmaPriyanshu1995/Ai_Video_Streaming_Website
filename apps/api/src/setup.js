import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { checkPassword, hashPassword } from './lib/passwords.js';
import { User } from './models/User.js';
import { AdConfig } from './models/AdConfig.js';
import { SiteSettings } from './models/SiteSettings.js';
import { turnOnAutoApproval } from './services/approvals.js';
import { renameBrandInTexts } from './services/brand.js';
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
  await Promise.all([AdConfig.init(), SiteSettings.init(), PolicyDocument.init()]);
  await createSiteDefaults();
  await turnOnAutoApproval();
  await renameBrandInTexts();
}

// Safe when two instances start together: the second one finds the first one's document.
async function insertIfMissing(Model, filter, doc) {
  try {
    await Model.updateOne(filter, { $setOnInsert: doc }, { upsert: true, setDefaultsOnInsert: true });
  } catch (err) {
    if (err?.code !== 11000) throw err;
  }
}

async function createSiteDefaults() {
  if ((await AdConfig.countDocuments()) === 0) {
    await insertIfMissing(AdConfig, { key: 'global' }, {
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
    await insertIfMissing(SiteSettings, { key: 'global' }, {
      announcementEnabled: true,
      announcementText: 'Launch Season: Watch Pilot Episodes Free & Unlock Chapters Your Way.',
      announcementLink: '/browse',
      creatorRevenueSplitPct: 60,
      minPayoutUsd: 50,
      faqs: [
        {
          question: 'Is Cinerasa free to watch?',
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
    const policies = [
      {
        slug: 'privacy',
        title: 'Privacy Policy (DPDP Act & GDPR)',
        contentMarkdown:
          '# Privacy Policy\n\nCinerasa respects your privacy under India’s **Digital Personal Data Protection (DPDP) Act** and GDPR.\n\n## Data We Collect\n- Account details (name, email, role)\n- Watch & unlock history to grant episode access\n- AdSense / AdMob ad-completion signals\n\n## Children & Minor Safety\nCinerasa does not perform behavioral tracking or serve targeted ads to users under 18.\n\n## Retention & Deletion\nData is retained only while your account is active. You may export or delete your account anytime in-app or by emailing `support@storyloom.in`.\n\n## Grievance Officer (India DPDP Act)\nGrievance Officer: **Cinerasa Compliance Team** — `grievance@storyloom.in`',
        version: 1,
      },
      {
        slug: 'terms',
        title: 'Terms & Conditions',
        contentMarkdown:
          '# Terms & Conditions\n\nBy using Cinerasa, viewers and creators agree to publish only original or properly licensed AI-generated video stories and respect community moderation guidelines.',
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
          '# Cookie & Refund Policy\n\nCinerasa uses essential session storage and Google AdSense cookies where enabled. MVP episode unlocks are free via ads and daily passes.',
        version: 1,
      },
    ];
    await Promise.all(policies.map((p) => insertIfMissing(PolicyDocument, { slug: p.slug }, p)));
  }
}

// Earlier versions seeded demo accounts into production. Any that still accept the
// public password are switched off, which also ends sessions already signed in.
export async function disableDemoAccountsInProduction() {
  if (!env.isProd) return;
  const accounts = await User.find({ email: { $in: DEMO_EMAILS }, isActive: true }).select(
    '+passwordHash'
  );
  for (const account of accounts) {
    if ((await checkPassword(DEMO_PASSWORD, account.passwordHash)).ok) {
      await User.updateOne({ _id: account._id }, { $set: { isActive: false } });
      logger.warn(`Disabled ${account.email}: it still used the public demo password.`);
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
      logger.warn('No admin account yet. Set ADMIN_EMAIL and ADMIN_PASSWORD, then restart.');
    }
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
    logger.error('Admin not created: ADMIN_EMAIL is not a valid email address.');
    return;
  }

  const existing = await User.findOne({ email: adminEmail });
  if (existing) {
    if (existing.role !== 'admin' || !existing.isActive) {
      logger.error(
        'Admin not created: ADMIN_EMAIL already belongs to another or disabled account. Use a different email.'
      );
    }
    return;
  }

  if (adminPassword.length < MIN_ADMIN_PASSWORD_LENGTH) {
    logger.error(
      `Admin not created: ADMIN_PASSWORD must be at least ${MIN_ADMIN_PASSWORD_LENGTH} characters.`
    );
    return;
  }

  await User.create({
    name: 'Platform Admin',
    email: adminEmail,
    passwordHash: await hashPassword(adminPassword),
    role: 'admin',
    isCreatorEnrolled: true,
    creatorStatus: 'approved',
  }).catch((err) => {
    if (err?.code !== 11000) throw err; // another instance just created it
  });
  logger.info('Admin account created. ADMIN_PASSWORD can now be removed from the environment.');
}

import bcrypt from 'bcryptjs';
import { User } from './models/User.js';
import { Series } from './models/Series.js';
import { Episode } from './models/Episode.js';
import { AdConfig } from './models/AdConfig.js';
import { SiteSettings } from './models/SiteSettings.js';
import { PolicyDocument } from './models/PolicyDocument.js';
import { OfferCampaign } from './models/OfferCampaign.js';
import { PayoutRequest } from './models/PayoutRequest.js';
import { AnalyticsEvent } from './models/AnalyticsEvent.js';
import { AdvertiserAccount } from './models/AdvertiserAccount.js';
import { ReelItem } from './models/ReelItem.js';
import { PromptPack } from './models/PromptPack.js';

// Public domain / sample creative-commons MP4s for instant MVP playback
const SAMPLE_VIDEO_1 = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4';
const SAMPLE_VIDEO_2 = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4';
const SAMPLE_VIDEO_3 = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoy.mp4';

export async function seedDatabaseIfEmpty() {
  const existingUsers = await User.countDocuments();
  if (existingUsers > 0) return;

  const passwordHash = await bcrypt.hash('Demo@1234', 10);

  const [admin, creator1, creator2, viewer, advertiser] = await User.create([
    {
      name: 'Platform Admin',
      email: 'admin@storyloom.in',
      passwordHash,
      role: 'admin',
      isCreatorEnrolled: true,
      creatorStatus: 'approved',
    },
    {
      name: 'Aarav Mehta',
      email: 'creator@storyloom.in',
      passwordHash,
      role: 'creator',
      isCreatorEnrolled: true,
      creatorStatus: 'approved',
      creatorChannelName: 'Mehta AI Studios',
      creatorBio: 'Crafting grounded Indian folklore and mystery dramas using generative video tools.',
    },
    {
      name: 'Neha Kapoor',
      email: 'neha@storyloom.in',
      passwordHash,
      role: 'creator',
      isCreatorEnrolled: true,
      creatorStatus: 'pending',
      creatorChannelName: 'KathaFrame Collective',
      creatorBio: 'Short-form slice-of-life and documentary AI webseries.',
    },
    {
      name: 'Rohan Sharma',
      email: 'viewer@storyloom.in',
      passwordHash,
      role: 'viewer',
      creatorStatus: 'none',
    },
    {
      name: 'Vikram Agarwal',
      email: 'advertiser@storyloom.in',
      passwordHash,
      role: 'viewer',
      isAdvertiserEnrolled: true,
      creatorStatus: 'none',
    },
  ]);

  await AdvertiserAccount.create({
    ownerUserId: advertiser._id,
    businessName: 'Jaipur Chai House',
    businessCategory: 'Cafe & Local Retail',
    city: 'Jaipur',
    walletBalanceMinor: 49900, // ₹499.00 ready to test
    totalDepositedMinor: 49900,
  });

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

  const seriesList = await Series.create([
    {
      title: 'The Monsoon Postman',
      slug: 'the-monsoon-postman',
      synopsis:
        'In a quiet Konkan coastal town, a retired postman discovers undelivered letters from 1994 that begin predicting tomorrow’s events.',
      genre: 'Mystery',
      language: 'Hindi / English',
      aiToolUsed: 'Runway + ElevenLabs',
      coverUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=900&q=80',
      tags: ['Mystery', 'Coastal', 'Slow Burn'],
      creatorId: creator1._id,
      status: 'approved',
      featured: true,
      totalViews: 18420,
    },
    {
      title: 'Jaipur Clockwork',
      slug: 'jaipur-clockwork',
      synopsis:
        'A young horologist restores an antique astronomical timepiece in Old Jaipur, uncovering a century-old guild of timekeepers.',
      genre: 'Drama',
      language: 'Hindi',
      aiToolUsed: 'Kling + Suno',
      coverUrl: 'https://images.unsplash.com/photo-1599661046289-e31897846e41?auto=format&fit=crop&w=900&q=80',
      tags: ['Heritage', 'Drama', 'Artisan'],
      creatorId: creator1._id,
      status: 'approved',
      featured: true,
      totalViews: 12310,
    },
    {
      title: 'Banyan & Banyan',
      slug: 'banyan-and-banyan',
      synopsis:
        'Two estranged siblings inherit a century-old tea estate in Darjeeling and must rebuild it before the winter auction.',
      genre: 'Folklore',
      language: 'English / Bengali',
      aiToolUsed: 'Sora + Midjourney',
      coverUrl: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=900&q=80',
      tags: ['Family', 'Hills', 'Drama'],
      creatorId: creator1._id,
      status: 'approved',
      featured: false,
      totalViews: 8940,
    },
    {
      title: 'Station 14: Night Shift',
      slug: 'station-14-night-shift',
      synopsis:
        'An atmospheric anthology following commuters who cross paths at a quiet suburban railway platform after midnight.',
      genre: 'Thriller',
      language: 'Hindi',
      aiToolUsed: 'Luma Dream Machine',
      coverUrl: 'https://images.unsplash.com/photo-1474487548417-781cb71495f3?auto=format&fit=crop&w=900&q=80',
      tags: ['Anthology', 'Thriller'],
      creatorId: creator2._id,
      status: 'pending',
      featured: false,
      totalViews: 0,
    },
  ]);

  const [s1, s2, s3, s4] = seriesList;

  await Episode.create([
    {
      seriesId: s1._id,
      episodeNumber: 1,
      title: 'The Brass Box at Platform 2',
      description: 'Harish opens the forgotten postal trunk before the first June rain.',
      videoUrl: SAMPLE_VIDEO_1,
      durationSec: 95,
      accessType: 'free',
      views: 9200,
    },
    {
      seriesId: s1._id,
      episodeNumber: 2,
      title: 'Ink That Dries Twice',
      description: 'The first letter bears today’s date and a familiar signature.',
      videoUrl: SAMPLE_VIDEO_2,
      durationSec: 110,
      accessType: 'ad_locked',
      views: 5400,
      adUnlocks: 2150,
    },
    {
      seriesId: s1._id,
      episodeNumber: 3,
      title: 'The Lighthouse Keeper’s Reply',
      description: 'A bicycle ride up the cliff reveals who posted the 1994 parcel.',
      videoUrl: SAMPLE_VIDEO_3,
      durationSec: 125,
      accessType: 'timer_locked',
      timerHours: 2,
      views: 3820,
      adUnlocks: 1410,
    },
    {
      seriesId: s2._id,
      episodeNumber: 1,
      title: 'The Missing Escapement',
      description: 'Meera inspects the brass gearwork inside the Hawa Mahal bazaar.',
      videoUrl: SAMPLE_VIDEO_2,
      durationSec: 105,
      accessType: 'free',
      views: 7400,
    },
    {
      seriesId: s2._id,
      episodeNumber: 2,
      title: 'Twelve Chimes at Noon',
      description: 'An unexpected visitor offers double the shop’s value for the clock.',
      videoUrl: SAMPLE_VIDEO_1,
      durationSec: 118,
      accessType: 'ad_locked',
      views: 4910,
      adUnlocks: 1840,
    },
    {
      seriesId: s3._id,
      episodeNumber: 1,
      title: 'First Flush',
      description: 'Morning mist over the ridge as the estate ledger is opened.',
      videoUrl: SAMPLE_VIDEO_3,
      durationSec: 90,
      accessType: 'free',
      views: 5200,
    },
    {
      seriesId: s3._id,
      episodeNumber: 2,
      title: 'The Old Ledger',
      description: 'Hidden debts and an old promise come to light.',
      videoUrl: SAMPLE_VIDEO_1,
      durationSec: 102,
      accessType: 'ad_locked',
      views: 3740,
      adUnlocks: 1200,
    },
    {
      seriesId: s4._id,
      episodeNumber: 1,
      title: 'Last Local to Thane',
      description: 'A briefcase left on a wooden bench starts a chain of phone calls.',
      videoUrl: SAMPLE_VIDEO_2,
      durationSec: 88,
      accessType: 'free',
      views: 0,
    },
  ]);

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

  await OfferCampaign.create([
    {
      code: 'LAUNCH85',
      title: 'Launch Bonus: 85% Creator Share',
      offerType: 'creator_bonus_pct',
      value: 85,
      maxRedemptions: 200,
      redemptionCount: 18,
      isActive: true,
    },
    {
      code: 'BINGEFREE1',
      title: 'Weekend Bonus Episode Pass',
      offerType: 'free_pass',
      value: 1,
      maxRedemptions: 1000,
      redemptionCount: 142,
      isActive: true,
    },
  ]);

  await PayoutRequest.create({
    creatorId: creator1._id,
    amountUsd: 64.5,
    status: 'pending',
    paymentMethod: 'UPI / Bank Transfer',
    adminNote: 'First creator payout request for Mehta AI Studios',
  });

  await AnalyticsEvent.create([
    { eventType: 'page_visit', sessionId: 's-1', path: '/', aspectRatio: '16:9' },
    { eventType: 'page_visit', sessionId: 's-2', path: '/browse', aspectRatio: '16:9' },
    { eventType: 'page_visit', sessionId: 's-3', path: '/series/the-monsoon-postman', aspectRatio: '16:9' },
    { eventType: 'signup', userId: viewer._id, sessionId: 's-1', path: '/auth' },
    { eventType: 'creator_enroll', userId: creator1._id, sessionId: 's-4', path: '/creator' },
    { eventType: 'video_view', userId: viewer._id, seriesId: s1._id, aspectRatio: '16:9', path: '/series/the-monsoon-postman' },
    { eventType: 'ad_unlock', userId: viewer._id, seriesId: s1._id, aspectRatio: '9:16', path: '/series/the-monsoon-postman' },
  ]);

  await ReelItem.create([
    {
      seriesId: s1._id,
      creatorId: creator1._id,
      title: 'The 1994 Letter With Today’s Date',
      caption: 'He opened a 30-year-old brass box at Platform 2… Watch Ep 1 free!',
      videoUrl: SAMPLE_VIDEO_1,
      posterUrl: s1.coverUrl,
      aspectRatio: '9:16',
      viewsCount: 14200,
      likesCount: 980,
      sharesCount: 310,
      commentsCount: 64,
    },
    {
      seriesId: s2._id,
      creatorId: creator1._id,
      title: 'Why Did Someone Offer 2x For a Broken Clock?',
      caption: 'Old Jaipur horology mystery. Made with Kling + Suno.',
      videoUrl: SAMPLE_VIDEO_2,
      posterUrl: s2.coverUrl,
      aspectRatio: '9:16',
      viewsCount: 9650,
      likesCount: 640,
      sharesCount: 195,
      commentsCount: 41,
    },
    {
      seriesId: s3._id,
      creatorId: creator1._id,
      title: 'Tea Estate Secrets in Darjeeling',
      caption: 'Two estranged siblings, one century-old estate.',
      videoUrl: SAMPLE_VIDEO_3,
      posterUrl: s3.coverUrl,
      aspectRatio: '9:16',
      viewsCount: 6120,
      likesCount: 420,
      sharesCount: 112,
      commentsCount: 28,
    },
  ]);

  await PromptPack.create({
    creatorId: creator1._id,
    seriesId: s2._id,
    title: 'Jaipur Clockwork — Complete Scene & Brass Lighting Prompt Pack',
    aiTools: ['Kling', 'Suno', 'Midjourney'],
    previewText:
      'Includes 12 scene prompts, locked watchmaker character seed, warm amber brass lighting LUTs, and Suno ticking-score cues.',
    fullPromptText:
      'Macro cinematic shot inside a heritage Old Jaipur horology workshop at golden hour, intricate brass pocket-watch escapement gears spinning in shallow depth of field, warm amber dust motes, anamorphic 35mm lens, slow push-in dolly motion --ar 16:9 --stylize 250',
    negativePrompt:
      'modern neon, plastic textures, warped fingers, extra gears floating, oversaturated HDR, stock photo look',
    characterSeed: 'horologist-aarav-seed-88412',
    cameraSettings: '{"lens":"35mm Anamorphic","motion":"Slow Push-In","aspectRatio":"16:9"}',
    audioCue: 'Ticking mechanical escapement at 92 BPM layered with soft sitar drone',
    priceMinor: 4900, // ₹49
  });

  console.log('[seed] Seeded admin, creators, viewer, 4 webseries, 8 episodes, CMS, offers, payouts, and analytics.');
  void admin;
  void viewer;
}

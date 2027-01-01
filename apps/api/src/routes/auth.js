import express from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { SignupRequest } from '../models/SignupRequest.js';
import { User } from '../models/User.js';
import { AdvertiserAccount } from '../models/AdvertiserAccount.js';
import { UnlockRecord } from '../models/UnlockRecord.js';
import { AnalyticsEvent } from '../models/AnalyticsEvent.js';
import {
  clearSessionCookie,
  requireAuth,
  setSessionCookie,
  signToken,
  signUploadToken,
} from '../middleware/auth.js';
import { env } from '../config/env.js';
import { enqueue } from '../jobs/queue.js';
import { isEmailConfigured } from '../lib/email.js';
import { checkPassword, hashPassword } from '../lib/passwords.js';
import { fail } from '../lib/fail.js';
import { newCreatorStatus, takeDownCreator } from '../services/approvals.js';

const router = express.Router();
const MAX_CODE_TRIES = 5;
const CODE_MS = 10 * 60 * 1000;
const RESEND_WAIT_MS = 60 * 1000;
const MAX_CODES_PER_HOUR = 5;

const hashCode = (email, code) =>
  crypto.createHmac('sha256', env.jwtSecret).update(`${email}:${code}`).digest('hex');

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name (at least 2 letters)').max(80),
  email: z.string().email(),
  password: z.string().min(8, 'Use at least 8 characters for the password').max(100),
  role: z.enum(['viewer', 'creator']).optional().default('viewer'),
  creatorChannelName: z.string().max(80).optional().default(''),
  creatorBio: z.string().max(400).optional().default(''),
});

const newCode = () => String(crypto.randomInt(100000, 1000000));
// Addresses in SIGNUP_TEST_EMAILS get a fixed code, for sign-up only: password resets never use
// it, and neither does the admin's address.
const TEST_CODE = '123456';
const isTestSignup = (email) => email !== env.adminEmail && env.signupTestEmails.includes(email);
const signupCode = (email) => (isTestSignup(email) ? TEST_CODE : newCode());
// The sign-up id is part of the hash, so a code works only for the sign-up it was sent for.
const hashSignupCode = (signupId, code) => hashCode(`signup:${signupId}`, code);

async function codesSentLastHour(email) {
  const requests = await SignupRequest.find({
    email,
    createdAt: { $gt: new Date(Date.now() - 60 * 60 * 1000) },
  })
    .select('sentCount')
    .lean();
  return requests.reduce((total, r) => total + r.sentCount, 0);
}

async function sendSignupCode(email, code) {
  if (isTestSignup(email) || !(await isEmailConfigured())) return;
  await enqueue('email.send', {
    to: email,
    subject: `${code} is your StoryLoom sign-up code`,
    text: `Your StoryLoom sign-up code is ${code}. It works for 10 minutes.\n\nIf you didn't try to sign up, ignore this email. No account will be made.`,
  });
}

const signupAnswer = (signupId, code) => ({
  verificationRequired: true,
  signupId,
  resendAfterSeconds: RESEND_WAIT_MS / 1000,
  ...(!env.isProd ? { devOtp: code } : {}),
});

const TOO_MANY_CODES = 'Too many codes were sent to this email. Please try again in an hour.';

// Step 1: keeps the details and emails a code. No account exists until /register/verify.
router.post('/register', async (req, res) => {
  try {
    const data = registerSchema.parse(req.body);
    const email = data.email.toLowerCase();
    if (env.isProd && !isTestSignup(email) && !(await isEmailConfigured())) {
      return res
        .status(503)
        .json({ error: 'New sign-ups are not open yet. Please try again later.' });
    }
    if (await User.exists({ email })) {
      return res.status(409).json({ error: 'Email already registered' });
    }
    if ((await codesSentLastHour(email)) >= MAX_CODES_PER_HOUR) {
      return res.status(429).json({ error: TOO_MANY_CODES });
    }

    const isCreatorRequest = data.role === 'creator';
    const signupId = crypto.randomBytes(24).toString('hex');
    const code = signupCode(email);
    await SignupRequest.create({
      _id: signupId,
      email,
      account: {
        name: data.name,
        passwordHash: await hashPassword(data.password),
        role: isCreatorRequest ? 'creator' : 'viewer',
        isCreatorEnrolled: isCreatorRequest,
        creatorStatus: isCreatorRequest ? await newCreatorStatus() : 'none',
        creatorChannelName: data.creatorChannelName || `${data.name} Studios`,
        creatorBio: data.creatorBio,
      },
      codeHash: hashSignupCode(signupId, code),
      codeExpiresAt: new Date(Date.now() + CODE_MS),
      lastSentAt: new Date(),
    });
    await sendSignupCode(email, code);
    return res.status(202).json(signupAnswer(signupId, code));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ error: err.issues[0]?.message || 'Invalid input' });
    }
    return fail(res, err, 'Registration failed');
  }
});

router.post('/register/resend', async (req, res) => {
  try {
    const signupId = String(req.body?.signupId || '');
    const pending = await SignupRequest.findById(signupId).lean();
    if (!pending) {
      return res.status(400).json({ error: 'This sign-up has expired. Please start again.' });
    }
    if ((await codesSentLastHour(pending.email)) >= MAX_CODES_PER_HOUR) {
      return res.status(429).json({ error: TOO_MANY_CODES });
    }
    const code = signupCode(pending.email);
    const updated = await SignupRequest.findOneAndUpdate(
      { _id: signupId, lastSentAt: { $lte: new Date(Date.now() - RESEND_WAIT_MS) } },
      {
        $set: {
          codeHash: hashSignupCode(signupId, code),
          codeExpiresAt: new Date(Date.now() + CODE_MS),
          lastSentAt: new Date(),
          attempts: 0,
        },
        $inc: { sentCount: 1 },
      }
    );
    if (!updated) {
      return res.status(429).json({ error: 'Please wait a minute before asking for another code.' });
    }
    await sendSignupCode(pending.email, code);
    return res.json(signupAnswer(signupId, code));
  } catch (err) {
    return fail(res, err, 'Could not send a new code');
  }
});

// Step 2: the right code makes the account and signs the person in.
router.post('/register/verify', async (req, res) => {
  try {
    const signupId = String(req.body?.signupId || '');
    const code = String(req.body?.otp || '').trim();
    // Count the try before checking the code, so many guesses at once can't pass the limit.
    const pending = await SignupRequest.findOneAndUpdate(
      {
        _id: signupId,
        codeExpiresAt: { $gt: new Date() },
        attempts: { $lt: MAX_CODE_TRIES },
      },
      { $inc: { attempts: 1 } },
      { returnDocument: 'after' }
    ).lean();
    if (!pending || pending.codeHash !== hashSignupCode(signupId, code)) {
      return res.status(400).json({ error: 'Invalid or expired verification code' });
    }

    const user = await User.create({ ...pending.account, email: pending.email });
    await SignupRequest.deleteMany({ email: pending.email });
    return res.status(201).json({
      token: signToken(user),
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isCreatorEnrolled: user.isCreatorEnrolled,
        creatorStatus: user.creatorStatus,
        creatorChannelName: user.creatorChannelName,
        dailyPassLastUsedAt: user.dailyPassLastUsedAt,
      },
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: 'Email already registered' });
    }
    return fail(res, err, 'Registration failed');
  }
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(200),
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const user = await User.findOne({ email }).select('+passwordHash');
    const { ok, needsRehash } = await checkPassword(password, user?.passwordHash);
    if (!ok || !user.isActive) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    if (needsRehash) {
      await User.updateOne(
        { _id: user._id, passwordHash: user.passwordHash },
        { $set: { passwordHash: await hashPassword(password) } }
      );
    }
    const token = signToken(user);
    const adv = await AdvertiserAccount.findOne({ ownerUserId: user._id })
      .select('businessName')
      .lean();
    return res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isCreatorEnrolled: user.isCreatorEnrolled || user.role === 'creator' || user.role === 'admin',
        isAdvertiserEnrolled: Boolean(user.isAdvertiserEnrolled || adv),
        advertiserBusinessName: adv?.businessName || '',
        creatorStatus: user.creatorStatus,
        creatorChannelName: user.creatorChannelName,
        dailyPassLastUsedAt: user.dailyPassLastUsedAt,
        bookmarks: user.bookmarks,
      },
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ error: 'Valid email and password required' });
    }
    return fail(res, err, 'Login failed');
  }
});

// Websites call this right after signing in: it moves the session into a cookie that
// scripts on the page can't read. Mobile apps keep using the token itself.
router.post('/session', requireAuth, (req, res) => {
  setSessionCookie(res, signToken(req.user));
  return res.json({ ok: true });
});

router.delete('/session', (_req, res) => {
  clearSessionCookie(res);
  return res.json({ ok: true });
});

router.post('/upload-token', requireAuth, (req, res) =>
  res.json({ uploadToken: signUploadToken(req.user) })
);

router.get('/me', requireAuth, async (req, res) => {
  try {
    const [, unlocks, adv] = await Promise.all([
      req.user.populate([
        { path: 'continueWatching.seriesId', select: 'title slug coverUrl genre' },
        { path: 'bookmarks', select: 'title slug coverUrl genre aspectRatio' },
      ]),
      UnlockRecord.find({ userId: req.user._id })
        .populate('episodeId', 'title episodeNumber seasonNumber')
        .populate('seriesId', 'title slug')
        .sort({ unlockedAt: -1 })
        .limit(20)
        .lean(),
      AdvertiserAccount.findOne({ ownerUserId: req.user._id }).select('businessName').lean(),
    ]);

    return res.json({
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        isCreatorEnrolled:
          req.user.isCreatorEnrolled || req.user.role === 'creator' || req.user.role === 'admin',
        isAdvertiserEnrolled: Boolean(req.user.isAdvertiserEnrolled || adv),
        advertiserBusinessName: adv?.businessName || '',
        creatorStatus: req.user.creatorStatus,
        creatorChannelName: req.user.creatorChannelName,
        creatorBio: req.user.creatorBio,
        dailyPassLastUsedAt: req.user.dailyPassLastUsedAt,
        bookmarks: req.user.bookmarks || [],
        continueWatching: req.user.continueWatching || [],
        unlockedEpisodes: unlocks,
      },
    });
  } catch (err) {
    return fail(res, err, 'Could not load your account');
  }
});

router.patch('/me', requireAuth, async (req, res) => {
  try {
    const { name, creatorBio, creatorChannelName } = req.body || {};
    if (name && String(name).trim().length >= 2) {
      req.user.name = String(name).trim().slice(0, 80);
    }
    if (typeof creatorBio === 'string') {
      req.user.creatorBio = creatorBio.trim().slice(0, 400);
    }
    if (typeof creatorChannelName === 'string' && creatorChannelName.trim()) {
      req.user.creatorChannelName = creatorChannelName.trim().slice(0, 80);
    }
    await req.user.save();
    return res.json({
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        isCreatorEnrolled:
          req.user.isCreatorEnrolled || req.user.role === 'creator' || req.user.role === 'admin',
        creatorStatus: req.user.creatorStatus,
        creatorChannelName: req.user.creatorChannelName,
        creatorBio: req.user.creatorBio,
      },
    });
  } catch (err) {
    return fail(res, err, 'Could not update profile');
  }
});

router.post('/forgot-password', async (req, res) => {
  try {
    const email = String(req.body?.email || '').toLowerCase().trim();
    if (!email) return res.status(400).json({ error: 'Email is required' });
    if (env.isProd && !(await isEmailConfigured())) {
      return res.status(503).json({ error: 'Password reset by email is not available yet.' });
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const user = await User.findOneAndUpdate(
      { email, isActive: true },
      {
        $set: {
          resetOtpCode: hashCode(email, code),
          resetOtpExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
          resetOtpAttempts: 0,
        },
      }
    );
    if (user && (await isEmailConfigured())) {
      await enqueue('email.send', {
        to: email,
        subject: `${code} is your password reset code`,
        text: `Your password reset code is ${code}. It works for 15 minutes.\n\nIf you didn't ask for it, ignore this email. Your password stays the same.`,
      });
    }

    return res.json({
      ok: true,
      message: 'If an account exists, a 6-digit verification code has been sent.',
      ...(!env.isProd && user ? { devOtp: code } : {}),
    });
  } catch (err) {
    return fail(res, err, 'Could not process forgot-password request');
  }
});

router.post('/reset-password', async (req, res) => {
  try {
    const email = String(req.body?.email || '').toLowerCase().trim();
    const otp = String(req.body?.otp || '').trim();
    const newPassword = String(req.body?.newPassword || '');
    if (!email || !otp || newPassword.length < 8 || newPassword.length > 100) {
      return res
        .status(400)
        .json({ error: 'Email, 6-digit code, and a password of 8 to 100 characters are required' });
    }

    // Count the try before checking the code, so many guesses at once can't pass the limit.
    const user = await User.findOneAndUpdate(
      {
        email,
        isActive: true,
        resetOtpCode: { $ne: null },
        resetOtpExpiresAt: { $gt: new Date() },
        resetOtpAttempts: { $not: { $gte: MAX_CODE_TRIES } },
      },
      { $inc: { resetOtpAttempts: 1 } },
      { returnDocument: 'after' }
    );
    if (!user || user.resetOtpCode !== hashCode(email, otp)) {
      return res.status(400).json({ error: 'Invalid or expired verification code' });
    }

    user.passwordHash = await hashPassword(newPassword);
    user.resetOtpCode = null;
    user.resetOtpExpiresAt = null;
    // Whole seconds, because that is how session tokens store their time.
    user.passwordChangedAt = new Date(Math.floor(Date.now() / 1000) * 1000);
    await user.save();

    const token = signToken(user);
    return res.json({
      ok: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isCreatorEnrolled:
          user.isCreatorEnrolled || user.role === 'creator' || user.role === 'admin',
        creatorStatus: user.creatorStatus,
        creatorChannelName: user.creatorChannelName,
      },
    });
  } catch (err) {
    return fail(res, err, 'Could not reset password');
  }
});

router.post('/apply-creator', requireAuth, async (req, res) => {
  try {
    const { channelName, bio, primaryGenre, preferredAiTools, acceptedTerms } = req.body || {};
    if (acceptedTerms === false) {
      return res.status(400).json({ error: 'Please accept the Creator Guidelines to enroll.' });
    }
    // An admin or an approved creator must not lose that by applying again.
    if (req.user.role !== 'admin') {
      req.user.role = 'creator';
      req.user.creatorStatus = await newCreatorStatus(req.user.creatorStatus);
    }
    req.user.isCreatorEnrolled = true;
    req.user.creatorTermsAcceptedAt = new Date();
    if (channelName) req.user.creatorChannelName = String(channelName).slice(0, 80);
    if (bio) req.user.creatorBio = String(bio).slice(0, 400);
    if (primaryGenre) req.user.primaryGenre = String(primaryGenre).slice(0, 40);
    if (Array.isArray(preferredAiTools)) {
      req.user.preferredAiTools = preferredAiTools.map((t) => String(t).slice(0, 40));
    }
    await req.user.save();
    const token = signToken(req.user);
    return res.json({
      token,
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        isCreatorEnrolled: true,
        isAdvertiserEnrolled: Boolean(req.user.isAdvertiserEnrolled),
        creatorStatus: req.user.creatorStatus,
        creatorChannelName: req.user.creatorChannelName,
      },
    });
  } catch (err) {
    return fail(res, err, 'Could not submit creator application');
  }
});

// Self-service GDPR / DPDP Act / App Store & Play Store data export
router.get('/me/export', requireAuth, async (req, res) => {
  try {
    const unlocks = await UnlockRecord.find({ userId: req.user._id }).lean();
    return res.json({
      exportedAt: new Date().toISOString(),
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        creatorStatus: req.user.creatorStatus,
        creatorChannelName: req.user.creatorChannelName,
        creatorBio: req.user.creatorBio,
        isCreatorEnrolled: req.user.isCreatorEnrolled,
        coinBalance: req.user.coinBalance,
        viewerPoints: req.user.viewerPoints,
        bookmarks: req.user.bookmarks,
        continueWatching: req.user.continueWatching,
        createdAt: req.user.createdAt,
      },
      unlocks,
    });
  } catch (err) {
    return fail(res, err, 'Could not export account data');
  }
});

// Self-service GDPR / DPDP Act / App Store & Play Store account deletion
router.delete('/me', requireAuth, async (req, res) => {
  try {
    const userId = req.user._id;
    // First, so nothing of theirs is still on sale once the account is gone.
    await takeDownCreator(userId);
    await Promise.all([
      UnlockRecord.deleteMany({ userId }),
      AnalyticsEvent.deleteMany({ userId }),
      User.deleteOne({ _id: userId }),
    ]);
    clearSessionCookie(res);
    return res.json({ ok: true, deleted: true });
  } catch (err) {
    return fail(res, err, 'Could not delete account');
  }
});

export default router;

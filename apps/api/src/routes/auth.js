import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/User.js';
import { UnlockRecord } from '../models/UnlockRecord.js';
import { AnalyticsEvent } from '../models/AnalyticsEvent.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = express.Router();

const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(6).max(100),
  role: z.enum(['viewer', 'creator']).optional().default('viewer'),
  creatorChannelName: z.string().max(80).optional().default(''),
  creatorBio: z.string().max(400).optional().default(''),
});

router.post('/register', async (req, res) => {
  try {
    const data = registerSchema.parse(req.body);
    const existing = await User.findOne({ email: data.email });
    if (existing) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const isCreatorRequest = data.role === 'creator';

    const user = await User.create({
      name: data.name,
      email: data.email,
      passwordHash,
      role: isCreatorRequest ? 'creator' : 'viewer',
      isCreatorEnrolled: isCreatorRequest,
      creatorStatus: isCreatorRequest ? 'pending' : 'none',
      creatorChannelName: data.creatorChannelName || `${data.name} Studios`,
      creatorBio: data.creatorBio,
    });

    const token = signToken(user);
    return res.status(201).json({
      token,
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
    if (err instanceof z.ZodError) {
      return res.status(400).json({ error: err.errors[0]?.message || 'Invalid input' });
    }
    return res.status(500).json({ error: 'Registration failed' });
  }
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const user = await User.findOne({ email });
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const token = signToken(user);
    return res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isCreatorEnrolled: user.isCreatorEnrolled || user.role === 'creator' || user.role === 'admin',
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
    return res.status(500).json({ error: 'Login failed' });
  }
});

router.get('/me', requireAuth, async (req, res) => {
  await req.user.populate('continueWatching.seriesId', 'title slug coverUrl genre');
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
      dailyPassLastUsedAt: req.user.dailyPassLastUsedAt,
      bookmarks: req.user.bookmarks,
      continueWatching: req.user.continueWatching || [],
    },
  });
});

router.post('/apply-creator', requireAuth, async (req, res) => {
  try {
    const { channelName, bio, primaryGenre, preferredAiTools, acceptedTerms } = req.body || {};
    if (acceptedTerms === false) {
      return res.status(400).json({ error: 'Please accept the Creator Guidelines to enroll.' });
    }
    req.user.role = 'creator';
    req.user.isCreatorEnrolled = true;
    req.user.creatorStatus = 'pending';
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
        creatorStatus: req.user.creatorStatus,
        creatorChannelName: req.user.creatorChannelName,
      },
    });
  } catch {
    return res.status(500).json({ error: 'Could not submit creator application' });
  }
});

// Self-service GDPR / DPDP Act / App Store & Play Store data export
router.get('/me/export', requireAuth, async (req, res) => {
  try {
    const unlocks = await UnlockRecord.find({ userId: req.user._id }).lean();
    return res.json({
      exportedAt: new Date().toISOString(),
      user: req.user,
      unlocks,
    });
  } catch {
    return res.status(500).json({ error: 'Could not export account data' });
  }
});

// Self-service GDPR / DPDP Act / App Store & Play Store account deletion
router.delete('/me', requireAuth, async (req, res) => {
  try {
    const userId = req.user._id;
    await Promise.all([
      UnlockRecord.deleteMany({ userId }),
      AnalyticsEvent.deleteMany({ userId }),
      User.deleteOne({ _id: userId }),
    ]);
    return res.json({ ok: true, deleted: true });
  } catch {
    return res.status(500).json({ error: 'Could not delete account' });
  }
});

export default router;

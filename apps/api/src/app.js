import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { UPLOADS_ROOT } from './middleware/upload.js';
import { SAMPLES_ROOT } from './sampleVideos.js';
import { isRemoteStorage, signedMediaUrl } from './storage.js';
import authRoutes from './routes/auth.js';
import seriesRoutes from './routes/series.js';
import episodeRoutes from './routes/episodes.js';
import unlockRoutes from './routes/unlocks.js';
import referralRoutes from './routes/referrals.js';
import adsRoutes from './routes/ads.js';
import paymentsRoutes from './routes/payments.js';
import reelsRoutes from './routes/reels.js';
import rewardsRoutes from './routes/rewards.js';
import promptsRoutes from './routes/prompts.js';
import earningsRoutes from './routes/earnings.js';
import adminRoutes from './routes/admin.js';
import publicRoutes from './routes/public.js';

export function createApp() {
  const app = express();

  // The host's proxy sits in front of the API. Without this every visitor shares one
  // IP address, and so one rate limit.
  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        if (env.clientOrigins.includes(origin)) {
          return cb(null, true);
        }
        if (
          !env.isProd &&
          /^http:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$/.test(
            origin
          )
        ) {
          return cb(null, true);
        }
        return cb(new Error('CORS origin not allowed'));
      },
      credentials: true,
    })
  );
  app.use(
    express.json({
      limit: '5mb',
      // Razorpay signs the exact bytes it sends, so keep them for its webhook.
      verify: (req, _res, buf) => {
        if (req.originalUrl.startsWith('/api/payments/razorpay/webhook')) req.rawBody = buf;
      },
    })
  );
  app.use(
    '/api',
    rateLimit({
      windowMs: 60 * 1000,
      max: 240,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  app.use('/samples', express.static(SAMPLES_ROOT, { maxAge: '7d' }));
  // R2 goes first: a new upload also sits on local disk for a moment, and reading that
  // copy while it is being deleted would fail. Covers and ad creatives are public. Videos are left
  // out on purpose: the episode routes give their links only to viewers who may watch.
  app.get('/uploads/:folder(covers|ads)/:filename', async (req, res, next) => {
    if (!isRemoteStorage()) return next();
    try {
      const url = await signedMediaUrl(req.params.folder, req.params.filename);
      return res.set('Cache-Control', 'public, max-age=3600').redirect(302, url);
    } catch (err) {
      return next(err);
    }
  });

  app.use('/uploads', express.static(UPLOADS_ROOT, { maxAge: '7d' }));

  app.get('/api/health', (_req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(dbReady ? 200 : 503).json({
      ok: dbReady,
      service: 'storyloom-api',
      dbState: mongoose.connection.readyState,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/series', seriesRoutes);
  app.use('/api/episodes', episodeRoutes);
  app.use('/api/unlocks', unlockRoutes);
  app.use('/api/referrals', referralRoutes);
  app.use('/api/ads', adsRoutes);
  app.use('/api/payments', paymentsRoutes);
  app.use('/api/reels', reelsRoutes);
  app.use('/api/rewards', rewardsRoutes);
  app.use('/api/prompts', promptsRoutes);
  app.use('/api/earnings', earningsRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/public', publicRoutes);

  app.use((err, _req, res, _next) => {
    console.error('[api error]', err);
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'Uploaded file exceeds maximum allowed size' });
    }
    if (err.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid resource ID' });
    }
    const status = err.status || 500;
    const message =
      env.isProd && status === 500 ? 'Internal server error' : err.message || 'Internal server error';
    return res.status(status).json({ error: message });
  });

  return app;
}

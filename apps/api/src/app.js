import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import mongoose from 'mongoose';
import pinoHttp from 'pino-http';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { mailPublicKey } from './lib/mailKey.js';
import { measureRequests } from './lib/metrics.js';
import { blockQueryOperators, createLimiters } from './middleware/security.js';
import { requestTimeout } from './middleware/timeout.js';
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
import refundRoutes from './routes/refunds.js';
import adminRoutes from './routes/admin.js';
import publicRoutes from './routes/public.js';

export function createApp() {
  const app = express();

  // The host's proxy sits in front of the API. Without this every visitor shares one
  // IP address, and so one rate limit.
  app.set('trust proxy', 1);
  // Plain ?key=value only, so an address can't carry a nested database operator.
  app.set('query parser', 'simple');

  app.use(measureRequests);
  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const given = String(req.headers['x-request-id'] || '');
        const id = /^[\w-]{8,80}$/.test(given) ? given : crypto.randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },
      autoLogging: { ignore: (req) => /^\/api\/(health|live)/.test(req.url) },
      customLogLevel: (_req, res, err) =>
        err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
      customProps: (req) => ({ userId: req.user ? String(req.user._id) : undefined }),
      serializers: {
        req: (req) => ({ id: req.id, method: req.method, url: String(req.url).split('?')[0] }),
        res: (res) => ({ statusCode: res.statusCode }),
      },
    })
  );
  app.use(requestTimeout());
  // Brotli when the browser accepts it, else gzip. Level 4 is fast enough for live answers.
  app.use(
    compression({
      threshold: 1024,
      brotli: { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } },
    })
  );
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
      limit: '1mb',
      // Razorpay signs the exact bytes it sends, so keep them for its webhook.
      verify: (req, _res, buf) => {
        if (req.originalUrl.startsWith('/api/payments/razorpay/webhook')) req.rawBody = buf;
      },
    })
  );
  // Before the rate limit: Railway's health check must never be refused.
  app.get('/api/live', (_req, res) => res.json({ ok: true, version: env.version }));
  app.get('/api/health', (_req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    const ok = dbReady && !app.locals.stopping;
    res.status(ok ? 200 : 503).json({
      ok,
      service: 'storyloom-api',
      version: env.version,
      dbState: mongoose.connection.readyState,
      timestamp: new Date().toISOString(),
    });
  });

  // The website checks with this that a request to send an email came from here.
  app.get('/api/mail-key', (_req, res) => res.json({ publicKey: mailPublicKey() }));

  const limiters = createLimiters();
  app.use('/api', limiters.general, blockQueryOperators);
  app.use(['/api/auth/login', '/api/auth/reset-password'], limiters.login);
  app.use(
    ['/api/auth/login', '/api/auth/register', '/api/auth/forgot-password', '/api/auth/reset-password'],
    limiters.accounts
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
  app.use('/api/refunds', refundRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/public', publicRoutes);

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    // multer: for example two files where one belongs
    if (err.name === 'MulterError') err.status = 400;
    const expected = err.status && err.status < 500;
    req.log[expected ? 'warn' : 'error']({ err }, 'request failed');
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'Uploaded file exceeds maximum allowed size' });
    }
    if (err.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid resource ID' });
    }
    const status = err.status || 500;
    if (status >= 500) {
      logger.error({ err, status }, 'Unhandled API error');
    }
    const message =
      env.isProd && status === 500 ? 'Internal server error' : err.message || 'Internal server error';
    return res.status(status).json({ error: message });
  });

  return app;
}

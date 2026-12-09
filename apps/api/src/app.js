import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { UPLOADS_ROOT } from './middleware/upload.js';
import authRoutes from './routes/auth.js';
import seriesRoutes from './routes/series.js';
import episodeRoutes from './routes/episodes.js';
import unlockRoutes from './routes/unlocks.js';
import adminRoutes from './routes/admin.js';
import publicRoutes from './routes/public.js';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        if (env.clientOrigins.includes(origin) || origin.startsWith('http://localhost:')) {
          return cb(null, true);
        }
        return cb(null, true); // Permissive for MVP mobile & staging origins
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '5mb' }));
  app.use(
    '/api',
    rateLimit({
      windowMs: 60 * 1000,
      max: 240,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  app.use('/uploads', express.static(UPLOADS_ROOT));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'storyloom-api', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/series', seriesRoutes);
  app.use('/api/episodes', episodeRoutes);
  app.use('/api/unlocks', unlockRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/public', publicRoutes);

  app.use((err, _req, res, _next) => {
    console.error('[api error]', err);
    res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
  });

  return app;
}

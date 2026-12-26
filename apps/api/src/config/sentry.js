// Sentry error tracking — graceful no-op when SENTRY_DSN is unset or @sentry/node not installed.
// To activate:
//   1. npm install --prefix apps/api @sentry/node
//   2. Set SENTRY_DSN in your .env / Render dashboard
import { env } from './env.js';
import { logger } from './logger.js';

let _Sentry = null;

export async function initSentry() {
  if (!env.sentryDsn) return;
  try {
    const mod = await import('@sentry/node');
    _Sentry = mod;
    _Sentry.init({
      dsn: env.sentryDsn,
      environment: env.isProd ? 'production' : 'development',
      release: process.env.npm_package_version,
      tracesSampleRate: env.isProd ? 0.05 : 0.0,
    });
    logger.info('[sentry] initialized');
  } catch {
    logger.warn('[sentry] @sentry/node not installed — run: npm install --prefix apps/api @sentry/node');
  }
}

export function captureException(err, context = {}) {
  if (_Sentry) {
    _Sentry.captureException(err, { extra: context });
  }
}

// Express error-handler middleware that reports to Sentry before passing to the next handler.
// Place BEFORE your global error handler in app.js.
export function sentryErrorHandler() {
  return (err, req, res, next) => {
    if (_Sentry && err && (err.status ?? 500) >= 500) {
      _Sentry.captureException(err, {
        extra: { method: req.method, url: req.originalUrl, userId: req.user?._id },
      });
    }
    next(err);
  };
}

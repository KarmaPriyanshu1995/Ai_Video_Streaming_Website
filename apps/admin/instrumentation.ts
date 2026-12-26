// Next.js Sentry instrumentation — activate by:
//   1. npm install --prefix apps/admin @sentry/nextjs
//   2. Set NEXT_PUBLIC_SENTRY_DSN in .env.local / deployment dashboard

export async function register() {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn) return;

  if (process.env.NEXT_RUNTIME === 'nodejs') {
    try {
      const Sentry = await import('@sentry/nextjs');
      Sentry.init({
        dsn,
        environment: process.env.NODE_ENV,
        tracesSampleRate: 0.0,
      });
    } catch {
      console.warn('[sentry] @sentry/nextjs not installed — run: npm install --prefix apps/admin @sentry/nextjs');
    }
  }
}

// Next.js Sentry instrumentation — activate by:
//   1. npm install --prefix apps/web @sentry/nextjs
//   2. Set NEXT_PUBLIC_SENTRY_DSN in Vercel / .env.local

export async function register() {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn) return;

  if (process.env.NEXT_RUNTIME === 'nodejs') {
    try {
      // @ts-expect-error optional peer dependency — install @sentry/nextjs to activate
      const Sentry = await import('@sentry/nextjs');
      Sentry.init({
        dsn,
        environment: process.env.NODE_ENV,
        tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.05 : 0.0,
      });
    } catch {
      // Sentry not installed — silent fallback
    }
  }
}

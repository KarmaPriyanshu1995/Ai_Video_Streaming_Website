import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { closeRedis } from './config/redis.js';
import { initSentry } from './config/sentry.js';
import { createApp } from './app.js';
import { startWorker, stopWorker } from './jobs/queue.js';
import { startSchedule, stopSchedule } from './jobs/schedule.js';
import { logger } from './lib/logger.js';
import { flushMetrics } from './lib/metrics.js';
import { seedDatabaseIfEmpty } from './seed.js';
import { replaceDeadSampleLinks } from './sampleVideos.js';
import { isUploadAvailable } from './storage.js';
import { disableDemoAccountsInProduction, ensureOwnerAdmin } from './setup.js';

const SHUTDOWN_MS = 25 * 1000;

process.on('unhandledRejection', (err) => logger.error({ err }, 'unhandled rejection'));

async function bootstrap() {
  await initSentry();
  await connectDatabase();
  await seedDatabaseIfEmpty();
  await disableDemoAccountsInProduction();
  await ensureOwnerAdmin();
  await replaceDeadSampleLinks();
  if (!isUploadAvailable()) {
    logger.warn('file uploads are off until the four R2_ settings are set');
  }
  const app = createApp();
  const server = app.listen(env.port, () => {
    logger.info({ port: env.port, version: env.version }, 'API is listening');
  });
  server.requestTimeout = 15 * 60 * 1000; // long enough for a 250 MB upload
  server.keepAliveTimeout = 65 * 1000; // longer than the load balancer keeps connections
  server.headersTimeout = 70 * 1000;

  startSchedule();
  if (env.runWorker) startWorker();

  // On a deploy the old instance finishes its open requests before it stops.
  let stopping = false;
  const shutdown = async (signal) => {
    if (stopping) return;
    stopping = true;
    app.locals.stopping = true;
    logger.info({ signal }, 'shutting down');
    setTimeout(() => process.exit(1), SHUTDOWN_MS).unref();
    stopSchedule();
    const closed = new Promise((resolve) => server.close(resolve));
    // A connection goes idle when its last answer is sent, and would otherwise stay open for
    // the whole keep-alive time, so keep closing them until none is left.
    server.closeIdleConnections();
    const closeIdle = setInterval(() => server.closeIdleConnections(), 100);
    await Promise.all([closed, stopWorker()]);
    clearInterval(closeIdle);
    await flushMetrics();
    await globalThis.stopTelemetry?.().catch(() => { });
    await closeRedis();
    await disconnectDatabase();
    process.exit(0);
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

bootstrap().catch((err) => {
  logger.fatal({ err }, 'startup failed');
  process.exit(1);
});

import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { initSentry } from './config/sentry.js';
import { createApp } from './app.js';
import { seedDatabaseIfEmpty } from './seed.js';

async function bootstrap() {
  await initSentry();
  await connectDatabase();
  await seedDatabaseIfEmpty();
  const app = createApp();
  app.listen(env.port, () => {
    logger.info({ port: env.port, env: env.isProd ? 'production' : 'development' }, 'StoryLoom API ready');
  });
}

bootstrap().catch((err) => {
  logger.fatal({ err }, 'Fatal startup error');
  process.exit(1);
});

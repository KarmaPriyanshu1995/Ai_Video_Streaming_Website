import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { seedDatabaseIfEmpty } from './seed.js';
import { disableDemoAccountsInProduction, ensureOwnerAdmin } from './setup.js';

async function bootstrap() {
  await connectDatabase();
  await seedDatabaseIfEmpty();
  await disableDemoAccountsInProduction();
  await ensureOwnerAdmin();
  const app = createApp();
  app.listen(env.port, () => {
    console.log(`[api] StoryLoom API listening on http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('[api] Fatal startup error:', err);
  process.exit(1);
});

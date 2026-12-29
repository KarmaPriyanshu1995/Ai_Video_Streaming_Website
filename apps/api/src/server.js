import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { seedDatabaseIfEmpty } from './seed.js';
import { replaceDeadSampleLinks } from './sampleVideos.js';
import { isUploadAvailable } from './storage.js';
import { disableDemoAccountsInProduction, ensureOwnerAdmin } from './setup.js';

async function bootstrap() {
  await connectDatabase();
  await seedDatabaseIfEmpty();
  await disableDemoAccountsInProduction();
  await ensureOwnerAdmin();
  await replaceDeadSampleLinks();
  if (!isUploadAvailable()) {
    console.warn('[storage] File uploads are off. Set the four R2_ settings, then restart.');
  }
  const app = createApp();
  app.listen(env.port, () => {
    console.log(`[api] StoryLoom API listening on http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('[api] Fatal startup error:', err);
  process.exit(1);
});

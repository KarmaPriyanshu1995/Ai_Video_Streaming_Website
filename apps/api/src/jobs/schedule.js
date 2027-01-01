import { env } from '../config/env.js';
import { isEmailConfigured } from '../lib/email.js';
import { logger } from '../lib/logger.js';
import { flushMetrics } from '../lib/metrics.js';
import { isRemoteStorage } from '../storage.js';
import { settleDueRefunds } from '../services/refunds.js';
import { enqueue } from './queue.js';

let timer = null;

export async function everyMinute() {
  const slow = await flushMetrics();
  if (slow && env.adminEmail && (await isEmailConfigured())) {
    await enqueue(
      'email.send',
      {
        to: env.adminEmail,
        subject: `The website is slow: p95 is ${slow.p95} ms`,
        text: `In the last minute, 5% of ${slow.count} requests took longer than ${slow.p95} ms. Open the Performance tab in the admin panel to see which pages are slow.`,
      },
      // One email in six hours is enough.
      { uniqueKey: `slow-alert:${Math.floor(Date.now() / (6 * 3600 * 1000))}` }
    );
  }
  await settleDueRefunds();
  // The first server awake on a new day (India time) makes that day's backup.
  if (isRemoteStorage()) {
    const day = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
    await enqueue('backup.daily', { day }, { uniqueKey: `backup:${day}` });
  }
}

export function startSchedule() {
  if (!isRemoteStorage()) logger.warn('daily backups are off until the four R2_ settings are set');
  const run = () => everyMinute().catch((err) => logger.error({ err: err.message }, 'scheduled work failed'));
  timer = setInterval(run, 60 * 1000);
  timer.unref();
  run();
}

export const stopSchedule = () => clearInterval(timer);

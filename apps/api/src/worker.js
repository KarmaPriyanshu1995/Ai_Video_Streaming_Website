// Runs only the background jobs. Use it as a second service when the site grows, and set
// RUN_WORKER=off on the API.
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { startWorker, stopWorker } from './jobs/queue.js';
import { startSchedule, stopSchedule } from './jobs/schedule.js';
import { logger } from './lib/logger.js';

await connectDatabase();
startSchedule();
startWorker();
logger.info('worker started');
// The worker's own timers don't keep the process alive, so this one does.
const keepAlive = setInterval(() => {}, 60 * 1000);

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, async () => {
    clearInterval(keepAlive);
    stopSchedule();
    await stopWorker();
    await disconnectDatabase();
    process.exit(0);
  });
}

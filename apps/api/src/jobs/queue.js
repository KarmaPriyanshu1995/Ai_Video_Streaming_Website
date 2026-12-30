import { Job } from '../models/Job.js';
import { logger } from '../lib/logger.js';
import { handlers } from './handlers.js';

// A job queue kept in MongoDB, so queued work survives restarts and several servers can
// share it. Each job is claimed by exactly one worker.
const POLL_MS = 5000;
const LOCK_MS = 10 * 60 * 1000;
const JOB_TIMEOUT_MS = 9 * 60 * 1000;

let running = false;
let timer = null;
let current = null;

// With a uniqueKey the job is added only once, however many servers ask for it.
export async function enqueue(type, payload = {}, { uniqueKey, delayMs = 0, maxAttempts = 5 } = {}) {
  if (!handlers[type]) throw new Error(`Unknown job type: ${type}`);
  try {
    const job = await Job.create({
      type,
      payload,
      maxAttempts,
      runAt: new Date(Date.now() + delayMs),
      ...(uniqueKey ? { uniqueKey } : {}),
    });
    if (running && !delayMs) schedule(0);
    return job;
  } catch (err) {
    if (err?.code === 11000) return null;
    throw err;
  }
}

function claim() {
  const now = new Date();
  return Job.findOneAndUpdate(
    {
      $or: [
        { status: 'queued', runAt: { $lte: now } },
        // The server that had this job died while working on it.
        { status: 'running', lockedUntil: { $lt: now } },
      ],
    },
    {
      $set: { status: 'running', lockedUntil: new Date(now.getTime() + LOCK_MS) },
      $inc: { attempts: 1 },
    },
    { sort: { runAt: 1 }, returnDocument: 'after' }
  ).lean();
}

export async function runNextJob() {
  const job = await claim();
  if (!job) return false;
  const startedAt = Date.now();
  const log = logger.child({ job: job.type, jobId: String(job._id), attempt: job.attempts });
  // Only the worker that still holds this attempt may record its result.
  const mine = { _id: job._id, attempts: job.attempts, status: 'running' };
  let timeout;
  try {
    if (job.attempts > job.maxAttempts) throw new Error(job.lastError || 'The worker stopped while running it');
    await Promise.race([
      handlers[job.type](job.payload || {}, job),
      new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error('Job timed out')), JOB_TIMEOUT_MS);
      }),
    ]);
    // Finished jobs don't need their data, which can hold an email address or a reset code.
    await Job.updateOne(mine, {
      $set: { status: 'done', finishedAt: new Date(), lockedUntil: null, payload: {}, lastError: '' },
    });
    log.info({ ms: Date.now() - startedAt }, 'job done');
  } catch (err) {
    const failed = job.attempts >= job.maxAttempts;
    await Job.updateOne(mine, {
      $set: {
        status: failed ? 'failed' : 'queued',
        lockedUntil: null,
        lastError: String(err.message).slice(0, 500),
        // 30 s, 1 min, 2 min, 4 min
        runAt: new Date(Date.now() + 30000 * 2 ** (job.attempts - 1)),
        ...(failed ? { finishedAt: new Date() } : {}),
      },
    });
    log[failed ? 'error' : 'warn']({ err: err.message, failed }, 'job did not finish');
  } finally {
    clearTimeout(timeout);
  }
  return true;
}

function schedule(ms) {
  clearTimeout(timer);
  if (!running) return;
  timer = setTimeout(tick, ms);
  timer.unref();
}

function tick() {
  if (current) return;
  let worked = false;
  current = runNextJob()
    .then((found) => {
      worked = found;
    })
    .catch((err) => logger.error({ err: err.message }, 'job worker error'))
    .finally(() => {
      current = null;
      schedule(worked ? 0 : POLL_MS);
    });
}

export function startWorker() {
  if (running) return;
  running = true;
  schedule(0);
}

export async function stopWorker() {
  running = false;
  clearTimeout(timer);
  await current;
}

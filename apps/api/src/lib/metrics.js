import { MetricHour } from '../models/MetricHour.js';
import { logger } from './logger.js';

// Upper limits in milliseconds. The last bucket holds everything slower.
export const BUCKETS = [10, 25, 50, 100, 200, 300, 500, 800, 1200, 2000, 3000, 5000, 10000, 30000];
export const SLOW_P95_MS = 1000;
const MIN_REQUESTS_FOR_ALERT = 20;
const HOUR_MS = 3600 * 1000;

let pending = new Map();

export function record(route, ms, isError) {
  const row = pending.get(route) || { count: 0, errorCount: 0, buckets: new Array(BUCKETS.length + 1).fill(0) };
  const index = BUCKETS.findIndex((limit) => ms <= limit);
  row.buckets[index === -1 ? BUCKETS.length : index] += 1;
  row.count += 1;
  if (isError) row.errorCount += 1;
  pending.set(route, row);
}

export function percentile(buckets, share) {
  const total = buckets.reduce((sum, n) => sum + n, 0);
  if (!total) return 0;
  const target = total * share;
  let seen = 0;
  for (let i = 0; i < buckets.length; i += 1) {
    if (seen + buckets[i] >= target) {
      if (i === BUCKETS.length) return BUCKETS[BUCKETS.length - 1];
      const from = i === 0 ? 0 : BUCKETS[i - 1];
      return Math.round(from + ((target - seen) / buckets[i]) * (BUCKETS[i] - from));
    }
    seen += buckets[i];
  }
  return BUCKETS[BUCKETS.length - 1];
}

const addBuckets = (a, b) => a.map((n, i) => n + (b[i] || 0));
const emptyBuckets = () => new Array(BUCKETS.length + 1).fill(0);

export function measureRequests(req, res, next) {
  const startedAt = process.hrtime.bigint();
  res.once('finish', () => {
    // The pattern ("/api/series/:idOrSlug"), never the address, so rows stay few.
    const pattern = req.route ? `${req.baseUrl}${req.route.path === '/' ? '' : req.route.path}` : 'other';
    if (pattern === '/api/health' || pattern === '/api/live') return;
    // An upload's time depends on the sender's connection, not on this server.
    if (req.is('multipart/form-data')) return;
    record(`${req.method} ${pattern}`, Number(process.hrtime.bigint() - startedAt) / 1e6, res.statusCode >= 500);
  });
  next();
}

// Called once a minute. Returns this minute's p95 when it is too slow.
export async function flushMetrics() {
  if (!pending.size) return null;
  const batch = pending;
  pending = new Map();
  const hour = new Date(Math.floor(Date.now() / HOUR_MS) * HOUR_MS);
  try {
    await MetricHour.bulkWrite(
      [...batch].map(([route, row]) => ({
        updateOne: {
          filter: { hour, route },
          update: [
            {
              $set: {
                count: { $add: [{ $ifNull: ['$count', 0] }, row.count] },
                errorCount: { $add: [{ $ifNull: ['$errorCount', 0] }, row.errorCount] },
                buckets: row.buckets.map((n, i) => ({
                  $add: [{ $ifNull: [{ $arrayElemAt: [{ $ifNull: ['$buckets', []] }, i] }, 0] }, n],
                })),
              },
            },
          ],
          upsert: true,
        },
      })),
      { ordered: false }
    );
  } catch (err) {
    logger.warn({ err: err.message }, 'could not store response times');
  }
  const all = [...batch.values()];
  const count = all.reduce((sum, row) => sum + row.count, 0);
  const p95 = percentile(all.reduce((sum, row) => addBuckets(sum, row.buckets), emptyBuckets()), 0.95);
  if (count < MIN_REQUESTS_FOR_ALERT || p95 <= SLOW_P95_MS) return null;
  logger.warn({ p95, count, limitMs: SLOW_P95_MS }, 'p95 is too slow');
  return { p95, count };
}

export async function performanceReport(hours = 24) {
  await flushMetrics();
  const rows = await MetricHour.find({ hour: { $gt: new Date(Date.now() - hours * HOUR_MS) } }).lean();
  const byRoute = new Map();
  for (const row of rows) {
    const sum = byRoute.get(row.route) || { count: 0, errorCount: 0, buckets: emptyBuckets() };
    byRoute.set(row.route, {
      count: sum.count + row.count,
      errorCount: sum.errorCount + row.errorCount,
      buckets: addBuckets(sum.buckets, row.buckets || []),
    });
  }
  const summary = ({ count, errorCount, buckets }) => ({
    count,
    errorCount,
    p50: percentile(buckets, 0.5),
    p95: percentile(buckets, 0.95),
  });
  const total = [...byRoute.values()].reduce(
    (sum, row) => ({
      count: sum.count + row.count,
      errorCount: sum.errorCount + row.errorCount,
      buckets: addBuckets(sum.buckets, row.buckets),
    }),
    { count: 0, errorCount: 0, buckets: emptyBuckets() }
  );
  return {
    hours,
    limitMs: SLOW_P95_MS,
    overall: summary(total),
    routes: [...byRoute]
      .map(([route, row]) => ({ route, ...summary(row) }))
      .sort((a, b) => b.p95 - a.p95)
      .slice(0, 15),
  };
}

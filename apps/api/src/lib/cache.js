import { getRedis } from '../config/redis.js';
import { CircuitBreaker } from './breaker.js';

// Read-through cache for public data. Every group has a version number in its keys, so
// bumping the version drops the whole group at once. Never cache one user's data here.
const MAX_ENTRIES = 500;
const memory = new Map();
const memoryVersions = new Map();
const inFlight = new Map();
const breaker = new CircuitBreaker('redis', { failures: 3, resetMs: 15000 });

function remember(key, value, ttlSec) {
  if (memory.size >= MAX_ENTRIES) memory.delete(memory.keys().next().value);
  memory.set(key, { value, expiresAt: Date.now() + ttlSec * 1000 });
}

async function readThrough(group, key, ttlSec, load) {
  const redis = getRedis();
  if (redis) {
    let redisKey;
    try {
      const hit = await breaker.run(async () => {
        const version = (await redis.get(`cache:v:${group}`)) || '0';
        redisKey = `cache:${group}:${version}:${key}`;
        return redis.get(redisKey);
      });
      if (hit) return JSON.parse(hit);
    } catch {
      return load(); // Redis is down: serve from the database.
    }
    const value = await load();
    breaker.run(() => redis.set(redisKey, JSON.stringify(value), 'EX', ttlSec)).catch(() => {});
    return value;
  }

  const memoryKey = `${group}:${memoryVersions.get(group) || 0}:${key}`;
  const hit = memory.get(memoryKey);
  if (hit && hit.expiresAt > Date.now()) return hit.value;
  // Copy through JSON so both stores return the same shape and nobody edits a shared object.
  const value = JSON.parse(JSON.stringify(await load()));
  remember(memoryKey, value, ttlSec);
  return value;
}

export function cached(group, key, ttlSec, load) {
  const flightKey = `${group}:${memoryVersions.get(group) || 0}:${key}`;
  // Many visitors asking for the same page at once share one database query.
  if (!inFlight.has(flightKey)) {
    inFlight.set(
      flightKey,
      readThrough(group, key, ttlSec, load).finally(() => inFlight.delete(flightKey))
    );
  }
  return inFlight.get(flightKey);
}

export async function invalidate(...groups) {
  const redis = getRedis();
  await Promise.all(
    groups.map(async (group) => {
      memoryVersions.set(group, (memoryVersions.get(group) || 0) + 1);
      if (redis) await breaker.run(() => redis.incr(`cache:v:${group}`)).catch(() => {});
    })
  );
}

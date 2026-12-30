import Redis from 'ioredis';
import { env } from './env.js';
import { logger } from '../lib/logger.js';

let client = null;

// Redis is optional. Without REDIS_URL, caching and rate limits use this instance's memory.
export function getRedis() {
  if (!env.redisUrl) return null;
  if (!client) {
    client = new Redis(env.redisUrl, {
      connectTimeout: 5000,
      commandTimeout: 1000,
      maxRetriesPerRequest: 1,
      retryStrategy: (attempt) => Math.min(attempt * 500, 15000),
    });
    client.on('error', (err) => logger.warn({ err: err.message }, 'redis unavailable'));
  }
  return client;
}

export async function closeRedis() {
  if (!client) return;
  client.disconnect();
  client = null;
}

import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import { env } from '../config/env.js';
import { getRedis } from '../config/redis.js';
import { sessionUserId } from './auth.js';

function hasOperator(value, depth = 0) {
  if (!value || typeof value !== 'object') return false;
  if (depth > 20) return true;
  return Object.entries(value).some(
    ([key, inner]) => key.startsWith('$') || hasOperator(inner, depth + 1)
  );
}

// The database has no SQL. Its version of SQL injection is sending {"$ne": null} where a
// plain value belongs, so no request may contain a key that starts with "$".
// It also can't search for text with an empty (null) character in it.
export function blockQueryOperators(req, res, next) {
  if (hasOperator(req.body) || hasOperator(req.query) || /%00/.test(req.url)) {
    return res.status(400).json({ error: 'Invalid characters in the request' });
  }
  next();
}

function limiter(name, options) {
  const redis = getRedis();
  return rateLimit({
    standardHeaders: true,
    legacyHeaders: false,
    // If Redis is down, let people in rather than close the site.
    passOnStoreError: true,
    message: { error: 'Too many requests. Please wait a little and try again.' },
    ...(redis
      ? {
          store: new RedisStore({
            prefix: `rl:${name}:`,
            sendCommand: (command, ...args) => redis.call(command, ...args),
          }),
        }
      : {}),
    ...options,
  });
}

const byIp = (req) => ipKeyGenerator(req.ip || 'unknown');

export function createLimiters() {
  return {
    // Signed-in requests come through the website's own server, so count them per person.
    general: limiter('api', {
      windowMs: 60 * 1000,
      limit: 240,
      keyGenerator: (req) => {
        const userId = sessionUserId(req);
        return userId ? `u:${userId}` : byIp(req);
      },
    }),
    // Password guessing: only failed tries count.
    login: limiter('login', {
      windowMs: 15 * 60 * 1000,
      limit: 10,
      skipSuccessfulRequests: true,
      keyGenerator: (req) => `${byIp(req)}:${String(req.body?.email || '').toLowerCase().slice(0, 200)}`,
      message: { error: 'Too many wrong tries. Please wait 15 minutes and try again.' },
    }),
    accounts: limiter('accounts', {
      windowMs: 15 * 60 * 1000,
      limit: () => env.accountRequestsPer15Min,
      keyGenerator: byIp,
    }),
  };
}

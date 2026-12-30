import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

export function signToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role, email: user.email },
    env.jwtSecret,
    { expiresIn: '7d' }
  );
}

export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const payload = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(payload.sub).select('-passwordHash');
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Invalid or inactive account' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

const digest = (value) => crypto.createHash('sha256').update(value).digest();

// For the few routes that publish videos: accepts the publish key in place of a login.
// The key acts as one approved creator, never as an admin, and opens no other route.
export async function requireAuthOrPublishKey(req, res, next) {
  const key = req.headers['x-publish-key'];
  if (!key) return requireAuth(req, res, next);
  try {
    if (
      env.publishKey.length < 32 ||
      !env.publishCreatorEmail ||
      !crypto.timingSafeEqual(digest(String(key)), digest(env.publishKey))
    ) {
      return res.status(401).json({ error: 'Invalid publish key' });
    }
    const user = await User.findOne({
      email: env.publishCreatorEmail,
      role: 'creator',
      creatorStatus: 'approved',
      isActive: true,
    }).select('-passwordHash');
    if (!user) {
      return res.status(403).json({ error: 'The publishing account is not an approved creator' });
    }
    req.user = user;
    req.viaPublishKey = true;
    return next();
  } catch (err) {
    return next(err);
  }
}

export async function optionalAuth(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (token) {
      const payload = jwt.verify(token, env.jwtSecret);
      const user = await User.findById(payload.sub).select('-passwordHash');
      if (user && user.isActive) req.user = user;
    }
  } catch {
    // Ignore invalid optional token
  }
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}

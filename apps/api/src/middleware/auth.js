import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { PRIVATE_USER_FIELDS, User } from '../models/User.js';

const SESSION_DAYS = 7;
// "__Host-" makes browsers refuse the cookie unless it is Secure and tied to this one site.
const cookieName = () => (env.isProd ? '__Host-storyloom_session' : 'storyloom_session');

export function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, env.jwtSecret, {
    expiresIn: `${SESSION_DAYS}d`,
  });
}

// Large files go straight to the API, past the website's server, where the session cookie
// isn't sent. This short-lived token opens only the upload routes.
export function signUploadToken(user) {
  return jwt.sign({ sub: user._id.toString(), scope: 'upload' }, env.jwtSecret, {
    expiresIn: '15m',
  });
}

const cookieOptions = () => ({ httpOnly: true, secure: env.isProd, sameSite: 'lax', path: '/' });

export function setSessionCookie(res, token) {
  res.cookie(cookieName(), token, { ...cookieOptions(), maxAge: SESSION_DAYS * 86400 * 1000 });
}

export function clearSessionCookie(res) {
  res.clearCookie(cookieName(), cookieOptions());
}

const bearerToken = (req) => {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
};

function cookieToken(req) {
  // Another website can make a browser send a form with cookies, but not with this header.
  const changesData = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  if (changesData && !req.headers['x-requested-with']) return null;
  const prefix = `${cookieName()}=`;
  const pair = (req.headers.cookie || '').split(/;\s*/).find((p) => p.startsWith(prefix));
  return pair ? pair.slice(prefix.length) : null;
}

// Mobile apps and tools send the token in a header; websites use the cookie.
function readSession(req, { allowUpload = false } = {}) {
  const token = bearerToken(req) || cookieToken(req);
  if (!token) return null;
  const payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  if (payload.scope && !(allowUpload && payload.scope === 'upload')) return null;
  return payload;
}

export function sessionUserId(req) {
  try {
    return readSession(req, { allowUpload: true })?.sub || null;
  } catch {
    return null;
  }
}

async function findSessionUser(req, options) {
  let payload;
  try {
    payload = readSession(req, options);
  } catch {
    return null;
  }
  if (!payload) return null;
  const user = await User.findById(payload.sub).select(PRIVATE_USER_FIELDS);
  if (!user?.isActive) return null;
  // A password change ends every older session.
  if (user.passwordChangedAt && payload.iat * 1000 < user.passwordChangedAt.getTime()) return null;
  return user;
}

const requireSession = (options) => async (req, res, next) => {
  try {
    if (!bearerToken(req) && !cookieToken(req)) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const user = await findSessionUser(req, options);
    if (!user) return res.status(401).json({ error: 'Invalid or expired session' });
    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
};

export const requireAuth = requireSession();
export const requireAuthForUpload = requireSession({ allowUpload: true });

const digest = (value) => crypto.createHash('sha256').update(value).digest();

// For the few routes that publish videos: accepts the publish key in place of a login.
// The key acts as one approved creator, never as an admin, and opens no other route.
const publishKeyOr = (requireLogin) => async (req, res, next) => {
  const key = req.headers['x-publish-key'];
  if (!key) return requireLogin(req, res, next);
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
    }).select(PRIVATE_USER_FIELDS);
    if (!user) {
      return res.status(403).json({ error: 'The publishing account is not an approved creator' });
    }
    req.user = user;
    req.viaPublishKey = true;
    return next();
  } catch (err) {
    return next(err);
  }
};

export const requireAuthOrPublishKey = publishKeyOr(requireAuth);
export const requireUploadAuthOrPublishKey = publishKeyOr(requireAuthForUpload);

export async function optionalAuth(req, _res, next) {
  try {
    const user = await findSessionUser(req);
    if (user) req.user = user;
    next();
  } catch (err) {
    next(err);
  }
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

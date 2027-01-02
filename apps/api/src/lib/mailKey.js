import crypto from 'node:crypto';
import { env } from '../config/env.js';

const ED25519_PKCS8_PREFIX = Buffer.from('302e020100300506032b657004220420', 'hex');

let cached;
// Made from JWT_SECRET, so there is no second secret to set. The website checks signatures
// with the public half, which it reads from /api/mail-key.
function privateKey() {
  if (cached?.secret !== env.jwtSecret) {
    const seed = crypto.hkdfSync('sha256', env.jwtSecret, '', 'storyloom-mail-signing', 32);
    const key = crypto.createPrivateKey({
      key: Buffer.concat([ED25519_PKCS8_PREFIX, Buffer.from(seed)]),
      format: 'der',
      type: 'pkcs8',
    });
    cached = { secret: env.jwtSecret, key };
  }
  return cached.key;
}

export const mailPublicKey = () =>
  crypto.createPublicKey(privateKey()).export({ format: 'der', type: 'spki' }).toString('base64');

export const signMail = (timestamp, body) =>
  crypto.sign(null, Buffer.from(`${timestamp}\n${body}`), privateKey()).toString('base64');

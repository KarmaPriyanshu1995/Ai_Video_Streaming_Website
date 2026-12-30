import { Algorithm, hash, verify } from '@node-rs/argon2';
import bcrypt from 'bcryptjs';

// OWASP's minimum for Argon2id: 19 MB of memory and 2 passes.
const OPTIONS = { algorithm: Algorithm.Argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 };

export const hashPassword = (password) => hash(password, OPTIONS);

let decoyHash;

// Accounts made before the move to Argon2id have a bcrypt hash. They still work, and
// needsRehash tells the caller to store a new hash.
export async function checkPassword(password, storedHash) {
  if (!storedHash) {
    // Spend the same time for an unknown email, so timing doesn't reveal who has an account.
    decoyHash ||= await hashPassword('no such account');
    await verify(decoyHash, password);
    return { ok: false, needsRehash: false };
  }
  if (storedHash.startsWith('$2')) {
    return { ok: await bcrypt.compare(password, storedHash), needsRehash: true };
  }
  return { ok: await verify(storedHash, password), needsRehash: false };
}

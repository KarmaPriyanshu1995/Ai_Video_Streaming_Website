import crypto from 'node:crypto';
import { IdempotencyRecord } from '../models/IdempotencyRecord.js';

const LOCK_MS = 2 * 60 * 1000;

// Place after requireAuth. A retry with the same Idempotency-Key gets the first answer back
// instead of creating a second order, payout or campaign.
export async function idempotent(req, res, next) {
  const key = req.get('Idempotency-Key');
  if (!key) return next();
  if (!/^[\w-]{8,100}$/.test(key)) {
    return res.status(400).json({ error: 'Idempotency-Key must be 8 to 100 letters, digits, - or _.' });
  }
  try {
    const _id = `${req.user._id}:${req.method}:${req.baseUrl}${req.path}:${key}`;
    const requestHash = crypto.createHash('sha256').update(JSON.stringify(req.body || {})).digest('hex');
    const now = new Date();
    const lockedUntil = new Date(now.getTime() + LOCK_MS);
    try {
      await IdempotencyRecord.create({ _id, requestHash, lockedUntil });
    } catch (err) {
      if (err?.code !== 11000) throw err;
      const seen = await IdempotencyRecord.findById(_id).lean();
      if (seen && seen.requestHash !== requestHash) {
        return res.status(422).json({ error: 'This Idempotency-Key was used for a different request.' });
      }
      if (seen?.done) {
        return res.status(seen.status).set('Idempotent-Replayed', 'true').json(seen.body);
      }
      // The first attempt is still running, unless its server died and the lock ran out.
      const taken = await IdempotencyRecord.updateOne(
        { _id, done: false, lockedUntil: { $lt: now } },
        { $set: { lockedUntil } }
      );
      if (!taken.modifiedCount) {
        return res.status(409).json({ error: 'This request is already being processed.' });
      }
    }

    const send = res.json.bind(res);
    res.json = (body) => {
      const save =
        res.statusCode >= 500
          ? IdempotencyRecord.deleteOne({ _id })
          : IdempotencyRecord.updateOne(
              { _id },
              { $set: { done: true, status: res.statusCode, body: JSON.parse(JSON.stringify(body)) } }
            );
      Promise.resolve(save.exec())
        .catch((err) => req.log?.error({ err }, 'could not store idempotent answer'))
        .finally(() => {
          if (!res.headersSent) send(body);
        });
      return res;
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

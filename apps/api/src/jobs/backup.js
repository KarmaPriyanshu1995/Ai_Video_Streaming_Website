import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import zlib from 'node:zlib';
import mongoose from 'mongoose';
import { logger } from '../lib/logger.js';
import { deleteStored, listStored, storeFile } from '../storage.js';

const { EJSON } = mongoose.mongo.BSON;
export const KEEP_BACKUPS = 14;
// Short-lived records that the site rebuilds by itself.
const SKIP = new Set(['jobs', 'idempotencyrecords', 'metrichours']);

// One JSON line per document, so neither writing nor restoring needs much memory.
export async function writeBackup(filePath) {
  const { db } = mongoose.connection;
  const names = (await db.listCollections({ type: 'collection' }, { nameOnly: true }).toArray())
    .map((c) => c.name)
    .filter((name) => !SKIP.has(name) && !name.startsWith('system.'))
    .sort();
  const counts = {};
  async function* lines() {
    for (const c of names) {
      counts[c] = 0;
      for await (const d of db.collection(c).find({}, { maxTimeMS: 5 * 60 * 1000 })) {
        counts[c] += 1;
        yield `${EJSON.stringify({ c, d }, { relaxed: false })}\n`;
      }
    }
    // The last line proves that the file is complete.
    yield `${JSON.stringify({ end: true, counts })}\n`;
  }
  await pipeline(Readable.from(lines()), zlib.createGzip(), fs.createWriteStream(filePath));
  return counts;
}

async function* readLines(filePath) {
  const input = fs.createReadStream(filePath).pipe(zlib.createGunzip());
  yield* readline.createInterface({ input, crlfDelay: Infinity });
}

export async function checkBackup(filePath) {
  const counts = {};
  let end = null;
  for await (const line of readLines(filePath)) {
    const row = EJSON.parse(line);
    if (row.end) end = row;
    else counts[row.c] = (counts[row.c] || 0) + 1;
  }
  const complete =
    end && Object.entries(end.counts).every(([name, n]) => Number(n) === (counts[name] || 0));
  if (!complete) throw new Error('The backup file is not complete');
  return counts;
}

// Puts every document of the backup back. Documents made after the backup stay.
export async function restoreBackup(filePath) {
  const counts = await checkBackup(filePath);
  const { db } = mongoose.connection;
  let batch = [];
  let name = null;
  const write = async () => {
    if (batch.length) await db.collection(name).bulkWrite(batch, { ordered: false });
    batch = [];
  };
  for await (const line of readLines(filePath)) {
    const { c, d } = EJSON.parse(line, { relaxed: false });
    if (!c) continue;
    if (c !== name || batch.length >= 500) await write();
    name = c;
    batch.push({ replaceOne: { filter: { _id: d._id }, replacement: d, upsert: true } });
  }
  await write();
  return counts;
}

export async function runBackup({ day }) {
  const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'backup-'));
  try {
    const filename = `${day}.ndjson.gz`;
    const filePath = path.join(dir, filename);
    await writeBackup(filePath);
    const counts = await checkBackup(filePath);
    const { size } = await fs.promises.stat(filePath);
    await storeFile({ path: filePath, filename, size, mimetype: 'application/gzip' }, 'backups');
    const old = (await listStored('backups')).sort().reverse().slice(KEEP_BACKUPS);
    for (const name of old) await deleteStored('backups', name);
    const documents = Object.values(counts).reduce((sum, n) => sum + n, 0);
    logger.info({ filename, size, documents }, 'backup saved');
  } finally {
    await fs.promises.rm(dir, { recursive: true, force: true });
  }
}

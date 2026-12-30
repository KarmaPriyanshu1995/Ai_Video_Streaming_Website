import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from './config/env.js';
import { CircuitBreaker } from './lib/breaker.js';
import { logger } from './lib/logger.js';
import { UPLOADS_ROOT } from './middleware/upload.js';

// Links stay the same for one window, so reloading a series does not restart a playing
// video. Each link works for between one and two windows (6 to 12 hours).
const LINK_WINDOW_SEC = 6 * 60 * 60;

export function isRemoteStorage() {
  return Boolean(env.r2AccountId && env.r2AccessKeyId && env.r2SecretAccessKey && env.r2Bucket);
}

// Production disks are wiped on every deploy, so local files are for development only.
export function isUploadAvailable() {
  return isRemoteStorage() || !env.isProd;
}

const breaker = new CircuitBreaker('File storage', {
  isFailure: (err) => !(err.$metadata?.httpStatusCode < 500),
});

let client;
let clientKey;

function getClient() {
  const endpoint = env.r2Endpoint || `https://${env.r2AccountId}.r2.cloudflarestorage.com`;
  const key = [endpoint, env.r2AccessKeyId, env.r2SecretAccessKey].join('|');
  if (key !== clientKey) {
    client = new S3Client({
      region: 'auto',
      endpoint,
      forcePathStyle: true,
      credentials: { accessKeyId: env.r2AccessKeyId, secretAccessKey: env.r2SecretAccessKey },
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
      maxAttempts: 3,
      // Milliseconds. requestTimeout is the longest silence allowed, not the whole transfer.
      requestHandler: { connectionTimeout: 5000, requestTimeout: 60000 },
    });
    clientKey = key;
  }
  return client;
}

function storageError(status, message) {
  return Object.assign(new Error(message), { status });
}

const send = (command) => breaker.run(() => getClient().send(command));
const localPath = (folder, filename) => path.join(UPLOADS_ROOT, folder, path.basename(filename));

// Saves one file for good: in R2, or in the uploads folder during development.
export async function storeFile(file, folder) {
  if (!isRemoteStorage()) {
    const target = localPath(folder, file.filename);
    if (path.resolve(file.path) === target) return;
    await fs.promises.mkdir(path.dirname(target), { recursive: true });
    await fs.promises.copyFile(file.path, target);
    return;
  }
  await send(
    new PutObjectCommand({
      Bucket: env.r2Bucket,
      Key: `${folder}/${file.filename}`,
      Body: fs.createReadStream(file.path),
      ContentLength: file.size,
      ContentType: file.mimetype,
    })
  );
}

export async function fetchStored(folder, filename, targetPath) {
  if (!isRemoteStorage()) {
    await fs.promises.copyFile(localPath(folder, filename), targetPath);
    return;
  }
  const { Body } = await send(
    new GetObjectCommand({ Bucket: env.r2Bucket, Key: `${folder}/${path.basename(filename)}` })
  );
  await pipeline(Body, fs.createWriteStream(targetPath));
}

export async function deleteStored(folder, filename) {
  if (!isRemoteStorage()) {
    await fs.promises.rm(localPath(folder, filename), { force: true });
    return;
  }
  await send(
    new DeleteObjectCommand({ Bucket: env.r2Bucket, Key: `${folder}/${path.basename(filename)}` })
  );
}

export async function listStored(folder) {
  if (!isRemoteStorage()) return fs.promises.readdir(path.join(UPLOADS_ROOT, folder)).catch(() => []);
  const { Contents = [] } = await send(
    new ListObjectsV2Command({ Bucket: env.r2Bucket, Prefix: `${folder}/` })
  );
  return Contents.map((item) => path.basename(item.Key));
}

// Moves a file that multer saved on local disk to permanent storage.
// Without R2 in development the file simply stays where it is.
export async function persistUpload(file, folder) {
  if (!isUploadAvailable()) {
    throw storageError(503, 'File uploads are not available yet. Please try again later.');
  }
  if (!isRemoteStorage()) return;
  try {
    await Promise.all([file, ...(file.variants || [])].map((f) => storeFile(f, folder)));
  } catch (err) {
    logger.error({ err: `${err.name}: ${err.message}` }, 'file upload to storage failed');
    throw storageError(502, 'Could not save the file. Please try again.');
  }
}

// Undoes persistUpload when the record that needed the file could not be saved.
export async function discardUpload(file, folder) {
  try {
    await Promise.all(
      [file, ...(file.variants || [])].map((f) => deleteStored(folder, f.filename))
    );
  } catch (err) {
    logger.error({ err: `${err.name}: ${err.message}` }, 'could not remove an unused file');
  }
}

// Express middleware, placed after multer: the local copy is only a staging file
// unless this is development without R2.
export function cleanStagedFile(req, res, next) {
  if (req.file && (isRemoteStorage() || env.isProd)) {
    const staged = [req.file, ...(req.file.variants || [])].map((f) => f.path);
    res.once('close', () => staged.forEach((p) => fs.rm(p, { force: true }, () => {})));
  }
  next();
}

export function signedMediaUrl(folder, filename) {
  const windowMs = LINK_WINDOW_SEC * 1000;
  return getSignedUrl(
    getClient(),
    new GetObjectCommand({ Bucket: env.r2Bucket, Key: `${folder}/${path.basename(filename)}` }),
    {
      expiresIn: 2 * LINK_WINDOW_SEC,
      signingDate: new Date(Math.floor(Date.now() / windowMs) * windowMs),
    }
  );
}

// Swaps an uploaded episode's internal address for a temporary link that plays straight
// from storage. Call it only for viewers who may watch the episode.
export async function withPlayableVideo(episode) {
  if (!episode.videoFilename || !isRemoteStorage()) return episode;
  return { ...episode, videoUrl: await signedMediaUrl('videos', episode.videoFilename) };
}

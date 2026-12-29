import fs from 'node:fs';
import path from 'node:path';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from './config/env.js';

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
    });
    clientKey = key;
  }
  return client;
}

function storageError(status, message) {
  return Object.assign(new Error(message), { status });
}

// Moves a file that multer saved on local disk to permanent storage.
// Without R2 in development the file simply stays where it is.
export async function persistUpload(file, folder) {
  if (!isUploadAvailable()) {
    throw storageError(503, 'File uploads are not available yet. Please try again later.');
  }
  if (!isRemoteStorage()) return;
  try {
    await getClient().send(
      new PutObjectCommand({
        Bucket: env.r2Bucket,
        Key: `${folder}/${file.filename}`,
        Body: fs.createReadStream(file.path),
        ContentLength: file.size,
        ContentType: file.mimetype,
      })
    );
  } catch (err) {
    console.error('[storage] Upload failed:', err.name, err.message);
    throw storageError(502, 'Could not save the file. Please try again.');
  }
}

// Undoes persistUpload when the record that needed the file could not be saved.
export async function discardUpload(file, folder) {
  try {
    if (isRemoteStorage()) {
      await getClient().send(
        new DeleteObjectCommand({ Bucket: env.r2Bucket, Key: `${folder}/${file.filename}` })
      );
    } else {
      await fs.promises.rm(file.path, { force: true });
    }
  } catch (err) {
    console.error('[storage] Could not remove unused file:', err.name, err.message);
  }
}

// Express middleware, placed after multer: the local copy is only a staging file
// unless this is development without R2.
export function cleanStagedFile(req, res, next) {
  if (req.file && (isRemoteStorage() || env.isProd)) {
    const stagedPath = req.file.path;
    res.once('close', () => fs.rm(stagedPath, { force: true }, () => {}));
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

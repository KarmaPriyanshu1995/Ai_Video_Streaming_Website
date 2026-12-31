import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import sharp from 'sharp';
import { logger } from '../lib/logger.js';
import { Episode } from '../models/Episode.js';
import { ReelItem } from '../models/ReelItem.js';
import { deleteStored, fetchStored, storeFile } from '../storage.js';

const run = promisify(execFile);
// Links to the old file work for up to 12 hours, so it is deleted after that.
const OLD_FILE_MS = 13 * 3600 * 1000;

async function ffmpegPath() {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  const found = await import('ffmpeg-static').then((m) => m.default).catch(() => null);
  return found && fs.existsSync(found) ? found : null;
}

// An MP4 starts playing at once only when its index ("moov") comes before the video data.
export async function startsFast(filePath) {
  const file = await fs.promises.open(filePath);
  try {
    const header = Buffer.alloc(16);
    let offset = 0;
    for (let i = 0; i < 50; i += 1) {
      const { bytesRead } = await file.read(header, 0, 16, offset);
      if (bytesRead < 8) return true;
      const type = header.toString('latin1', 4, 8);
      if (type === 'moov') return true;
      if (type === 'mdat') return false;
      const size = header.readUInt32BE(0);
      const length = size === 1 ? Number(header.readBigUInt64BE(8)) : size;
      if (length < 8) return true;
      offset += length;
    }
    return true;
  } finally {
    await file.close();
  }
}

// Runs after an upload: makes a poster picture, and lets the video start without waiting
// for the whole download. Picture and sound are copied as they are, so quality stays the same.
export async function prepareVideo({ episodeId }) {
  const episode = await Episode.findById(episodeId).lean();
  if (!episode?.videoFilename) return;
  const ffmpeg = await ffmpegPath();
  if (!ffmpeg) {
    logger.warn('ffmpeg is not installed, so the video was left as it is');
    return;
  }
  // Imported here because the queue also imports this file.
  const { enqueue } = await import('./queue.js');
  const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'video-'));
  try {
    const source = path.join(dir, `in${path.extname(episode.videoFilename)}`);
    await fetchStored('videos', episode.videoFilename, source);
    const limits = { timeout: 4 * 60 * 1000, maxBuffer: 5 * 1024 * 1024 };

    if (!episode.thumbnailUrl) {
      const frame = path.join(dir, 'frame.png');
      const at = Math.min(1, (episode.durationSec || 2) / 2);
      await run(ffmpeg, ['-v', 'error', '-ss', String(at), '-i', source, '-frames:v', '1', frame], limits);
      if (fs.existsSync(frame)) {
        const filename = `poster-${crypto.randomUUID()}.webp`;
        const poster = path.join(dir, filename);
        const { size } = await sharp(frame)
          .resize({ width: 960, height: 960, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 75 })
          .toFile(poster);
        await storeFile({ path: poster, filename, size, mimetype: 'image/webp' }, 'covers');
        const posterUrl = `/uploads/covers/${filename}`;
        await Episode.updateOne({ _id: episode._id }, { $set: { thumbnailUrl: posterUrl } });
        await ReelItem.updateMany({ episodeId: episode._id, posterUrl: '' }, { $set: { posterUrl } });
      }
    }

    if (path.extname(source) === '.mp4' && !(await startsFast(source))) {
      const filename = `video-${crypto.randomUUID()}.mp4`;
      const output = path.join(dir, filename);
      await run(ffmpeg, ['-v', 'error', '-i', source, '-map', '0:v', '-map', '0:a?', '-c', 'copy', '-movflags', '+faststart', output], limits);
      const { size } = await fs.promises.stat(output);
      await storeFile({ path: output, filename, size, mimetype: 'video/mp4' }, 'videos');
      const newFile = { $set: { videoFilename: filename, videoUrl: `/api/episodes/stream/${filename}` } };
      const changed = await Episode.updateOne(
        { _id: episode._id, videoFilename: episode.videoFilename },
        newFile
      );
      if (changed.modifiedCount) {
        // An uploaded reel plays the same file.
        await ReelItem.updateMany(
          { episodeId: episode._id, videoFilename: episode.videoFilename },
          newFile
        );
        await enqueue('media.delete', { folder: 'videos', filename: episode.videoFilename }, { delayMs: OLD_FILE_MS });
      } else {
        await deleteStored('videos', filename);
      }
    }
  } finally {
    await fs.promises.rm(dir, { recursive: true, force: true });
  }
}

import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { Episode } from '../models/Episode.js';
import { Series } from '../models/Series.js';
import { PromptPack } from '../models/PromptPack.js';
import { UnlockRecord } from '../models/UnlockRecord.js';
import { User } from '../models/User.js';
import { optionalAuth, requireRole, requireUploadAuthOrPublishKey } from '../middleware/auth.js';
import { uploadVideo, VIDEOS_DIR } from '../middleware/upload.js';
import { cleanStagedFile, discardUpload, persistUpload, withPlayableVideo } from '../storage.js';
import { readPromptFields, savePromptForEpisode } from '../promptPacks.js';
import { enqueue } from '../jobs/queue.js';
import { invalidate } from '../lib/cache.js';
import { fail } from '../lib/fail.js';

const router = express.Router();

// Creator: upload an episode to a series
router.post(
  '/',
  requireUploadAuthOrPublishKey,
  requireRole('creator', 'admin'),
  uploadVideo.single('video'),
  cleanStagedFile,
  async (req, res) => {
    try {
      if (req.user.role === 'creator' && req.user.creatorStatus !== 'approved') {
        return res.status(403).json({
          error: 'Your creator account is pending admin approval before uploading episodes.',
        });
      }
      const {
        seriesId,
        seasonNumber,
        title,
        description,
        accessType,
        timerHours,
        durationSec,
        aspectRatio,
        videoWidth,
        videoHeight,
        videoUrl,
      } = req.body;
      let { episodeNumber } = req.body;

      // The publishing tool sends its own id instead of an episode number.
      const sourceId = req.viaPublishKey ? String(req.body.sourceId || '').trim() : '';
      if (req.viaPublishKey) {
        if (!sourceId || !req.file) {
          return res.status(400).json({ error: 'sourceId and a video file are required' });
        }
        const existing = await Episode.findOne({ sourceId }).lean();
        if (existing) {
          return res.json({ episode: await withPlayableVideo(existing), alreadyPublished: true });
        }
        const last = await Episode.findOne({ seriesId, seasonNumber: Number(seasonNumber || 1) })
          .sort({ episodeNumber: -1 })
          .lean();
        episodeNumber = (last?.episodeNumber || 0) + 1;
      }

      if (!seriesId || !episodeNumber || !title) {
        return res.status(400).json({ error: 'seriesId, episodeNumber, and title are required' });
      }

      const isCount = (n) => Number.isInteger(n) && n >= 1;
      if (!isCount(Number(episodeNumber)) || !isCount(Number(seasonNumber || 1))) {
        return res.status(400).json({ error: 'Season and episode must be whole numbers from 1.' });
      }
      if (!req.file && videoUrl && !/^https?:\/\//i.test(videoUrl)) {
        return res.status(400).json({ error: 'Choose a video file or paste a direct video link' });
      }

      const series = await Series.findById(seriesId);
      if (!series) {
        return res.status(404).json({ error: 'Series not found' });
      }

      const isOwner = series.creatorId.toString() === req.user._id.toString();
      if (!isOwner && req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Not authorized to upload to this series' });
      }

      const finalVideoUrl = req.file
        ? `/api/episodes/stream/${req.file.filename}`
        : videoUrl || '';

      if (!finalVideoUrl) {
        return res.status(400).json({ error: 'Video file or videoUrl is required' });
      }

      // Every video carries the prompt that made it, so viewers can buy it.
      const { fields: promptFields, error: promptError } = readPromptFields(req.body);
      if (promptError) return res.status(400).json({ error: promptError });

      const finalRatio = ['16:9', '9:16', '21:9', '4:5', '1:1'].includes(aspectRatio)
        ? aspectRatio
        : series.aspectRatio || '16:9';

      if (req.file) await persistUpload(req.file, 'videos');
      const episode = await Episode.create({
        seriesId: series._id,
        seasonNumber: Number(seasonNumber || 1),
        episodeNumber: Number(episodeNumber),
        title: String(title).trim(),
        description: description ? String(description).trim() : '',
        videoUrl: finalVideoUrl,
        videoFilename: req.file ? req.file.filename : '',
        durationSec: Number(durationSec || 120),
        aspectRatio: finalRatio,
        videoWidth: Number(videoWidth || 0),
        videoHeight: Number(videoHeight || 0),
        accessType: accessType || (Number(episodeNumber) === 1 ? 'free' : 'ad_locked'),
        timerHours: Number(timerHours || 2),
        status: 'approved',
        ...(sourceId ? { sourceId } : {}),
      }).catch(async (err) => {
        if (req.file) await discardUpload(req.file, 'videos');
        throw err;
      });

      try {
        await savePromptForEpisode(series, episode, promptFields);
      } catch (err) {
        // Don't leave a video behind without its prompt.
        await Promise.all([
          PromptPack.deleteMany({ episodeId: episode._id }),
          Episode.deleteOne({ _id: episode._id }),
          req.file ? discardUpload(req.file, 'videos') : null,
        ]);
        throw err;
      }

      await invalidate('series', 'prompts', 'reels');
      if (req.file) {
        // The video already plays; this only adds a poster and a faster start.
        await enqueue('video.prepare', { episodeId: String(episode._id) }).catch((err) =>
          req.log.error({ err }, 'could not queue the video')
        );
      }

      return res.status(201).json({ episode: await withPlayableVideo(episode.toObject()) });
    } catch (err) {
      if (err?.code === 11000) {
        return res.status(409).json({ error: 'Episode number already exists in this series' });
      }
      return fail(res, err, 'Failed to upload episode');
    }
  }
);

// HTTP Range streaming for videos on local disk (development without R2)
router.get('/stream/:filename', async (req, res) => {
  try {
    const safeName = path.basename(req.params.filename);
    const filePath = path.join(VIDEOS_DIR, safeName);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Video file not found' });
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const range = req.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : Math.min(start + 1024 * 1024 - 1, fileSize - 1);
      if (Number.isNaN(start) || start < 0 || start >= fileSize || end >= fileSize || start > end) {
        res.writeHead(416, { 'Content-Range': `bytes */${fileSize}` });
        return res.end();
      }
      const chunkSize = end - start + 1;
      const file = fs.createReadStream(filePath, { start, end });
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': 'video/mp4',
        'Cache-Control': 'public, max-age=604800',
      });
      file.pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': 'video/mp4',
        'Cache-Control': 'public, max-age=604800',
      });
      fs.createReadStream(filePath).pipe(res);
    }
  } catch (err) {
    return fail(res, err, 'Streaming failed');
  }
});

// Record view & verify episode access
router.get('/:id/watch', optionalAuth, async (req, res) => {
  try {
    const episode = await Episode.findById(req.params.id).lean();
    if (!episode) {
      return res.status(404).json({ error: 'Episode not found' });
    }
    const series = await Series.findById(episode.seriesId).lean();
    if (!series) {
      return res.status(404).json({ error: 'Series not found' });
    }

    const mayPreview =
      req.user && (req.user.role === 'admin' || String(series.creatorId) === String(req.user._id));
    if (series.status !== 'approved' && !mayPreview) {
      return res.status(404).json({ error: 'Episode not available' });
    }

    let unlocked = episode.accessType === 'free';
    if (!unlocked && req.user) {
      const isOwner = series.creatorId.toString() === req.user._id.toString();
      if (isOwner || req.user.role === 'admin') {
        unlocked = true;
      } else {
        const record = await UnlockRecord.findOne({
          userId: req.user._id,
          episodeId: episode._id,
        }).lean();
        if (record) unlocked = true;
      }
    }

    if (!unlocked) {
      return res.status(403).json({
        error: 'Episode is locked. Watch an ad or use a daily pass to unlock.',
        locked: true,
        accessType: episode.accessType,
      });
    }

    await Promise.all([
      Episode.updateOne({ _id: episode._id }, { $inc: { views: 1 } }),
      Series.updateOne({ _id: series._id }, { $inc: { totalViews: 1 } }),
    ]);

    if (req.user) {
      await User.updateOne(
        { _id: req.user._id },
        { $pull: { continueWatching: { seriesId: series._id } } }
      );
      await User.updateOne(
        { _id: req.user._id },
        {
          $push: {
            continueWatching: {
              $each: [
                {
                  seriesId: series._id,
                  episodeId: episode._id,
                  seasonNumber: episode.seasonNumber || 1,
                  episodeNumber: episode.episodeNumber,
                  updatedAt: new Date(),
                },
              ],
              $position: 0,
              $slice: 10,
            },
          },
        }
      );
    }

    return res.json({ episode: await withPlayableVideo(episode), unlocked: true });
  } catch (err) {
    return fail(res, err, 'Failed to load episode');
  }
});

export default router;

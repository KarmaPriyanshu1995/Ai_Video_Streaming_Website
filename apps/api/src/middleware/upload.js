import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';

export const UPLOADS_ROOT = path.resolve(process.cwd(), 'uploads');
export const VIDEOS_DIR = path.join(UPLOADS_ROOT, 'videos');
export const COVERS_DIR = path.join(UPLOADS_ROOT, 'covers');
export const ADS_DIR = path.join(UPLOADS_ROOT, 'ads');

for (const dir of [UPLOADS_ROOT, VIDEOS_DIR, COVERS_DIR, ADS_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const ALLOWED_VIDEO_MIMES = new Set(['video/mp4', 'video/quicktime', 'video/webm']);
const ALLOWED_VIDEO_EXTS = new Set(['.mp4', '.mov', '.webm']);

// Without a status the visitor would only see "Internal server error".
const refuse = (message) => Object.assign(new Error(message), { status: 400 });

function makeStorage(destDir, fallbackExt) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, destDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase() || fallbackExt;
      cb(null, `${file.fieldname}-${crypto.randomUUID()}${ext}`);
    },
  });
}

export const uploadCover = multer({
  storage: makeStorage(COVERS_DIR, '.jpg'),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_IMAGE_MIMES.has(file.mimetype) || !ALLOWED_IMAGE_EXTS.has(ext)) {
      return cb(refuse('Only JPG, PNG, or WebP cover images are allowed'));
    }
    cb(null, true);
  },
});

export const uploadVideo = multer({
  storage: makeStorage(VIDEOS_DIR, '.mp4'),
  limits: { fileSize: 250 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_VIDEO_MIMES.has(file.mimetype) || !ALLOWED_VIDEO_EXTS.has(ext)) {
      return cb(refuse('Only MP4, MOV, or WebM videos are allowed'));
    }
    cb(null, true);
  },
});

export const uploadMedia = uploadVideo;

export const uploadAdCreative = multer({
  storage: makeStorage(ADS_DIR, '.jpg'),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const isImage = ALLOWED_IMAGE_MIMES.has(file.mimetype) && ALLOWED_IMAGE_EXTS.has(ext);
    const isVideo = ALLOWED_VIDEO_MIMES.has(file.mimetype) && ALLOWED_VIDEO_EXTS.has(ext);
    if (!isImage && !isVideo) {
      return cb(refuse('Only JPG, PNG, WebP images or MP4, MOV, WebM videos are allowed'));
    }
    cb(null, true);
  },
});

import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';

export const UPLOADS_ROOT = path.resolve(process.cwd(), 'uploads');
export const VIDEOS_DIR = path.join(UPLOADS_ROOT, 'videos');
export const COVERS_DIR = path.join(UPLOADS_ROOT, 'covers');

for (const dir of [UPLOADS_ROOT, VIDEOS_DIR, COVERS_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, file, cb) => {
    if (file.fieldname === 'video') {
      cb(null, VIDEOS_DIR);
    } else {
      cb(null, COVERS_DIR);
    }
  },
  filename: (_req, file, cb) => {
    const safeExt = path.extname(file.originalname || '').toLowerCase() || '.bin';
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    cb(null, `${file.fieldname}-${unique}${safeExt}`);
  },
});

export const uploadMedia = multer({
  storage,
  limits: {
    fileSize: 250 * 1024 * 1024, // 250MB max for MVP video uploads
  },
});

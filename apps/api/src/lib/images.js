import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

sharp.concurrency(1);
sharp.cache(false);

export const SMALL_WIDTH = 640;

// Turns an uploaded JPG, PNG or WebP into WebP in two sizes. The ".v2.webp" ending tells
// the website that a "-640" copy exists next to the file.
export async function optimizeImage(req, res, next) {
  const file = req.file;
  if (!file || !file.mimetype.startsWith('image/')) return next();
  const dir = path.dirname(file.path);
  const name = path.basename(file.filename, path.extname(file.filename));
  const large = `${name}.v2.webp`;
  const small = `${name}-${SMALL_WIDTH}.v2.webp`;
  const render = (width, filename) =>
    sharp(file.path, { limitInputPixels: 50_000_000 })
      .rotate()
      .resize({ width, height: width * 2, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toFile(path.join(dir, filename));
  const original = file.path;
  try {
    const largeInfo = await render(1280, large);
    const smallInfo = await render(SMALL_WIDTH, small);
    Object.assign(file, {
      filename: large,
      path: path.join(dir, large),
      mimetype: 'image/webp',
      size: largeInfo.size,
      variants: [
        { filename: small, path: path.join(dir, small), mimetype: 'image/webp', size: smallInfo.size },
      ],
    });
    return next();
  } catch {
    for (const f of [large, small]) fs.rm(path.join(dir, f), { force: true }, () => {});
    return res.status(400).json({ error: 'This image could not be read. Please use another file.' });
  } finally {
    fs.rm(original, { force: true }, () => {});
  }
}

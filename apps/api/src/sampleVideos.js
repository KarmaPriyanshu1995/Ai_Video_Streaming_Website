import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Episode } from './models/Episode.js';
import { ReelItem } from './models/ReelItem.js';

export const SAMPLES_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../samples');

export const SAMPLE_VIDEO_1 = '/samples/sample-1.mp4';
export const SAMPLE_VIDEO_2 = '/samples/sample-2.mp4';
export const SAMPLE_VIDEO_3 = '/samples/sample-3.mp4';

// Google closed public access to these files, so databases seeded with them can't play.
const OLD_SAMPLE_BASE = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/';
const REPLACEMENTS = {
  [`${OLD_SAMPLE_BASE}ForBiggerBlazes.mp4`]: SAMPLE_VIDEO_1,
  [`${OLD_SAMPLE_BASE}ForBiggerEscapes.mp4`]: SAMPLE_VIDEO_2,
  [`${OLD_SAMPLE_BASE}ForBiggerJoy.mp4`]: SAMPLE_VIDEO_3,
};

export async function replaceDeadSampleLinks() {
  for (const [oldUrl, videoUrl] of Object.entries(REPLACEMENTS)) {
    await Episode.updateMany({ videoUrl: oldUrl }, { $set: { videoUrl } });
    await ReelItem.updateMany({ videoUrl: oldUrl }, { $set: { videoUrl } });
  }
}

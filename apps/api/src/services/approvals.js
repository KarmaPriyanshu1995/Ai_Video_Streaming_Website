import { ContentReport } from '../models/ContentReport.js';
import { PromptPack } from '../models/PromptPack.js';
import { ReelItem } from '../models/ReelItem.js';
import { Series } from '../models/Series.js';
import { SiteSettings } from '../models/SiteSettings.js';
import { User } from '../models/User.js';
import { invalidate } from '../lib/cache.js';
import { logger } from '../lib/logger.js';

// Nobody checks a video before it is public, so this many different signed-in viewers
// reporting it takes it down until an admin has looked.
export const REPORTS_TO_HIDE = 3;

const settings = () =>
  SiteSettings.findOne({ key: 'global' }).select('autoApproveCreators autoApproveSeries').lean();

export async function newCreatorStatus(current = 'none') {
  // An admin turned this person down, so applying again needs an admin too.
  if (current === 'approved') return 'approved';
  if (current === 'rejected') return 'pending';
  return (await settings())?.autoApproveCreators === false ? 'pending' : 'approved';
}

export async function newSeriesStatus(user) {
  if (user.role === 'admin') return 'approved';
  if ((await settings())?.autoApproveSeries === false) return 'pending';
  // Without this, a creator whose videos were taken down could simply upload them again.
  const hadTrouble = await Series.exists({
    creatorId: user._id,
    $or: [{ hiddenByReports: true }, { status: 'rejected' }],
  });
  return hadTrouble ? 'pending' : 'approved';
}

// The reels feed reads only the reel's own status, so it has to follow the series.
export const showReels = (seriesId, visible) =>
  ReelItem.updateMany({ seriesId }, { $set: { status: visible ? 'approved' : 'hidden' } });

export async function hideIfReported(seriesId) {
  const reporters = await ContentReport.distinct('reporterId', {
    seriesId,
    status: 'open',
    reporterId: { $ne: null },
  });
  if (reporters.length < REPORTS_TO_HIDE) return false;
  const { modifiedCount } = await Series.updateOne(
    { _id: seriesId, status: 'approved' },
    { $set: { status: 'pending', hiddenByReports: true } }
  );
  if (!modifiedCount) return false;
  await showReels(seriesId, false);
  await invalidate('series', 'prompts', 'reels');
  logger.warn({ seriesId: String(seriesId) }, 'series hidden after reports');
  return true;
}

// A deleted creator can't answer buyers or be paid. People who bought a prompt keep it.
export async function takeDownCreator(creatorId) {
  await Promise.all([
    Series.updateMany({ creatorId }, { $set: { status: 'rejected', rejectionReason: 'Account deleted' } }),
    PromptPack.updateMany({ creatorId, status: 'active' }, { $set: { status: 'archived' } }),
    ReelItem.updateMany({ creatorId }, { $set: { status: 'hidden' } }),
  ]);
  await invalidate('series', 'prompts', 'reels');
}

// Runs once, on the first start after automatic approval was added: switches it on for a
// site that already has settings, and lets in everyone who was still waiting.
export async function turnOnAutoApproval() {
  const { modifiedCount } = await SiteSettings.updateOne(
    { key: 'global', autoApproveSeries: { $exists: false } },
    { $set: { autoApproveCreators: true, autoApproveSeries: true } }
  );
  if (!modifiedCount) return;
  const [creators, series] = await Promise.all([
    User.updateMany({ role: 'creator', creatorStatus: 'pending' }, { $set: { creatorStatus: 'approved' } }),
    Series.updateMany({ status: 'pending' }, { $set: { status: 'approved' } }),
  ]);
  logger.info(
    { creators: creators.modifiedCount, series: series.modifiedCount },
    'automatic approval is on; everyone waiting was approved'
  );
}

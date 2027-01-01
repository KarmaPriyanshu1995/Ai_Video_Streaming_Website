import { sendEmail } from '../lib/email.js';
import { sendRefund } from '../services/refunds.js';
import { deleteStored } from '../storage.js';
import { runBackup } from './backup.js';
import { prepareVideo } from './video.js';

// Each handler may run more than once, so it must be safe to repeat.
export const handlers = {
  'email.send': (payload, job) => sendEmail(payload, `job-${job._id}`),
  'video.prepare': prepareVideo,
  'media.delete': ({ folder, filename }) => deleteStored(folder, filename),
  'refund.send': sendRefund,
  'backup.daily': runBackup,
};

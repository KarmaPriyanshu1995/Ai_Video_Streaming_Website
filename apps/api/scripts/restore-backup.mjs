#!/usr/bin/env node
// Puts a backup back into the database in MONGODB_URI.
//
//   node scripts/restore-backup.mjs 2027-01-15.ndjson.gz --check   reads the file, changes nothing
//   node scripts/restore-backup.mjs 2027-01-15.ndjson.gz           restores it
//
// Get the file from the "backups" folder of the R2 bucket. Documents in the backup replace
// the ones in the database; documents made after the backup stay.
import mongoose from 'mongoose';
import { checkBackup, restoreBackup } from '../src/jobs/backup.js';

const [file, flag] = process.argv.slice(2);
if (!file) {
  console.error('Give the path of the backup file.');
  process.exit(1);
}
if (flag === '--check') {
  console.log('Complete backup:', await checkBackup(file));
} else {
  if (!process.env.MONGODB_URI) {
    console.error('Set MONGODB_URI first.');
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Restored:', await restoreBackup(file));
  await mongoose.disconnect();
}

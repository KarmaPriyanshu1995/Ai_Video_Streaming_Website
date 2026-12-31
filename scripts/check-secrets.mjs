// Fails when a secret key is in the repository, or when the website or admin panel would
// send one to browsers. Run after building both.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const KEYS = [
  /rzp_live_[A-Za-z0-9]{10}/,
  /AKIA[0-9A-Z]{16}/,
  /\bre_[A-Za-z0-9]{8}_[A-Za-z0-9]{16}/,
  /\bgh[pousr]_[A-Za-z0-9]{30}/,
  /mongodb(\+srv)?:\/\/[A-Za-z0-9_-]+:[A-Za-z0-9_%-]{6,}@/,
  /BEGIN [A-Z ]*PRIVATE KEY/,
];
const SERVER_ONLY =
  /RAZORPAY_KEY_SECRET|RAZORPAY_WEBHOOK_SECRET|JWT_SECRET|MONGODB_URI|R2_SECRET_ACCESS_KEY|RESEND_API_KEY|BREVO_API_KEY|PUBLISH_KEY|ADMIN_PASSWORD/;

const problems = [];
const scan = (file, patterns) => {
  const text = fs.readFileSync(file, 'utf8');
  if (patterns.some((p) => p.test(text))) problems.push(file);
};
const filesIn = (dir) =>
  fs.readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => path.join(f.parentPath || f.path, f.name));

const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
for (const file of tracked) {
  if (/(^|\/)\.env($|\.(?!example$))/.test(file)) problems.push(`${file} (settings file)`);
  else if (fs.existsSync(file) && fs.statSync(file).size < 2_000_000) scan(file, KEYS);
}
for (const app of ['apps/web', 'apps/admin']) {
  for (const file of filesIn(`${app}/.next/static`)) scan(file, [...KEYS, SERVER_ONLY]);
}
if (problems.length) {
  console.error(`Secret keys found in:\n${problems.join('\n')}`);
  process.exit(1);
}
console.log('No secret keys found.');

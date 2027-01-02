// The two states the demo data hides. Phone size, needs Playwright, a built website (3000)
// and admin panel (3001).
//
//   node scripts/quiet-site-check.mjs empty   the API runs with NODE_ENV=production, no R2 and no
//                                             Razorpay keys, ADMIN_EMAIL and ADMIN_PASSWORD set,
//                                             on a new empty database; build the website after it
//   node scripts/quiet-site-check.mjs down    the API is stopped
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const WEB = 'http://localhost:3000';
const ADMIN = 'http://localhost:3001';
const SHOTS = process.env.SHOTS || '/tmp/browser-check';
const mode = process.argv[2];
const PASSWORD = 'Password@123';
fs.mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch({
  args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'],
});
const context = await browser.newContext({ ...devices['iPhone 13'] });
const page = await context.newPage();
page.setDefaultTimeout(8000);
const crashes = [];
page.on('pageerror', (err) => crashes.push(`${err.message.slice(0, 150)} at ${page.url()}`));

let failed = 0;
async function check(name, run) {
  let error = '';
  crashes.length = 0;
  try {
    await run();
    if (crashes.length) error = `the page crashed: ${crashes[0]}`;
  } catch (err) {
    error = err.message.split('\n').slice(0, 3).join(' ');
  }
  if (error) {
    failed += 1;
    await page.screenshot({ path: path.join(SHOTS, `${mode}-${name.replace(/\W+/g, '-')}.png`), fullPage: true }).catch(() => {});
  }
  console.log(`${error ? 'FAIL' : 'ok  '} ${mode}: ${name}${error ? `\n       ${error}` : ''}`);
}
const ok = (value, message) => {
  if (!value) throw new Error(message);
};
const seen = (locator) => locator.first().waitFor();
async function go(address) {
  const res = await page.goto(address.startsWith('http') ? address : WEB + address);
  await page.waitForLoadState('networkidle', { timeout: 2500 }).catch(() => {});
  return res;
}
async function signUp(kind, email) {
  await go('/auth?redirect=/creator');
  await page.getByRole('button', { name: 'Create Account' }).first().click();
  await page.getByRole('button', { name: kind, exact: true }).click();
  await page.getByPlaceholder('Aarav Mehta').fill('Pehla Insaan');
  await page.getByPlaceholder('you@example.com').fill(email);
  for (const i of [0, 1]) await page.getByPlaceholder('••••••••').nth(i).fill(PASSWORD);
  await page.getByRole('switch').check();
  await page.locator('form button[type=submit]').click();
}

await check('every page opens, fits and says something', async () => {
  const addresses = ['/', '/browse', '/prompts', '/reels', '/rewards', '/creator', '/auth', '/robots.txt'];
  // Without the API the sitemap answers 500, so a search engine keeps its old copy.
  if (mode === 'empty') addresses.push('/sitemap.xml');
  for (const address of addresses) {
    const res = await go(address);
    ok(res.status() === 200, `${address} answered ${res.status()}`);
    if (address.includes('.')) continue;
    await seen(page.locator('h1'));
    const { wide, words, stuck } = await page.evaluate(() => ({
      wide: document.documentElement.scrollWidth,
      words: document.querySelector('main').innerText.length,
      stuck: document.querySelectorAll('main [aria-label^="Loading"]').length,
    }));
    ok(wide <= 391, `${address} is ${wide}px wide`);
    ok(words > 60, `${address} is nearly blank`);
    ok(stuck === 0, `${address} keeps loading`);
  }
});

if (mode === 'empty') {
  await check('the store and the videos invite the first creator', async () => {
    await go('/prompts');
    await seen(page.getByText('No prompts are on sale yet'));
    await go('/legal/terms');
    await seen(page.locator('h1'));
  });
  await check('no demo sign-in', async () => {
    await go('/auth');
    ok(!(await page.getByText('Quick Demo Access').isVisible()), 'the demo buttons are public');
    await page.getByPlaceholder('you@example.com').fill('viewer@storyloom.in');
    await page.getByPlaceholder('••••••••').fill('Demo@1234');
    await page.locator('form button[type=submit]').click();
    await seen(page.getByText(/invalid|incorrect|wrong|disabled|suspended/i));
  });
  await check('the first creator signs up, and an upload says what is wrong', async () => {
    // Like the live site before its email login is set: strangers can't sign up yet, and an
    // address in SIGNUP_TEST_EMAILS uses the fixed code.
    await signUp('Creator', 'stranger@example.com');
    await seen(page.getByText('New sign-ups are not open yet'));
    await signUp('Creator', 'first@example.com');
    await seen(page.getByText('Check your email'));
    ok(!/\(Dev\)/.test(await page.locator('main').innerText()), 'the sign-up code is shown to everybody');
    await page.getByPlaceholder('123456').fill('123456');
    await page.locator('form button[type=submit]').click();
    await seen(page.getByText('Approved Creator'));
    await seen(page.getByText('No webseries yet'));
    await page.getByRole('button', { name: 'Publish & Upload' }).click();
    await page.getByPlaceholder('e.g., Echoes of Varanasi').fill('Pehli Kahani');
    await page.getByPlaceholder('Short story premise…').fill('Shuruaat');
    await page.getByRole('button', { name: 'Publish Webseries' }).click();
    await seen(page.getByRole('status').filter({ hasText: /./ }));
    await page.getByPlaceholder('e.g., The Midnight Ferry').fill('Ek');
    const clip = path.join(SHOTS, 'tiny.mp4');
    fs.writeFileSync(clip, 'not really a video');
    await page.locator('input[type=file]').nth(1).setInputFiles(clip);
    await page.getByPlaceholder('Paste the full prompt here').fill('A paper boat drifts down a lane at dusk');
    await page.getByRole('button', { name: 'Upload Episode' }).click();
    await seen(page.getByRole('alert').filter({ hasText: 'File uploads are not available yet' }));
  });
  await check('forgotten password without an email service', async () => {
    await context.clearCookies();
    await go('/auth');
    await page.evaluate(() => localStorage.clear());
    await go('/auth');
    await page.getByRole('button', { name: 'Forgot Password?' }).click();
    await page.getByPlaceholder('you@example.com').fill('someone@example.com');
    await page.locator('form button[type=submit]').click();
    await page.waitForTimeout(1500);
    ok(!/\(Dev\)/.test(await page.locator('main').innerText()), 'the reset code is shown to everybody');
    console.log(`       it says: ${(await page.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 220)}`);
  });
  await check('the owner enters the admin panel, and every page opens', async () => {
    await go(ADMIN);
    await page.getByLabel('Email').fill(process.env.ADMIN_EMAIL);
    await page.getByLabel('Password').fill(process.env.ADMIN_PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.getByLabel('Password').waitFor({ state: 'detached' });
    for (const id of ['home', 'videos', 'videos/reports', 'people', 'people/pending', 'money', 'money/refunds', 'offers', 'ads', 'settings', 'health']) {
      await go(`${ADMIN}/#${id}`);
      await page
        .waitForFunction(() => document.querySelector('main')?.innerText.length > 20 && !document.querySelector('main [aria-label^="Loading"]'))
        .catch(() => ok(false, `admin ${id} is blank or keeps loading`));
      ok(!(await page.getByText(/could not|went wrong/i).first().isVisible().catch(() => false)), `admin ${id} shows an error`);
      ok((await page.evaluate(() => document.documentElement.scrollWidth)) <= 391, `admin ${id} is too wide`);
    }
  });
} else {
  await check('lists say there is a problem and offer another try', async () => {
    await go('/reels');
    await seen(page.getByRole('button', { name: /try again|retry/i }));
  });
  await check('signing in explains itself', async () => {
    await signUp('Viewer', 'nobody@example.com');
    const text = page.locator('main').getByText(/could not|try again|unavailable|not reach|failed/i);
    await seen(text);
    console.log(`       it says: ${await text.first().textContent()}`);
  });
  await check('a video page shows an error, not "not found"', async () => {
    const res = await go(`/series/some-series-${Date.now()}`);
    ok(res.status() === 500, `it answered ${res.status()}`);
    await seen(page.getByText('This page could not be loaded.'));
  });
  await check('the admin panel explains itself', async () => {
    await go(ADMIN);
    await page.getByLabel('Email').fill('owner@example.com');
    await page.getByLabel('Password').fill('whatever it is');
    await page.getByRole('button', { name: 'Sign in' }).click();
    const text = page.getByRole('alert').filter({ hasText: /./ });
    await seen(text);
    console.log(`       it says: ${await text.first().textContent()}`);
  });
}
await browser.close();
process.exit(failed ? 1 : 0);

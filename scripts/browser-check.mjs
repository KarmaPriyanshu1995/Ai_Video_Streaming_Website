// Uses the website and the admin panel the way people do, at phone and computer size.
//
//   MONGODB_URI=mongodb://127.0.0.1:27017/browser-check node scripts/browser-check.mjs [phone|computer]
//
// Needs Playwright, the API (5001, not production: payments are the demo kind), a built
// website (3000) and admin panel (3001), all on a fresh throw-away database with the demo
// data. It makes accounts, buys, refunds and moves dates: never point it at the live site.
// Both sizes run side by side; ONLY=refund runs the scenarios with that word in the name.
// Failures leave a picture in SHOTS (default /tmp/browser-check).
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const mongoose = createRequire(new URL('../apps/api/package.json', import.meta.url))('mongoose');

// Without a size: both at once, then the scenarios that change settings for everybody.
if (!process.argv[2]) {
  const part = (...args) =>
    new Promise((resolve) =>
      spawn(process.execPath, [process.argv[1], ...args], { stdio: 'inherit' }).on('exit', (code) => resolve(code !== 0))
    );
  const failed = await Promise.all([part('phone'), part('computer')]);
  failed.push(await part('phone', 'settings'), await part('computer', 'settings'));
  console.log(failed.some(Boolean) ? '\nSOMETHING FAILED, see above' : '\nEverything passed');
  process.exit(failed.some(Boolean) ? 1 : 0);
}

const WEB = 'http://localhost:3000';
const ADMIN = 'http://localhost:3001';
const API = 'http://localhost:5001';
const SHOTS = process.env.SHOTS || '/tmp/browser-check';
const SIZES = {
  phone: { ...devices['iPhone 13'], defaultBrowserType: undefined },
  computer: { viewport: { width: 1440, height: 900 } },
};
const PASSWORD = 'Password@123';
const PROMPT = 'A paper boat drifts down a flooded lane in Varanasi at dusk, slow dolly shot, warm lamps';
const stamp = Date.now().toString(36);
fs.mkdirSync(SHOTS, { recursive: true });

const uri = process.env.MONGODB_URI || '';
if (!/^mongodb:\/\/(127\.0\.0\.1|localhost)[:/]/.test(uri)) {
  throw new Error('Set MONGODB_URI to the local throw-away database the API is using.');
}
await mongoose.connect(uri);
const db = mongoose.connection.db;
// Covers and ad scripts from other sites are not what is being checked. Not with
// context.route(): intercepting requests makes React report hydration errors (#418).
const browser = await chromium.launch({
  args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'],
});
const results = [];
const later = []; // what the API must have done by itself a little later
const [, , size, part] = process.argv;
let pages = []; // open in the running scenario, for its pictures
let noise = []; // errors the browser reported

const ok = (value, message) => {
  if (!value) throw new Error(message);
};
const seen = async (locator, message) => {
  await locator.first().waitFor({ timeout: 10000 }).catch(() => {
    throw new Error(message || `Not on the page: ${locator}`);
  });
};
const id = (value) => new mongoose.Types.ObjectId(String(value));

function watch(page, label) {
  pages.push(page);
  page.on('pageerror', (err) => noise.push(`${err.message.slice(0, 120)} at ${page.url()}`));
  page.on('response', (res) => {
    if (res.status() >= 500 && /localhost/.test(res.url())) noise.push(`${label}: ${res.status()} ${res.url()}`);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !/Failed to load resource|ERR_/.test(msg.text())) noise.push(`${label}: ${msg.text()}`);
  });
}

async function open(extra = {}) {
  const context = await browser.newContext({ ...SIZES[size], ...extra });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  watch(page, 'page');
  return page;
}

/** Until the page answers clicks and has had a moment to ask for its data. */
async function ready(page) {
  await page.waitForFunction(() =>
    [...document.querySelectorAll('header, main, form')].some((el) => Object.keys(el).some((k) => k.startsWith('__reactProps')))
  );
  await page.waitForLoadState('networkidle', { timeout: 1500 }).catch(() => {});
}

async function go(page, address) {
  const res = await page.goto(address.startsWith('http') ? address : WEB + address, { waitUntil: 'domcontentloaded' });
  await ready(page);
  return res;
}

/** Nothing sticks out sideways, so the page does not slide on a phone. */
async function fits(page, what = page.url()) {
  const width = SIZES[size].viewport.width;
  const wide = await page.evaluate(() => document.documentElement.scrollWidth);
  ok(wide <= width + 1, `${what} is ${wide}px wide on a ${width}px screen`);
}

async function call(method, route, token, body) {
  const res = await fetch(API + route, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body && JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`${method} ${route}: ${res.status} ${data.error}`);
  return data;
}

let people = 0;
/** A new account made through the API, for scenarios that are not about signing up. */
async function person(role = 'viewer') {
  people += 1;
  const email = `p${people}-${size}-${stamp}@example.com`;
  const name = `${role === 'creator' ? 'Creator' : 'Viewer'} ${size} ${people}`;
  const { signupId, devOtp } = await call('POST', '/api/auth/register', '', {
    name,
    email,
    password: PASSWORD,
    role,
    ...(role === 'creator' ? { creatorChannelName: `${name} Films` } : {}),
  });
  const { token, user } = await call('POST', '/api/auth/register/verify', '', { signupId, otp: devOtp });
  return { email, name, token, id: user.id };
}

async function signIn(page, who, redirect = '') {
  await go(page, `/auth${redirect ? `?redirect=${encodeURIComponent(redirect)}` : ''}`);
  await page.getByPlaceholder('you@example.com').fill(who.email);
  await page.getByPlaceholder('••••••••').fill(who.password || PASSWORD);
  await page.locator('form').getByRole('button', { name: 'Sign In' }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/auth'));
}

/** The code step of signing up: outside production the page shows the code itself. */
async function enterCode(page) {
  const code = (await page.getByText(/Verification Code \(Dev\)/).textContent()).match(/\d{6}/)[0];
  await page.getByPlaceholder('123456').fill(code);
  await page.locator('form button[type=submit]').click();
}

async function signedIn(who) {
  const page = await open();
  await signIn(page, who);
  return page;
}

/** A series with one video and its prompt, made through the API. */
async function video(creator, { price = 4900, title = `Boat ${size} ${Math.random().toString(36).slice(2, 7)}` } = {}) {
  const send = async (route, fields) => {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) form.append(k, v);
    const res = await fetch(API + route, { method: 'POST', headers: { Authorization: `Bearer ${creator.token}` }, body: form });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    return data;
  };
  const { series } = await send('/api/series', { title, synopsis: 'A boat made of paper', genre: 'Drama' });
  await send('/api/episodes', {
    seriesId: series._id,
    episodeNumber: '1',
    title: 'The lane',
    videoUrl: `${API}/api/health`,
    accessType: 'free',
    fullPromptText: PROMPT,
    priceMinor: String(price),
  });
  const { packs } = await call('GET', `/api/prompts/series/${series._id}`);
  return { ...series, pack: packs[0] };
}

async function buy(buyer, packId) {
  const { order } = await call('POST', '/api/payments/razorpay/create-order', buyer.token, {
    purpose: 'prompt_pack',
    promptPackId: packId,
  });
  await call('POST', '/api/payments/razorpay/verify', buyer.token, { razorpay_order_id: order.razorpayOrderId });
  return (await call('GET', '/api/prompts/my-purchases', buyer.token)).purchases[0];
}

async function claim(page, { reason, details }) {
  await go(page, '/prompts');
  await page.getByRole('button', { name: /^My prompts/ }).click();
  await page.getByRole('button', { name: 'Problem with this prompt?' }).click();
  await page.getByLabel('What is wrong').selectOption(reason);
  if (details) await page.getByLabel('What does not match').fill(details);
  await page.getByRole('button', { name: 'Ask for a refund' }).click();
}

async function adminPage(hash = '') {
  const page = await open();
  await go(page, ADMIN);
  await page.getByLabel('Email').fill('admin@storyloom.in');
  await page.getByLabel('Password').fill('Demo@1234');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await seen(page.getByRole('heading', { level: 1, name: /home|today|hello|good/i }).or(page.locator('main h1')));
  if (hash) await visit(page, hash);
  return page;
}
async function visit(page, hash) {
  await page.goto(`${ADMIN}/#${hash}`);
  await ready(page);
}
/** On phones the search field first has to be opened from its button. */
async function search(page, text) {
  const button = page.getByRole('button', { name: 'Search videos' });
  if (await button.isVisible()) await button.click();
  await page.getByPlaceholder(/search/i).filter({ visible: true }).fill(text);
}
/** Opens the store until it lists the prompt: its first page is kept for up to a minute. */
async function findInStore(page, wanted) {
  const until = Date.now() + 75000;
  for (;;) {
    await go(page, '/prompts');
    const more = page.getByRole('button', { name: /more/i });
    for (let i = 0; i < 20 && !(await wanted.isVisible()) && (await more.isVisible()); i += 1) {
      const shown = await page.locator('article').count();
      await more.click();
      await page.waitForFunction((n) => document.querySelectorAll('article').length > n, shown);
    }
    if (await wanted.isVisible()) return;
    ok(Date.now() < until, 'a new prompt is not in the store');
    await page.waitForTimeout(3000);
  }
}
const row = (page, text) => page.locator('li, article, tr').filter({ hasText: text }).first();

async function scenario(name, run) {
  if (name.startsWith('settings:') !== (part === 'settings')) return;
  if (process.env.ONLY && !new RegExp(process.env.ONLY, 'i').test(name)) return;
  const started = Date.now();
  pages = [];
  noise = [];
  let error = '';
  try {
    await run();
    if (noise.length) error = `the browser reported: ${[...new Set(noise)].slice(0, 3).join(' | ')}`;
  } catch (err) {
    error = err.message.split('\n').slice(0, 4).join(' ');
    if (noise.length) error += ` (browser: ${noise[0]})`;
  }
  if (error) {
    for (const [i, page] of pages.entries()) {
      const file = path.join(SHOTS, `${size}-${name.replace(/\W+/g, '-')}-${i}.png`);
      await page.screenshot({ path: file }).catch(() => {});
    }
  }
  for (const context of browser.contexts()) await context.close();
  results.push({ size, name, error });
  console.log(`${error ? 'FAIL' : 'ok  '} ${size} ${name} (${((Date.now() - started) / 1000).toFixed(1)}s)${error ? `\n       ${error}` : ''}`);
}

/** A short real video, drawn and recorded by the browser. */
async function makeVideo() {
  const file = path.join(SHOTS, 'clip.webm');
  const page = await (await browser.newContext()).newPage();
  const data = await page.evaluate(async () => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 320, height: 180 });
    const pen = canvas.getContext('2d');
    const recorder = new MediaRecorder(canvas.captureStream(15), { mimeType: 'video/webm;codecs=vp8' });
    const parts = [];
    recorder.ondataavailable = (e) => parts.push(e.data);
    const done = new Promise((resolve) => (recorder.onstop = resolve));
    recorder.start();
    for (let i = 0; i < 30; i += 1) {
      pen.fillStyle = `hsl(${i * 12} 70% 50%)`;
      pen.fillRect(0, 0, 320, 180);
      await new Promise((r) => setTimeout(r, 50));
    }
    recorder.stop();
    await done;
    return [...new Uint8Array(await new Blob(parts).arrayBuffer())];
  });
  fs.writeFileSync(file, Buffer.from(data));
  await page.context().close();
  return file;
}
const clip = await makeVideo();
const poster = path.join(SHOTS, 'poster.png');
{
  const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
  await page.setContent('<body style="background:#b4532a">');
  await page.screenshot({ path: poster });
  await page.context().close();
}

// Pages are kept for up to a minute, so what the store must show is made first.
const stockMaker = part ? null : await person('creator');
const stock = stockMaker && [await video(stockMaker), await video(stockMaker, { price: 9900 }), await video(stockMaker)];

{
  await scenario('every public page opens and fits', async () => {
    const page = await open();
    const { series } = await call('GET', '/api/series?limit=1');
    const addresses = ['/', '/browse', '/reels', '/prompts', '/auth', '/rewards', '/creator', `/series/${series[0].slug}`];
    for (const slug of ['terms', 'privacy', 'creator-guidelines', 'cookies-refund']) addresses.push(`/legal/${slug}`);
    for (const kind of ['prompts', 'series']) addresses.push(`/${kind}/${stock[0].slug}/episode-1`);
    addresses.push(`/studios/${stockMaker.id}`);
    for (const address of addresses) {
      const res = await go(page, address);
      ok(res.status() === 200, `${address} answered ${res.status()}`);
      await seen(page.locator('h1'), `${address} has no heading`);
      await fits(page, address);
    }
    ok((await go(page, '/ads')).status() === 404, 'the Ad Manager is open before phase two');
    ok((await go(page, '/no-such-page')).status() === 404, 'a wrong address should answer 404');
    ok((await go(page, '/series/no-such-series')).status() === 404, 'a wrong series should answer 404');
  });

  await scenario('sign up, mistakes, sign out, sign in again', async () => {
    const page = await open();
    const email = `new-${size}-${stamp}@example.com`;
    await go(page, '/auth');
    await page.getByRole('button', { name: 'Create Account' }).first().click();
    await page.getByPlaceholder('Aarav Mehta').fill('Nayi Viewer');
    await page.getByPlaceholder('you@example.com').fill(email);
    await page.getByPlaceholder('••••••••').nth(0).fill(PASSWORD);
    await page.getByPlaceholder('••••••••').nth(1).fill('something else');
    const submit = page.locator('form button[type=submit]');
    await submit.click();
    await seen(page.getByText('Passwords do not match.'));
    await page.getByPlaceholder('••••••••').nth(1).fill(PASSWORD);
    await submit.click();
    await seen(page.getByText('Please accept the Terms'));
    await page.getByRole('switch').check();
    await submit.click();
    await seen(page.getByText('Check your email'));
    ok(await page.getByPlaceholder('123456').evaluate((el) => {
      const box = el.getBoundingClientRect();
      return box.top >= 0 && box.bottom <= window.innerHeight;
    }), 'the code box is off the screen');
    await page.getByPlaceholder('123456').fill('000000');
    await submit.click();
    await seen(page.getByText('Invalid or expired verification code'));
    await fits(page, 'the code step');
    await enterCode(page);
    await page.waitForURL(`${WEB}/`);
    await page.getByRole('button', { name: 'Sign out' }).click();
    await seen(page.getByRole('link', { name: 'Sign in' }));
    await signIn(page, { email, password: PASSWORD });
    await page.reload();
    await seen(page.getByRole('button', { name: 'Sign out' }), 'a reload signed the visitor out');

    const other = await open();
    await go(other, '/auth');
    await other.getByPlaceholder('you@example.com').fill(email);
    await other.getByPlaceholder('••••••••').fill('wrong password');
    await other.locator('form button[type=submit]').click();
    await seen(other.getByText(/invalid|incorrect|wrong/i), 'a wrong password shows no message');
  });

  await scenario('forgotten password', async () => {
    const who = await person();
    const page = await open();
    await go(page, '/auth');
    await page.getByRole('button', { name: 'Forgot Password?' }).click();
    await page.getByPlaceholder('you@example.com').fill(who.email);
    await page.locator('form button[type=submit]').click();
    const code = (await page.getByText(/Verification Code \(Dev\)/).textContent()).match(/\d{6}/)[0];
    await page.getByPlaceholder('123456').fill(code);
    for (const i of [0, 1]) await page.getByPlaceholder('••••••••').nth(i).fill('NewPassword@9');
    await page.locator('form button[type=submit]').click();
    await seen(page.getByRole('button', { name: 'Sign out' }));
    await call('POST', '/api/auth/login', '', { email: who.email, password: 'NewPassword@9' });
  });

  const maker = { email: `maker-${size}-${stamp}@example.com` };
  const title = `Kaagaz Ki Naav ${size}`;
  let slug = '';
  await scenario('a new creator publishes a series and a video with its prompt', async () => {
    const page = await open();
    await go(page, '/auth?redirect=/creator');
    await page.getByRole('button', { name: 'Create Account' }).first().click();
    await page.getByRole('button', { name: 'Creator', exact: true }).click();
    await page.getByPlaceholder('Aarav Mehta').fill('Naya Creator');
    await page.getByPlaceholder('Mehta AI Studios').fill(`Naav Films ${size}`);
    await page.getByPlaceholder('you@example.com').fill(maker.email);
    for (const i of [0, 1]) await page.getByPlaceholder('••••••••').nth(i).fill(PASSWORD);
    await page.getByRole('switch').check();
    await page.locator('form button[type=submit]').click();
    await enterCode(page);
    await seen(page.getByText('Approved Creator'), 'a new creator is not approved by itself');
    await seen(page.getByText('No webseries yet'));
    await fits(page, 'the empty Creator Studio');

    await page.getByRole('button', { name: 'Publish & Upload' }).click();
    await fits(page, 'the upload page');
    await page.getByPlaceholder('e.g., Echoes of Varanasi').fill(title);
    await page.getByPlaceholder('Short story premise…').fill('Ek kaagaz ki naav ka safar');
    await page.locator('input[type=file]').nth(0).setInputFiles(poster);
    await page.getByRole('button', { name: 'Publish Webseries' }).click();
    await seen(page.getByRole('status').filter({ hasText: /./ }), 'no message after publishing a series');
    const picked = page.locator('form').filter({ hasText: '2. Upload Episode' }).locator('select').first();
    await page.waitForFunction((t) => [...document.querySelectorAll('select')].some((s) => s.selectedOptions[0]?.text.startsWith(t)), title);
    ok((await picked.locator('option:checked').textContent()).includes('approved'), 'the new series is not live by itself');

    await page.getByPlaceholder('e.g., The Midnight Ferry').fill('Pehla safar');
    await page.locator('input[type=file]').nth(1).setInputFiles(clip);
    const upload = page.getByRole('button', { name: 'Upload Episode' });
    await upload.click();
    ok(await page.evaluate(() => document.activeElement.validationMessage !== ''), 'a video without a prompt was accepted');
    await page.getByPlaceholder('Paste the full prompt here').fill(PROMPT);
    await page.getByRole('button', { name: '₹49', exact: true }).click();
    await upload.click();
    await seen(page.getByRole('status').filter({ hasText: /live|uploaded|published/i }), 'no message after uploading a video');
    ok(await page.getByRole('status').first().evaluate((el) => {
      const box = el.getBoundingClientRect();
      return box.top >= 0 && box.bottom <= window.innerHeight;
    }), 'the answer to an upload is off the screen');

    // The same number again is refused, and the page says why.
    await page.getByPlaceholder('e.g., The Midnight Ferry').fill('Dobara');
    await page.locator('input[type=number]').nth(1).fill('1');
    await page.locator('input[type=file]').nth(1).setInputFiles(clip);
    await page.getByPlaceholder('Paste the full prompt here').fill(PROMPT);
    await upload.click();
    await seen(page.getByRole('alert').filter({ hasText: 'already exists' }));
    maker.token = (await call('POST', '/api/auth/login', '', { email: maker.email, password: PASSWORD })).token;
    slug = (await call('GET', `/api/series?q=${encodeURIComponent(title)}`)).series[0].slug;
  });

  await scenario('a wrong file gives its reason on the page', async () => {
    const page = await signedIn(maker);
    await go(page, '/creator');
    await page.getByRole('button', { name: 'Publish & Upload' }).click();
    const wrong = path.join(SHOTS, `big-${size}.txt`);
    fs.writeFileSync(wrong, Buffer.alloc(20 * 1024 * 1024, 'x'));
    await page.getByPlaceholder('e.g., The Midnight Ferry').fill('Galat file');
    await page.locator('input[type=number]').nth(1).fill('7');
    await page.locator('input[type=file]').nth(1).setInputFiles(wrong);
    await page.getByPlaceholder('Paste the full prompt here').fill(PROMPT);
    await page.getByRole('button', { name: 'Upload Episode' }).click();
    await seen(page.getByRole('alert').filter({ hasText: 'MP4, MOV, or WebM' }), 'a wrong file gets no reason');
  });

  await scenario('a file over the limit is refused before the upload', async () => {
    const page = await signedIn(maker);
    await go(page, '/creator');
    await page.getByRole('button', { name: 'Publish & Upload' }).click();
    await page.getByPlaceholder('e.g., The Midnight Ferry').fill('Bahut badi');
    await page.locator('input[type=number]').nth(1).fill('8');
    const big = path.join(SHOTS, `big-${size}.mp4`);
    fs.closeSync(fs.openSync(big, 'w'));
    fs.truncateSync(big, 260 * 1024 * 1024);
    await page.locator('input[type=file]').nth(1).setInputFiles(big);
    await page.getByPlaceholder('Paste the full prompt here').fill(PROMPT);
    await page.getByRole('button', { name: 'Upload Episode' }).click();
    await seen(page.getByRole('alert').filter({ hasText: 'too big' }));
    fs.rmSync(big);
  });

  await scenario('a movie, a single reel and a reel collection can be uploaded', async () => {
    const page = await signedIn(maker);
    await go(page, '/creator');
    await page.getByRole('button', { name: 'Publish & Upload' }).click();
    await page.getByRole('button', { name: /^Movie/ }).click();
    await page.getByPlaceholder('e.g., Raat Ki Rani').fill(`Film ${size}`);
    await page.getByPlaceholder('Short story premise…').fill('Ek raat');
    await page.getByRole('button', { name: 'Create Movie' }).click();
    await seen(page.getByRole('status').filter({ hasText: /./ }));
    await fits(page, 'the movie form');
    await page.getByPlaceholder('e.g., Part 1, The Beginning').fill('Bhaag 1');
    await page.locator('input[type=file]').nth(1).setInputFiles(clip);
    await page.getByPlaceholder('Paste the full prompt here').fill(PROMPT);
    await page.getByRole('button', { name: 'Upload Part' }).click();
    await seen(page.getByRole('status').filter({ hasText: /part|live|upload/i }));

    await page.getByRole('button', { name: /^Short \/ Reel/ }).click();
    await page.getByPlaceholder('e.g., Chai at Sunrise').fill(`Chai ${size}`);
    await page.locator('input[type=file]').first().setInputFiles(clip);
    await page.getByPlaceholder('Paste the full prompt here').fill(PROMPT);
    await page.getByRole('button', { name: 'Free', exact: true }).click();
    await page.getByRole('button', { name: 'Publish Reel' }).click();
    await seen(page.getByRole('status').filter({ hasText: /reel/i }));
    await fits(page, 'the reel form');

    await page.getByRole('button', { name: /^Reel Series/ }).click();
    await page.getByPlaceholder('e.g., Midnight Stories, Chapter Reels').fill(`Raatein ${size}`);
    await page.getByRole('button', { name: 'Create Reel Collection' }).click();
    await seen(page.getByRole('status').filter({ hasText: /collection|series/i }));
    await page.getByPlaceholder('e.g., Chapter 1, The Chase').fill('Chapter 1');
    await page.locator('input[type=file]').nth(1).setInputFiles(clip);
    await page.getByPlaceholder('Paste the full prompt here').fill(PROMPT);
    await page.getByRole('button', { name: 'Upload Reel to Collection' }).click();
    await seen(page.getByRole('status').filter({ hasText: /reel/i }));
    await fits(page, 'the reel collection form');
  });

  await scenario('search, watch, save, and buy from the video page after signing in', async () => {
    const who = await person();
    const page = await open();
    await go(page, '/browse');
    await search(page, title);
    await seen(page.getByRole('link', { name: new RegExp(title) }));
    await page.getByRole('link', { name: new RegExp(title) }).first().click();
    await seen(page.getByRole('heading', { level: 1, name: new RegExp(title) }));
    await page.waitForFunction(() => document.querySelector('video')?.readyState >= 1, null, { timeout: 10000 }).catch(() => {
      throw new Error('the uploaded video does not load');
    });
    await fits(page, 'the video page');
    ok(!(await page.content()).includes(PROMPT), 'the paid prompt is in the page before paying');
    await page.getByRole('button', { name: /Buy prompt/ }).click();
    await page.waitForURL(/\/auth/);
    await page.getByPlaceholder('you@example.com').fill(who.email);
    await page.getByPlaceholder('••••••••').fill(PASSWORD);
    await page.locator('form button[type=submit]').click();
    await page.waitForURL(new RegExp(`/series/${slug}`));
    await page.getByRole('button', { name: /Buy prompt/ }).click();
    await seen(page.getByText(PROMPT), 'the prompt does not appear after paying');
    await page.getByRole('button', { name: 'Watchlist' }).click();
    await seen(page.getByRole('button', { name: 'Saved' }));
    await go(page, '/browse');
    await search(page, 'zzzz nothing like this');
    await seen(page.getByText(/no |nothing/i));
  });

  await scenario('a free prompt from Reels, a like and a comment', async () => {
    const page = await signedIn(await person());
    await go(page, '/reels');
    const reel = page.locator('article').filter({ hasText: `Chai ${size}` }).first();
    await seen(reel);
    await reel.getByRole('button', { name: /Director/ }).click();
    await seen(reel.getByText(PROMPT));
    await reel.getByRole('button', { name: /Comment/ }).click();
    await reel.getByLabel('Comment').fill('Bahut hi sundar video banayi hai aapne');
    await reel.getByRole('button', { name: 'Post' }).click();
    await seen(page.getByText(/Viewer Points earned|Engage|watch/i));
    await fits(page, 'Reels');
  });

  await scenario('unlock an episode with an ad, and rewards', async () => {
    const page = await signedIn(await person());
    await go(page, '/series/jaipur-clockwork');
    await page.locator('aside a').filter({ hasText: 'Watch Ad' }).first().click();
    const start = page.getByRole('button', { name: /Watch Short Ad to Unlock/ });
    if (!(await start.waitFor({ timeout: 1500 }).then(() => true, () => false))) {
      await page.getByRole('button', { name: /Unlock Episode/ }).click();
    }
    await fits(page, 'the unlock dialog');
    await start.click();
    await start.waitFor({ state: 'detached', timeout: 20000 });
    await page.getByText(/Unlocking/).waitFor({ state: 'detached', timeout: 20000 });
    await seen(page.locator('aside').getByText('Unlocked', { exact: true }), 'the episode is not unlocked after the ad');
    await go(page, '/rewards');
    await fits(page, 'Rewards');
  });

  await scenario('refund: the creator agrees', async () => {
    const creator = await person('creator');
    const buyer = await person();
    const made = await video(creator);
    await buy(buyer, made.pack._id);
    const page = await signedIn(buyer);
    await claim(page, { reason: 'missing' });
    await seen(page.getByText(/The prompt is there/), 'a wrong "missing" claim gives no reason');
    await claim(page, { reason: 'wrong_video', details: 'The video has a boat, the prompt has a car.' });
    await seen(page.getByText(/The creator has until/));
    await fits(page, 'the refund list');
    const studio = await signedIn(creator);
    await go(studio, '/creator');
    await seen(studio.getByText('Needs your answer'));
    await fits(studio, 'the refund claim');
    await studio.getByRole('button', { name: /refund/i }).first().click();
    await seen(studio.getByText(/Refunded/));
    for (let i = 0; i < 20; i += 1) {
      await go(page, '/prompts');
      await page.getByRole('button', { name: /^My prompts/ }).click();
      if (await page.getByText(/Money sent back/).isVisible()) break;
      await page.waitForTimeout(500);
    }
    await seen(page.getByText(/Money sent back/));
    await seen(page.getByRole('button', { name: 'My prompts (0)' }), 'a refunded prompt can still be read');
    const earned = await call('GET', '/api/earnings', creator.token);
    ok(earned.onHoldMinor === 0 && earned.availableMinor === 0, 'the creator keeps the money of a refunded sale');
  });

  await scenario('refund: the creator disagrees, and time closes it', async () => {
    const creator = await person('creator');
    const buyer = await person();
    await buy(buyer, (await video(creator)).pack._id);
    const page = await signedIn(buyer);
    await claim(page, { reason: 'wrong_video', details: 'This is about something else entirely.' });
    await seen(page.getByText(/The creator has until/));
    const studio = await signedIn(creator);
    await go(studio, '/creator');
    await studio.getByLabel('Message to the buyer').fill('Prompt sahi hai, dobara dekhiye.');
    await studio.getByRole('button', { name: /right|disagree|correct/i }).first().click();
    await seen(studio.getByText(/You disagreed/));
    await go(page, '/prompts');
    await page.getByRole('button', { name: /^My prompts/ }).click();
    await seen(page.getByText(/The creator says the prompt is right/));
    await seen(page.getByText(/dobara dekhiye/));
    await seen(page.getByText(PROMPT), 'the buyer lost the prompt while the claim is open');
    await db.collection('refunds').updateOne({ buyerUserId: id(buyer.id) }, { $set: { closesAt: new Date(Date.now() - 1000) } });
    later.push(async () => {
      const { refunds } = await call('GET', '/api/refunds/mine', buyer.token);
      ok(refunds[0].status === 'declined', `a contested claim past its time is ${refunds[0].status}`);
    });
  });

  await scenario('refund: three buyers complain, and the prompt leaves the store', async () => {
    const creator = await person('creator');
    const made = await video(creator);
    for (let i = 0; i < 3; i += 1) {
      const buyer = await person();
      await buy(buyer, made.pack._id);
      const page = await signedIn(buyer);
      await claim(page, { reason: 'wrong_video', details: 'The prompt describes another video.' });
      await seen(page.getByText(i < 2 ? /The creator has until/ : /Refund approved|Money sent back/));
    }
    const { packs } = await call('GET', '/api/prompts?limit=100');
    ok(!packs.some((p) => p._id === made.pack._id), 'the prompt is still on sale');
  });

  await scenario('refund: missing prompt, and one that is too late', async () => {
    const creator = await person('creator');
    const buyer = await person();
    const made = await video(creator);
    await buy(buyer, made.pack._id);
    await db.collection('promptpacks').updateOne({ _id: id(made.pack._id) }, { $set: { fullPromptText: '' } });
    const page = await signedIn(buyer);
    await claim(page, { reason: 'missing' });
    await seen(page.getByText(/Refund approved|Money sent back/));
    const late = await person();
    await buy(late, (await video(creator)).pack._id);
    await db.collection('promptpurchases').updateOne({ buyerUserId: id(late.id) }, { $set: { createdAt: new Date(Date.now() - 8 * 86400000) } });
    const latePage = await signedIn(late);
    await go(latePage, '/prompts');
    await latePage.getByRole('button', { name: 'My prompts (1)' }).click();
    await seen(latePage.getByText(PROMPT));
    ok(!(await latePage.getByText('Problem with this prompt?').isVisible()), 'a refund is offered after 7 days');
  });

  await scenario('refund: the creator stays silent', async () => {
    const buyer = await person();
    await buy(buyer, (await video(await person('creator'))).pack._id);
    const page = await signedIn(buyer);
    await claim(page, { reason: 'wrong_video', details: 'The prompt is about a train.' });
    await seen(page.getByText(/The creator has until/));
    await db.collection('refunds').updateOne({ buyerUserId: id(buyer.id) }, { $set: { respondBy: new Date(Date.now() - 1000) } });
    later.push(async () => {
      const { refunds } = await call('GET', '/api/refunds/mine', buyer.token);
      ok(refunds[0].status === 'refunded', `a claim the creator ignored is ${refunds[0].status}`);
    });
  });

  await scenario('earnings: ask for a payout, the admin pays one and rejects one', async () => {
    const creator = await person('creator');
    const made = await video(creator, { price: 99900 });
    const studio = await signedIn(creator);
    const admin = await adminPage();
    for (const paid of [false, true]) {
      if (!paid) {
        await buy(await person(), made.pack._id);
        await go(studio, '/creator');
        await seen(studio.getByText('₹799.20').first(), 'the creator does not see 80% of ₹999');
        ok(await studio.getByRole('button', { name: /^Request/ }).isDisabled(), 'money on hold can be withdrawn');
        await db.collection('creatorledgers').updateMany({ creatorId: id(creator.id) }, { $set: { availableAt: new Date(Date.now() - 1000) } });
      }
      await go(studio, '/creator');
      await studio.getByLabel('UPI ID').fill('not a upi id');
      await studio.getByRole('button', { name: 'Request ₹799.20' }).click();
      await seen(studio.getByText(/UPI/i).filter({ hasText: /valid|enter/i }));
      await studio.getByLabel('UPI ID').fill('naav@okbank');
      await studio.getByRole('button', { name: 'Request ₹799.20' }).click();
      await seen(studio.getByText('Payout requested.'));
      await fits(studio, 'earnings');

      await visit(admin, 'home');
      await visit(admin, 'money');
      await admin.reload();
      const line = row(admin, `${creator.name} Films`);
      await seen(line, 'the payout request is not in the admin panel');
      await fits(admin, 'admin Money');
      await line.getByRole('button', { name: paid ? 'Mark as paid' : 'Reject' }).click();
      const dialog = admin.getByRole('dialog');
      await dialog.getByRole('textbox').fill(paid ? 'UTR123456' : 'UPI galat hai');
      await fits(admin, 'the payout dialog');
      await dialog.getByRole('button', { name: paid ? 'Mark as paid' : 'Reject payout' }).click();
      await dialog.waitFor({ state: 'detached' });
      await go(studio, '/creator');
      await seen(studio.getByText(paid ? /Ref UTR123456/ : /UPI galat hai/));
    }
    const earned = await call('GET', '/api/earnings', creator.token);
    ok(earned.paidMinor === 79920 && earned.availableMinor === 0, 'the paid amount is wrong');
  });

  await scenario('a creator removes a prompt only by holding the button', async () => {
    const page = await signedIn(stockMaker);
    const card = page.locator('article').filter({ hasText: stock[2].title });
    await findInStore(page, card);
    const button = card.getByRole('button', { name: /Hold to remove/ });
    await button.click({ delay: 300 });
    ok(await card.isVisible(), 'a short press already removed the prompt');
    await button.click({ delay: 1200 });
    await seen(page.getByText('Removed from the store.'));
    ok(!(await card.isVisible()), 'the prompt is still in the store');
  });

  await scenario('three reports hide a series, and the admin brings it back', async () => {
    const made = await video(await person('creator'));
    const guest = await open();
    await go(guest, `/series/${made.slug}`);
    await guest.getByRole('button', { name: 'Report' }).click();
    await guest.getByRole('menuitem', { name: 'Spam' }).click();
    await seen(guest.getByRole('status').or(guest.getByRole('alert').filter({ hasText: /./ })).first());
    for (let i = 0; i < 3; i += 1) {
      const page = await signedIn(await person());
      await go(page, `/series/${made.slug}`);
      await page.getByRole('button', { name: 'Report' }).click();
      await page.getByRole('menuitem', { name: 'Spam' }).click();
      await seen(page.getByText('Report submitted'));
      await page.context().close();
    }
    const status = async (base) => (await fetch(`${base}/series/${made.slug}`)).status;
    ok((await status(`${API}/api`)) === 404, 'a series with three reports is still public');
    const admin = await adminPage('videos/reports');
    await row(admin, made.title).getByRole('button', { name: 'Watch and decide' }).click();
    await fits(admin, 'the watch dialog');
    await admin.getByRole('dialog').getByRole('button', { name: 'Approve' }).click();
    await admin.getByRole('dialog').waitFor({ state: 'detached' });
    ok((await call('GET', `/api/series/${made.slug}`)).series, 'the series did not come back');
    await visit(admin, 'videos/approved');
    await row(admin, made.title).getByRole('button', { name: 'Watch' }).click();
    await admin.getByRole('dialog').getByRole('textbox').fill('Copyright');
    await admin.getByRole('dialog').getByRole('button', { name: 'Take down' }).click();
    await admin.getByRole('dialog').waitFor({ state: 'detached' });
    ok((await status(`${API}/api`)) === 404, 'a series that was taken down is still public');
    later.push(async () => ok((await status(WEB)) === 404, 'the page of a series that was taken down is still public'));
  });

  await scenario('admin: every page and tab opens and fits', async () => {
    const wrong = await open();
    await go(wrong, ADMIN);
    await wrong.getByLabel('Email').fill((await person()).email);
    await wrong.getByLabel('Password').fill(PASSWORD);
    await wrong.getByRole('button', { name: 'Sign in' }).click();
    await seen(wrong.getByRole('alert'), 'a viewer can enter the admin panel');
    const admin = await adminPage();
    for (const page of ['home', 'videos', 'people', 'money', 'offers', 'ads', 'settings', 'health']) {
      await visit(admin, page);
      await fits(admin, `admin ${page}`);
      const tabs = await admin.getByRole('navigation', { name: 'Sections of this page' }).getByRole('link').evaluateAll((l) => l.map((a) => a.getAttribute('href')));
      for (const tab of tabs) {
        await visit(admin, tab.replace(/^#/, ''));
        await fits(admin, `admin ${tab}`);
      }
      const broken = admin.getByText(/could not be loaded|went wrong|Try again/i);
      ok(!(await broken.first().isVisible().catch(() => false)), `admin ${page} shows an error`);
    }
    if (size === 'phone') {
      await admin.getByRole('button', { name: /More/ }).click();
      await admin.getByRole('dialog').getByRole('link', { name: 'Settings' }).click();
      await seen(admin.getByRole('heading', { name: 'Settings' }));
    }
  });

  await scenario('admin: suspend an account and lift it', async () => {
    const who = await person();
    const page = await signedIn(who);
    const admin = await adminPage('people');
    await admin.getByLabel('Search people').fill(who.email);
    await row(admin, who.email).getByRole('button', { name: 'Details' }).click();
    await admin.getByRole('dialog').getByRole('button', { name: 'Suspend account' }).click();
    await admin.getByRole('dialog').getByRole('button', { name: 'Suspend account' }).click();
    await seen(admin.getByText(/is suspended/));
    await go(page, '/prompts');
    await seen(page.getByRole('link', { name: 'Sign in' }), 'a suspended visitor is still signed in');
    await row(admin, who.email).getByRole('button', { name: 'Details' }).click();
    await admin.getByRole('dialog').getByRole('button', { name: 'Lift suspension' }).click();
    await seen(admin.getByText(/can sign in again/));
    await call('POST', '/api/auth/login', '', { email: who.email, password: PASSWORD });
  });

  await scenario('settings: auto approval off, approve by hand, and on again', async () => {
    const admin = await adminPage('settings');
    const names = ['Approve creators automatically', 'Approve videos automatically'];
    const toggle = async (name) => {
      const control = admin.getByLabel(name);
      await control.click();
      await admin.waitForTimeout(800);
    };
    try {
      await toggle(names[1]);
      await toggle(names[0]);
      const creator = await person('creator');
      const studio = await signedIn(creator);
      await go(studio, '/creator');
      await seen(studio.getByText('Status: pending'));
      await visit(admin, 'people/pending');
      await row(admin, creator.email).getByRole('button', { name: 'Approve' }).click();
      await seen(admin.getByText(/can publish now/));
      const made = await call('POST', '/api/series', creator.token, { title: `Wait ${size} ${stamp}`, synopsis: 'x', genre: 'Drama' });
      ok(made.series.status === 'pending', 'a series went live with auto approval off');
      await visit(admin, 'videos/pending');
      await row(admin, made.series.title).getByRole('button', { name: 'Approve' }).click();
      await seen(admin.getByText(/is live/));
    } finally {
      await visit(admin, 'settings');
      await admin.reload();
      for (const name of names) {
        const control = admin.getByLabel(name);
        await control.waitFor();
        const on = (await control.getAttribute('aria-checked')) ?? String(await control.isChecked());
        if (on !== 'true') await toggle(name);
      }
    }
    const after = await person('creator');
    const me = await call('GET', '/api/auth/me', after.token);
    ok(me.user.creatorStatus === 'approved', 'auto approval did not come back on');
  });

  await scenario('admin: make, refuse a double, and delete an offer code', async () => {
    const admin = await adminPage('offers');
    const code = `TEST${size.toUpperCase().slice(0, 4)}${stamp.slice(-4).toUpperCase()}`;
    for (const twice of [false, true]) {
      if (!(await admin.getByLabel('Code').isVisible().catch(() => false))) {
        await admin.getByRole('button', { name: /new|add|create/i }).first().click();
      }
      await admin.getByLabel('Code').fill(code);
      await admin.getByLabel('Title').fill('Testing offer');
      await fits(admin, 'the offer form');
      await admin.getByRole('dialog').or(admin.locator('form')).getByRole('button', { name: /create|save|add/i }).last().click();
      await seen(twice ? admin.getByText('This code already exists.') : row(admin, code));
    }
    await admin.keyboard.press('Escape');
    await row(admin, code).getByRole('button', { name: /delete/i }).click();
    const sure = admin.getByRole('dialog').getByRole('button', { name: /delete/i });
    if (await sure.isVisible().catch(() => false)) await sure.click();
    await seen(admin.getByText(`${code} was deleted.`));
  });

  await scenario('buy from the store and from the prompt page, then sign out', async () => {
    const [one, two] = stock;
    const page = await signedIn(await person());
    const card = page.locator('article').filter({ hasText: one.title });
    await findInStore(page, card);
    await card.getByRole('button', { name: /Buy/ }).click();
    await seen(page.getByText('Unlocked! Your prompt is below.'));
    await seen(page.getByText(PROMPT));
    await fits(page, 'My prompts');
    const other = page.locator('article').filter({ hasText: two.title });
    await findInStore(page, other);
    await other.getByRole('link').first().click();
    await page.getByRole('button', { name: /Buy this prompt for ₹99/ }).click();
    await seen(page.getByText(PROMPT));
    await fits(page, 'a prompt page');
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.getByText(PROMPT).waitFor({ state: 'detached' }).catch(() => {
      throw new Error('a bought prompt stays on the screen after signing out');
    });
  });
}

// The API looks at overdue refunds, and the website at its pages, once a minute.
await scenario('a minute later: overdue refunds are settled, taken down pages are gone', async () => {
  const until = Date.now() + 90000;
  for (const check of later) {
    for (;;) {
      try {
        await check();
        break;
      } catch (err) {
        if (Date.now() > until) throw err;
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
  }
});

await browser.close();
await mongoose.disconnect();
const failed = results.filter((r) => r.error);
console.log(`\n${results.length - failed.length} of ${results.length} scenarios passed`);
process.exit(failed.length ? 1 : 0);

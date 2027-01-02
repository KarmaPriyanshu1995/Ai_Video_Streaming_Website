// Accessibility, dead links, speed and load, on the same local copy of the site that
// scripts/browser-check.mjs uses. npm run test:all starts it; never point it at the live site.
import { createRequire } from 'node:module';
import fs from 'node:fs';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const AXE = fs.readFileSync(new URL('../apps/web/node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');
const WEB = 'http://localhost:3000';
const ADMIN = 'http://localhost:3001';
const API = 'http://localhost:5001';
const SIZES = { phone: devices['iPhone 13'], computer: { viewport: { width: 1440, height: 900 } } };
const SLOWEST_PAGE_MS = 2500; // Google's limit for a good "largest contentful paint"
const SLOWEST_ANSWER_MS = 500;

let failed = 0;
function report(name, problems, note = '') {
  if (problems.length) failed += 1;
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${name}${note && ` (${note})`}`);
  for (const p of problems.slice(0, 30)) console.log(`       ${p}`);
}

// Dead links: every link on the site, followed from page to page.
const pages = new Map([['/', 'start']]);
const dead = [];
for (const [address, from] of pages) {
  if (pages.size > 300) break;
  const res = await fetch(WEB + address);
  if (res.status !== 200) dead.push(`${address} answers ${res.status} (link on ${from})`);
  if (!/html/.test(res.headers.get('content-type') || '')) continue;
  for (const [, href] of (await res.text()).matchAll(/<a\b[^>]*?\shref="([^"]+)"/g)) {
    const url = new URL(href.replaceAll('&amp;', '&'), WEB + address);
    const next = url.pathname + url.search;
    if (url.origin === WEB && !pages.has(next)) pages.set(next, address);
  }
}
report('no dead links', dead, `${pages.size} addresses`);

// One page of each kind is enough for accessibility and speed.
const kind = (address) => address.split('?')[0].replace(/^\/(series|prompts|studios|legal)\/[^/]+(\/[^/]+)?$/, (_, a, b) => `/${a}/x${b ? '/y' : ''}`);
const kinds = new Map([['/auth', '/auth'], ['/creator', '/creator'], ['/rewards', '/rewards'], ['/nothing-here', '/nothing-here']]);
for (const address of pages.keys()) if (!kinds.has(kind(address))) kinds.set(kind(address), address);

// The admin's health page lists requests by address; a long one makes its table scroll on phones.
await fetch(`${API}/api/referrals/status/${'0'.repeat(20)}`);
await fetch(`${API}/api/series/creator/${'0'.repeat(24)}/public`);

const browser = await chromium.launch({
  args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'],
});
async function barriers(page, where) {
  await page.evaluate(AXE);
  const { violations } = await page.evaluate(() =>
    window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })
  );
  return violations
    .filter((v) => ['serious', 'critical'].includes(v.impact))
    .map((v) => `${where}: ${v.help} [${v.id}], ${v.nodes.length} places, first ${v.nodes[0].target.join(' ')} ${(v.nodes[0].any[0]?.message || '').slice(0, 160)}`);
}
for (const [size, options] of Object.entries(SIZES)) {
  const found = [];
  const slow = [];
  let slowest = 0;
  // Less motion: a half faded-in text has too little contrast only for a moment.
  const context = await browser.newContext({ ...options, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const settle = () => page.waitForLoadState('networkidle', { timeout: 2000 }).catch(() => {});
  for (const address of kinds.values()) {
    await page.goto(WEB + address);
    await settle();
    const lcp = await page.evaluate(
      () =>
        new Promise((resolve) => {
          new PerformanceObserver((list) => resolve(list.getEntries().at(-1).startTime)).observe({
            type: 'largest-contentful-paint',
            buffered: true,
          });
          setTimeout(() => resolve(0), 1000);
        })
    );
    slowest = Math.max(slowest, lcp);
    if (lcp > SLOWEST_PAGE_MS) slow.push(`${address} shows its main content after ${Math.round(lcp)} ms`);
    found.push(...(await barriers(page, address)));
  }
  await page.goto(ADMIN);
  await settle();
  found.push(...(await barriers(page, 'admin sign-in')));
  await page.getByLabel('Email').fill('admin@storyloom.in');
  await page.getByLabel('Password').fill('Demo@1234');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByLabel('Password').waitFor({ state: 'detached' });
  for (const id of ['home', 'videos', 'people', 'money', 'offers', 'ads', 'settings', 'health']) {
    await page.goto(`${ADMIN}/#${id}`);
    await settle();
    found.push(...(await barriers(page, `admin ${id}`)));
  }
  await context.close();
  report(`${size}: everybody can use it, also with a screen reader (WCAG AA, axe)`, found, `${kinds.size + 9} pages`);
  report(`${size}: main content within ${SLOWEST_PAGE_MS / 1000} seconds`, slow, `slowest ${Math.round(slowest)} ms`);
}
await browser.close();

// Load: 50 visitors at once, 2000 requests in all.
const routes = ['/api/series', '/api/prompts', '/api/reels', '/api/public/site-config', '/api/series?q=a&page=2'];
const times = [];
const errors = {};
let sent = 0;
await Promise.all(
  Array.from({ length: 50 }, async () => {
    while (sent < 2000) {
      const n = (sent += 1);
      const started = performance.now();
      const res = await fetch(API + routes[n % routes.length], { headers: { 'X-Forwarded-For': `10.9.${n >> 8}.${n & 255}` } }).catch(() => ({ status: 'no answer' }));
      if (res.arrayBuffer) await res.arrayBuffer();
      times.push(performance.now() - started);
      if (res.status !== 200) errors[res.status] = (errors[res.status] || 0) + 1;
    }
  })
);
const p95 = Math.round(times.sort((a, b) => a - b)[Math.floor(times.length * 0.95)]);
report(
  '50 visitors at once',
  [
    ...Object.entries(errors).map(([status, n]) => `${n} requests: ${status}`),
    ...(p95 > SLOWEST_ANSWER_MS ? [`95 of 100 answers within ${p95} ms, wanted ${SLOWEST_ANSWER_MS}`] : []),
  ],
  `95 of 100 answers within ${p95} ms`
);
process.exit(failed ? 1 : 0);

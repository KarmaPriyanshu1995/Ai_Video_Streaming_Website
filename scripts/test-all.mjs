// Every test of the site with one command, in the order of a waterfall:
//
//   npm run test:all               plan, test, retest what failed, report
//   npm run test:all -- --failed   after a fix: only the steps that failed last time
//   npm run test:all -- --quick    without a browser: types, secrets, API and black box
//
// It starts its own temporary database, API, website and admin panel, and stops them at the
// end. Nothing touches the live site. The report and all logs are in test-report/.
import { execFileSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(ROOT);
const OUT = path.join(ROOT, 'test-report');
const LAST = path.join(OUT, 'result.json');
const args = process.argv.slice(2);
const unknown = args.find((a) => !['--failed', '--quick'].includes(a));
if (unknown) throw new Error(`Unknown option ${unknown}. Use --failed or --quick.`);
const quick = args.includes('--quick');
const WINDOWS = process.platform === 'win32';
const NODE = process.execPath;
const fromApi = createRequire(path.join(ROOT, 'apps/api/package.json'));
const ADMIN_LOGIN = { ADMIN_EMAIL: 'owner@example.com', ADMIN_PASSWORD: 'Only-for-this-test-run-1' };

// The settings of whoever starts this must not decide the result, or lead to a real service.
const clean = { ...process.env, NO_COLOR: '1' };
delete clean.FORCE_COLOR;
for (const key of Object.keys(clean)) {
  if (/^(MONGODB_URI|REDIS_URL|RAZORPAY_|R2_|RESEND_|EMAIL_FROM|SENTRY_|OTEL_|PUBLISH_|ADMIN_|JWT_SECRET|NODE_ENV|CLIENT_ORIGIN|NEXT_PUBLIC_|RUN_WORKER|PORT$|ONLY$|SIGNUP_)/.test(key)) delete clean[key];
}
// An empty value keeps a local apps/api/.env from filling these in.
for (const key of fs.readFileSync('apps/api/.env.example', 'utf8').matchAll(/^#?\s*([A-Z][A-Z0-9_]+)=/gm)) {
  if (/^(MONGODB_URI|REDIS_URL|RAZORPAY_|R2_|RESEND_|EMAIL_FROM|SENTRY_|PUBLISH_|ADMIN_)/.test(key[1])) clean[key[1]] = '';
}

const tests = fs.readdirSync('apps/api/tests').filter((f) => f.endsWith('.test.js') && f !== 'blackbox.test.js');
const tsc = (app) => [NODE, [`apps/${app}/node_modules/typescript/bin/tsc`, '-p', `apps/${app}/tsconfig.json`, '--noEmit', '--incremental', 'false']];
const script = (name, ...more) => [NODE, [`scripts/${name}.mjs`, ...more]];
const browserEnv = { SHOTS: path.join(OUT, 'pictures') };

// name: what the report calls it. needs: the local site it runs on.
const STEPS = [
  { id: 'types-web', name: 'Code check: website', run: tsc('web') },
  { id: 'types-admin', name: 'Code check: admin panel', run: tsc('admin') },
  { id: 'types-mobile', name: 'Code check: mobile app', run: tsc('mobile') },
  { id: 'black-box', name: 'Black box: limits, wrong input, roles, junk to every address', run: [NODE, ['--test', 'tests/blackbox.test.js']], cwd: 'apps/api' },
  { id: 'api', name: 'API, database, payments, refunds, sign-in, security, old bugs', run: [NODE, ['--test', '--test-concurrency=3', ...tests.map((t) => `tests/${t}`)]], cwd: 'apps/api' },
  { id: 'holes', name: 'Known security holes in packages', run: ['npm', ['--prefix', 'apps/api', 'audit', '--omit=dev', '--audit-level=high']] },
  { id: 'secrets', name: 'No secret keys in the code or in the browser', needs: 'demo', run: script('check-secrets') },
  { id: 'browser', name: 'Browser: visitor, creator and admin, phone and computer', needs: 'demo', run: script('browser-check'), env: browserEnv },
  { id: 'quality', name: 'Accessibility, dead links, speed, 50 visitors at once', needs: 'demo', run: script('quality-check') },
  { id: 'empty', name: 'Like the live site on its first day, with no data', needs: 'empty', run: script('quiet-site-check', 'empty'), env: { ...browserEnv, ...ADMIN_LOGIN } },
  { id: 'down', name: 'When the API is down', needs: 'down', run: script('quiet-site-check', 'down'), env: browserEnv },
];
const NOT_COVERED = [
  'a real Razorpay payment and refund (the demo kind is used)',
  'a real upload to Cloudflare R2 (a stand-in is used)',
  'real emails arriving',
  'a real iPhone or Android phone (Chromium at phone size is used), Safari and Firefox',
  'the mobile app on a device (only its code is checked)',
  ...(process.env.CLUSTER_REDIS_URL ? [] : ['a shared Redis (set CLUSTER_REDIS_URL to an empty one; GitHub does this on every pull request)']),
];

const started = new Set();
function stop(child) {
  started.delete(child);
  if (child.exitCode !== null || child.signalCode) return Promise.resolve();
  const gone = new Promise((resolve) => child.once('exit', resolve));
  const end = (signal) => {
    try {
      if (WINDOWS) execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      else process.kill(-child.pid, signal);
    } catch {
      // already gone
    }
  };
  end('SIGTERM');
  const force = setTimeout(() => end('SIGKILL'), 8000);
  return gone.finally(() => clearTimeout(force));
}
function launch([command, list], { cwd = '.', env = {}, log }) {
  const out = fs.openSync(path.join(OUT, `${log}.log`), 'a');
  const isNpm = command === 'npm';
  const child = spawn(command, list, {
    cwd,
    env: { ...clean, ...env },
    stdio: ['ignore', out, out],
    detached: !WINDOWS,
    shell: WINDOWS && isNpm,
  });
  fs.closeSync(out);
  child.on('error', () => {});
  started.add(child);
  child.once('exit', () => started.delete(child));
  return child;
}
const finish = (child) =>
  new Promise((resolve) => {
    child.once('error', () => resolve(1));
    child.once('exit', (code) => resolve(code ?? 1));
  });
const seconds = (from) => `${Math.round((Date.now() - from) / 1000)}s`;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const taken = (port) =>
  new Promise((resolve) => {
    const socket = net.connect(port, '127.0.0.1');
    socket.once('connect', () => resolve(true) || socket.destroy());
    socket.once('error', () => resolve(false));
  });

let database;
const site = {};
async function serve(name, command, options, address) {
  site[name] = launch(command, { ...options, log: `server-${name}` });
  const until = Date.now() + 90000;
  for (;;) {
    const res = await fetch(address, { signal: AbortSignal.timeout(20000) }).catch(() => null);
    if (res?.ok) return;
    if (site[name].exitCode !== null || Date.now() > until) throw new Error(`The ${name} did not start, see test-report/server-${name}.log`);
    await sleep(300);
  }
}
async function build(app) {
  // Next.js keeps answers of an earlier database here.
  fs.rmSync(`apps/${app}/.next/cache/fetch-cache`, { recursive: true, force: true });
  const code = await finish(launch([NODE, ['node_modules/next/dist/bin/next', 'build']], { cwd: `apps/${app}`, env: { NODE_ENV: 'production' }, log: `build-${app}` }));
  if (code) throw new Error(`The ${app} build failed, see test-report/build-${app}.log`);
}
const next = (app, port) =>
  serve(app, [NODE, ['node_modules/next/dist/bin/next', 'start', '-p', String(port)]], { cwd: `apps/${app}`, env: { NODE_ENV: 'production' } }, `http://localhost:${port}`);
async function close(...names) {
  for (const name of names) {
    if (site[name]) await stop(site[name]);
    delete site[name];
  }
}
let uri = '';
let round = 0;
/** Brings up the local site in the state a step needs. */
async function prepare(state) {
  if (site.state === state) return;
  if (state === 'down') {
    if (!site.web) await prepare('empty');
    await close('api');
    site.state = state;
    return;
  }
  await close('web', 'admin', 'api');
  if (!database) {
    const { MongoMemoryServer } = fromApi('mongodb-memory-server');
    database = await MongoMemoryServer.create();
  }
  round += 1;
  uri = `mongodb://127.0.0.1:${new URL(database.getUri()).port}/test-all-${round}`;
  const live = { NODE_ENV: 'production', JWT_SECRET: 'only-for-this-test-run-0123456789abcdef', CLIENT_ORIGIN: 'http://localhost:3000,http://localhost:3001', SIGNUP_TEST_EMAILS: 'first@example.com', ...ADMIN_LOGIN };
  await serve('api', [NODE, ['src/server.js']], { cwd: 'apps/api', env: { PORT: '5001', LOG_LEVEL: 'warn', MONGODB_URI: uri, ...(state === 'empty' ? live : {}) } }, 'http://localhost:5001/api/health');
  // The website is built while the API runs, so its pages show this database.
  await Promise.all([build('web'), ...(site.adminBuilt ? [] : [build('admin')])]);
  site.adminBuilt = true;
  await Promise.all([next('web', 3000), next('admin', 3001)]);
  site.state = state;
}

const results = [];
async function runStep(step, again = false) {
  const begun = Date.now();
  const log = again ? `${step.id}-retest` : step.id;
  let code = 1;
  let note = '';
  try {
    if (step.needs) await prepare(step.needs);
    const env = { LOG_LEVEL: 'silent', ...step.env, ...(step.needs ? { MONGODB_URI: uri } : {}) };
    // Of a long browser run, only the scenarios that failed.
    if (again && step.id === 'browser') {
      const names = [...fs.readFileSync(path.join(OUT, 'browser.log'), 'utf8').matchAll(/^FAIL (?:phone|computer) (.+) \([\d.]+s\)$/gm)].map((m) => m[1]);
      if (names.length) env.ONLY = [...new Set(names)].map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    }
    code = await finish(launch(step.run, { cwd: step.cwd, env, log }));
  } catch (err) {
    note = err.message;
    site.state = '';
  }
  console.log(`  ${code ? 'FAIL' : 'ok  '} ${step.name} (${seconds(begun)})${note ? `\n       ${note}` : ''}`);
  return { code, note, log };
}

/** The lines of a log that say what broke. */
function why(log) {
  const file = path.join(OUT, `${log}.log`);
  if (!fs.existsSync(file)) return '';
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  const picked = lines.flatMap((line, i) => (/^\s*(FAIL |not ok |.*error TS\d+)/.test(line) ? lines.slice(i, i + 12).filter((l) => !/^\s+(---|type:|location:|duration_ms|\.\.\.)/.test(l)) : []));
  return (picked.length ? picked : lines.slice(-12)).slice(0, 40).join('\n').slice(0, 4000);
}
function counted(log) {
  const file = path.join(OUT, `${log}.log`);
  const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const pass = text.match(/^(?:#|ℹ) pass (\d+)/m)?.[1];
  const ok = pass ?? (text.match(/^ok {3}/gm)?.length || '');
  return ok === '' ? '' : `${ok} checks`;
}

async function main() {
  const begun = Date.now();
  let steps = STEPS.filter((s) => !quick || !s.needs);
  if (args.includes('--failed')) {
    const last = fs.existsSync(LAST) ? JSON.parse(fs.readFileSync(LAST, 'utf8')) : null;
    if (!last) throw new Error('There is no earlier run. Start with npm run test:all');
    steps = steps.filter((s) => last.failed.includes(s.id));
    if (!steps.length) return console.log('Nothing failed last time.') || 0;
  }

  console.log('\n1. PLAN');
  const missing = ['api', 'web', 'admin', 'mobile'].filter((app) => !fs.existsSync(`apps/${app}/node_modules`));
  if (missing.length) throw new Error(`Install first: ${missing.map((app) => `npm --prefix apps/${app} ci`).join(' && ')}`);
  if (steps.some((s) => s.needs)) {
    try {
      createRequire(import.meta.url)('playwright');
    } catch {
      throw new Error('The browser checks need Playwright: npm install --no-save playwright && npx playwright install chromium\nWithout a browser: npm run test:all -- --quick');
    }
    for (const port of [3000, 3001, 5001]) {
      if (await taken(port)) throw new Error(`Port ${port} is in use. Close the program there first (perhaps npm run dev).`);
    }
  }
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, 'pictures'), { recursive: true });
  for (const s of steps) console.log(`  - ${s.name}`);

  console.log('\n2. TEST');
  const alone = steps.filter((s) => !s.needs);
  const onSite = steps.filter((s) => s.needs);
  const record = async (step) => results.push({ step, first: await runStep(step) });
  // The API tests take most of a small computer, so the browser comes after them.
  await Promise.all(alone.map(record));
  for (const step of onSite) await record(step);

  const broken = results.filter((r) => r.first.code);
  console.log(`\n3. RETEST${broken.length ? ': what failed, once more' : ': nothing failed'}`);
  for (const r of broken) r.second = await runStep(r.step, true);

  console.log('\n4. REPORT');
  const state = (r) => (!r.first.code ? 'passed' : r.second.code ? 'FAILED' : 'unsteady');
  const failed = results.filter((r) => state(r) === 'FAILED');
  const unsteady = results.filter((r) => state(r) === 'unsteady');
  results.sort((a, b) => STEPS.indexOf(a.step) - STEPS.indexOf(b.step));
  const git = (...list) => {
    try {
      return execFileSync('git', list, { encoding: 'utf8' }).trim();
    } catch {
      return '';
    }
  };
  const verdict = failed.length ? `${failed.length} of ${results.length} steps failed` : `All ${results.length} steps passed${unsteady.length ? `, ${unsteady.length} only the second time` : ''}`;
  const text = [
    `# Test report: ${verdict}`,
    '',
    `${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC, commit ${git('rev-parse', '--short', 'HEAD')}${git('status', '--porcelain') ? ' with changes not committed' : ''}, ${seconds(begun)}${quick ? ', without the browser steps' : ''}${args.includes('--failed') ? ', only what failed last time' : ''}`,
    '',
    '| Step | Result | |',
    '| --- | --- | --- |',
    ...results.map((r) => `| ${r.step.name} | ${state(r)} | ${counted(r.step.id)} |`),
    ...[...failed, ...unsteady].flatMap((r) => ['', `## ${r.step.name}: ${state(r)}`, '', '```', r.second?.note || r.first.note || why(r.second.code ? r.second.log : r.first.log), '```']),
    '',
    '## Not tested for real',
    '',
    ...NOT_COVERED.map((n) => `- ${n}`),
    ...(failed.length ? ['', '## Next', '', 'Fix the cause, write a test that fails without the fix, then run `npm run test:all -- --failed`, and at the end everything once more.'] : []),
    '',
  ].join('\n');
  fs.writeFileSync(path.join(OUT, 'report.md'), text);
  fs.writeFileSync(LAST, JSON.stringify({ failed: failed.map((r) => r.step.id) }));
  console.log(`\n${text}`);
  console.log(`Saved in test-report/report.md, pictures of failures in test-report/pictures`);
  return failed.length ? 1 : 0;
}

// A build rewrites these files, which are in git.
const touched = ['web', 'admin'].flatMap((app) => [`apps/${app}/tsconfig.tsbuildinfo`, `apps/${app}/next-env.d.ts`]).filter((f) => fs.existsSync(f));
const before = new Map(touched.map((f) => [f, fs.readFileSync(f)]));
async function cleanUp() {
  await Promise.all([...started].map(stop));
  await database?.stop().catch(() => {});
  for (const [file, content] of before) fs.writeFileSync(file, content);
}
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => cleanUp().finally(() => process.exit(130)));
let code = 1;
try {
  code = await main();
} catch (err) {
  console.error(`\n${err.message}`);
}
await cleanUp();
process.exit(code);

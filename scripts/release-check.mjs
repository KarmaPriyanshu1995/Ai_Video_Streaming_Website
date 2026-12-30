// Watches a release after a push to main and says whether it must be undone.
// Used by .github/workflows/release.yml. Exit code: 0 fine, 1 look at it, 10 undo the push.
import { pathToFileURL } from 'node:url';

export const UNDO = 10;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function get(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(20_000), redirect: 'follow' });
    const text = await res.text();
    return { ok: res.ok, status: res.status, headers: res.headers, text };
  } catch (err) {
    return { ok: false, status: 0, headers: new Headers(), text: String(err?.message || err) };
  }
}

// Every address must answer; returns the first one that doesn't.
async function firstFailure(target) {
  for (const path of target.paths) {
    const res = await get(target.url + path);
    if (!res.ok) return `${path} answered ${res.status || res.text}`;
  }
  return null;
}

async function liveVersion(target) {
  const res = await get(target.url + target.paths[0]);
  if (!res.ok) return null;
  const header = res.headers.get('x-app-version');
  if (header) return header;
  try {
    return JSON.parse(res.text).version || 'unknown';
  } catch {
    return 'unknown';
  }
}

async function stillFailing(target, { tries, everyMs }) {
  let problem = null;
  for (let i = 0; i < tries; i += 1) {
    if (i) await pause(everyMs);
    problem = await firstFailure(target);
    if (!problem) return null;
  }
  return problem;
}

/** One of: healthy, broken, unchanged (the host kept the old version), was-down. */
export async function checkTarget(target, sha, timing) {
  const healthyBefore = !(await stillFailing(target, { tries: 3, everyMs: timing.everyMs }));
  const deadline = Date.now() + timing.waitMs;
  let downSince = null;
  let live = false;
  while (Date.now() < deadline) {
    const version = await liveVersion(target);
    if (version === sha) {
      live = true;
      break;
    }
    // A new version that dies at once never tells its number: a long silence counts too.
    downSince = version === null ? downSince || Date.now() : null;
    if (healthyBefore && downSince && Date.now() - downSince > timing.maxDownMs) break;
    await pause(timing.everyMs);
  }
  const problem = await stillFailing(target, { tries: timing.tries, everyMs: timing.everyMs });
  if (problem) return { state: healthyBefore ? 'broken' : 'was-down', problem };
  return { state: live ? 'healthy' : 'unchanged' };
}

export async function checkRelease(targets, sha, timing) {
  const results = await Promise.all(
    targets.map(async (t) => ({ name: t.name, ...(await checkTarget(t, sha, timing)) }))
  );
  const states = results.map((r) => r.state);
  const code = states.includes('broken') ? UNDO : states.includes('was-down') ? 1 : 0;
  return { code, results };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const { API_URL, WEB_URL, ADMIN_URL, RELEASE_SHA } = process.env;
  const targets = [
    { name: 'API', url: API_URL, paths: ['/api/health', '/api/series', '/api/public/site-config'] },
    { name: 'Website', url: WEB_URL, paths: ['/', '/browse'] },
    { name: 'Admin panel', url: ADMIN_URL, paths: ['/'] },
  ];
  const { code, results } = await checkRelease(targets, RELEASE_SHA, {
    waitMs: 12 * 60_000,
    maxDownMs: 4 * 60_000,
    everyMs: 10_000,
    tries: 6,
  });
  const words = {
    healthy: 'new version is live and answers',
    unchanged: 'works, still on the earlier version (the host skipped or refused this one)',
    broken: 'worked before this push and does not work now',
    'was-down': 'does not work, and did not work before this push either',
  };
  for (const r of results) console.log(`${r.name}: ${words[r.state]}${r.problem ? ` (${r.problem})` : ''}`);
  process.exit(code);
}

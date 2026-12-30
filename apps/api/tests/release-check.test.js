import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { checkRelease, UNDO } from '../../../scripts/release-check.mjs';

const timing = { waitMs: 400, maxDownMs: 80, everyMs: 10, tries: 3 };

// A site that answers as `before` for the first requests and as `after` from then on.
async function release(before, after, switchAfter = 6) {
  let count = 0;
  const server = http.createServer((_req, res) => {
    const now = (count += 1) <= switchAfter ? before : after;
    res.writeHead(now.status, { 'X-App-Version': now.version }).end('{}');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  const report = await checkRelease([{ name: 'site', url, paths: ['/', '/two'] }], 'new', timing);
  server.closeAllConnections();
  server.close();
  return { code: report.code, state: report.results[0].state };
}
const old = { status: 200, version: 'old' };

test('a good release is left alone', async () => {
  assert.deepEqual(await release(old, { status: 200, version: 'new' }), { code: 0, state: 'healthy' });
});

test('a release that breaks a working site is undone', async () => {
  assert.deepEqual(await release(old, { status: 500, version: 'new' }), { code: UNDO, state: 'broken' });
});

test('nothing is undone when the host keeps the old version', async () => {
  assert.deepEqual(await release(old, old), { code: 0, state: 'unchanged' });
});

test('nothing is undone when the site was already down', async () => {
  const down = { status: 503, version: 'old' };
  assert.deepEqual(await release(down, down), { code: 1, state: 'was-down' });
});

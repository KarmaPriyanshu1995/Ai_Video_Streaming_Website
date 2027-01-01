// Runs the real server twice against one database (and one Redis when CLUSTER_REDIS_URL is set).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import { MongoMemoryServer } from 'mongodb-memory-server';

const REDIS_URL = process.env.CLUSTER_REDIS_URL || '';
const COLLECTOR_PORT = 4911;
const ports = [4901, 4902];
let mongo;
let collector;
let traces = 0;
const servers = [];

function start(port) {
  const child = spawn('npm', ['start', '--silent'], {
    detached: true, // its own process group, so cleaning up reaches the server under npm
    env: {
      ...process.env,
      REDIS_URL,
      NODE_ENV: 'production',
      LOG_LEVEL: 'info',
      PORT: String(port),
      MONGODB_URI: mongo.getUri('cluster'),
      JWT_SECRET: 'a-shared-secret-for-both-instances-of-the-test',
      ADMIN_EMAIL: 'owner@example.com',
      ADMIN_PASSWORD: 'a-long-enough-password',
      OTEL_EXPORTER_OTLP_ENDPOINT: `http://127.0.0.1:${COLLECTOR_PORT}`,
    },
  });
  const server = { child, port, base: `http://127.0.0.1:${port}`, logs: '' };
  child.stdout.on('data', (d) => (server.logs += d));
  child.stderr.on('data', (d) => (server.logs += d));
  servers.push(server);
  return server;
}

async function healthy(server) {
  for (let i = 0; i < 150; i += 1) {
    const ok = await fetch(`${server.base}/api/health`).then((r) => r.ok, () => false);
    if (ok) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.fail(`did not start:\n${server.logs}`);
}

test.before(async () => {
  mongo = await MongoMemoryServer.create();
  collector = http.createServer((req, res) => {
    traces += req.url === '/v1/traces' ? 1 : 0;
    req.resume();
    res.writeHead(200, { 'Content-Type': 'application/json' }).end('{}');
  });
  await new Promise((resolve) => collector.listen(COLLECTOR_PORT, '127.0.0.1', resolve));
  await Promise.all(ports.map((port) => healthy(start(port))));
});

test.after(async () => {
  for (const { child } of servers) {
    try {
      process.kill(-child.pid, 'SIGKILL');
    } catch {
      // already stopped
    }
  }
  await new Promise((resolve) => collector.close(resolve));
  await mongo.stop();
});

test('two servers share accounts and sessions, so a load balancer can use either', async () => {
  const [a, b] = servers;
  const res = await fetch(`${a.base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'owner@example.com', password: 'a-long-enough-password' }),
  });
  assert.equal(res.status, 200);
  const { token } = await res.json();
  const me = await fetch(`${b.base}/api/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(me.status, 200);
});

test('with Redis, the rate limit counts across servers', async (t) => {
  if (!REDIS_URL) return t.skip('CLUSTER_REDIS_URL is not set');
  const remaining = [];
  for (const s of [servers[0], servers[1], servers[0]]) {
    const res = await fetch(`${s.base}/api/public/site-config`, { headers: { 'X-Forwarded-For': '203.0.113.9' } });
    remaining.push(Number(res.headers.get('ratelimit-remaining')));
  }
  assert.equal(remaining[1], remaining[0] - 1);
  assert.equal(remaining[2], remaining[0] - 2);
});

test('logs are one JSON object per line and never hold a token', async () => {
  const [a] = servers;
  await fetch(`${a.base}/api/auth/me?token=secret-in-url`, { headers: { Authorization: 'Bearer secret-token', 'X-Request-Id': 'trace-me-12345' } });
  await new Promise((resolve) => setTimeout(resolve, 200));
  const lines = a.logs.trim().split('\n').map((line) => JSON.parse(line));
  const line = lines.find((l) => l.req?.id === 'trace-me-12345');
  assert.equal(line.res.statusCode, 401);
  assert.equal(typeof line.responseTime, 'number');
  assert.ok(line.traceId, 'the log line has its trace id');
  assert.doesNotMatch(a.logs, /secret-token|secret-in-url|a-long-enough-password/);
});

test('on a deploy, the old server finishes open requests and stops cleanly', async () => {
  const [a] = servers;
  const exited = new Promise((resolve) => a.child.once('exit', resolve));
  // Half of this request arrives before the stop and half after it, on a connection that the
  // client would like to keep.
  const agent = new http.Agent({ keepAlive: true });
  const body = JSON.stringify({ email: 'owner@example.com', password: 'a-long-enough-password' });
  const headers = { 'Content-Type': 'application/json', 'Content-Length': body.length };
  const open = http.request(`${a.base}/api/auth/login`, { method: 'POST', agent, headers });
  const answered = new Promise((resolve, reject) => {
    open.on('error', reject).on('response', (res) => res.resume().on('end', () => resolve(res.statusCode)));
  });
  open.write(body.slice(0, 10));
  await new Promise((resolve) => setTimeout(resolve, 200));
  a.child.kill('SIGTERM'); // to npm, as Railway does
  await new Promise((resolve) => setTimeout(resolve, 300));
  open.end(body.slice(10));
  assert.equal(await answered, 200);
  assert.equal(await exited, 0);
  assert.match(a.logs, /shutting down/);
  assert.ok(traces > 0, 'OpenTelemetry traces reached the collector');
  assert.equal((await fetch(`${servers[1].base}/api/health`)).status, 200);
});

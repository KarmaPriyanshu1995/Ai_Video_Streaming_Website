// Structured JSON logger — pino-compatible API surface, zero extra deps.
// To upgrade to real pino: npm install pino pino-http
// then replace this file with: export { default as logger } from 'pino'
//
// Output format: { level, time, pid, hostname, msg, ...extra }
// Levels follow pino numbering: trace=10 debug=20 info=30 warn=40 error=50 fatal=60

const LEVELS = { trace: 10, debug: 20, info: 30, warn: 40, error: 50, fatal: 60 };
const LOG_LEVEL = process.env.LOG_LEVEL ?? 'info';
const MIN_LEVEL = LEVELS[LOG_LEVEL] ?? 30;
const PID = process.pid;
const HOSTNAME = process.env.HOSTNAME ?? 'api';

function write(numLevel, bindings, obj, msg) {
  if (numLevel < MIN_LEVEL) return;
  let entry;
  if (typeof obj === 'string') {
    entry = { level: numLevel, time: Date.now(), pid: PID, hostname: HOSTNAME, ...bindings, msg: obj };
  } else {
    const { err, error, ...rest } = obj ?? {};
    const errObj = err ?? error;
    entry = {
      level: numLevel,
      time: Date.now(),
      pid: PID,
      hostname: HOSTNAME,
      ...bindings,
      ...rest,
      msg: msg ?? rest.msg ?? '',
      ...(errObj ? { err: { type: errObj?.name, message: errObj?.message, stack: errObj?.stack } } : {}),
    };
  }
  process.stdout.write(JSON.stringify(entry) + '\n');
}

function makeLogger(bindings = {}) {
  return {
    trace: (obj, msg) => write(10, bindings, obj, msg),
    debug: (obj, msg) => write(20, bindings, obj, msg),
    info:  (obj, msg) => write(30, bindings, obj, msg),
    warn:  (obj, msg) => write(40, bindings, obj, msg),
    error: (obj, msg) => write(50, bindings, obj, msg),
    fatal: (obj, msg) => write(60, bindings, obj, msg),
    child: (extra) => makeLogger({ ...bindings, ...extra }),
  };
}

export const logger = makeLogger();

// Express request-logging middleware (pino-http drop-in replacement)
export function httpLogger() {
  return (req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      const ms = Date.now() - start;
      const lvl = res.statusCode >= 500 ? 50 : res.statusCode >= 400 ? 40 : 30;
      write(lvl, {}, {
        method: req.method,
        url: req.originalUrl ?? req.url,
        status: res.statusCode,
        ms,
        ip: req.ip,
        reqId: req.headers['x-request-id'] ?? undefined,
      }, 'request');
    });
    next();
  };
}

import pino from 'pino';
import { trace } from '@opentelemetry/api';

// One JSON object per line, so Railway can filter by any field.
export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  base: { service: 'storyloom-api', instance: process.env.RAILWAY_REPLICA_ID || undefined },
  formatters: { level: (label) => ({ level: label }) },
  timestamp: pino.stdTimeFunctions.isoTime,
  messageKey: 'message',
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers["x-publish-key"]',
      'req.headers["x-razorpay-signature"]',
      'res.headers["set-cookie"]',
    ],
    censor: '[hidden]',
  },
  mixin() {
    const span = trace.getActiveSpan()?.spanContext();
    return span ? { traceId: span.traceId, spanId: span.spanId } : {};
  },
});

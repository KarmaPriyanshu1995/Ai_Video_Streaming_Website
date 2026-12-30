import { env } from '../config/env.js';
import { CircuitBreaker } from './breaker.js';

const breaker = new CircuitBreaker('Email', { isFailure: (err) => !(err.httpStatus < 500) });

export const isEmailConfigured = () => Boolean(env.resendApiKey && env.emailFrom);

// Sent over HTTPS because Railway blocks SMTP on its smaller plans.
export function sendEmail({ to, subject, text }, idempotencyKey) {
  return breaker.run(async () => {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.resendApiKey}`,
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      },
      body: JSON.stringify({ from: env.emailFrom, to, subject, text }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      throw Object.assign(new Error(`Email service answered ${res.status}`), { httpStatus: res.status });
    }
  });
}

import { env } from '../config/env.js';
import { CircuitBreaker } from './breaker.js';
import { signMail } from './mailKey.js';

const READY_MS = 5 * 60 * 1000;
const breaker = new CircuitBreaker('Email', { isFailure: (err) => !(err.httpStatus < 500) });
const useResend = () => Boolean(env.resendApiKey && env.emailFrom);
const mailUrl = () => new URL('/internal/mail', env.websiteUrl).href;

let readyUntil = 0;

// Railway blocks SMTP on its smaller plans, so the website (on Vercel) does the SMTP part and
// says here whether its SMTP login is set.
export async function isEmailConfigured() {
  if (useResend()) return true;
  if (!env.websiteUrl) return false;
  if (Date.now() < readyUntil) return true;
  try {
    const res = await fetch(mailUrl(), { signal: AbortSignal.timeout(8000) });
    const ready = res.ok && (await res.json()).ready === true;
    if (ready) readyUntil = Date.now() + READY_MS;
    return ready;
  } catch {
    return false;
  }
}

function buildRequest({ to, subject, text }, idempotencyKey) {
  if (useResend()) {
    return {
      url: 'https://api.resend.com/emails',
      headers: {
        Authorization: `Bearer ${env.resendApiKey}`,
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      },
      body: JSON.stringify({ from: env.emailFrom, to, subject, text }),
    };
  }
  const timestamp = String(Date.now());
  const body = JSON.stringify({ to, subject, text });
  return {
    url: mailUrl(),
    headers: { 'X-Mail-Timestamp': timestamp, 'X-Mail-Signature': signMail(timestamp, body) },
    body,
  };
}

export function sendEmail(message, idempotencyKey) {
  return breaker.run(async () => {
    const { url, headers, body } = buildRequest(message, idempotencyKey);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body,
      signal: AbortSignal.timeout(25000),
    });
    if (!res.ok) {
      throw Object.assign(new Error(`Email service answered ${res.status}`), { httpStatus: res.status });
    }
  });
}

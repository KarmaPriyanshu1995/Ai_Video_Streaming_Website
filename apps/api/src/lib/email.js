import { env } from '../config/env.js';
import { CircuitBreaker } from './breaker.js';

const breaker = new CircuitBreaker('Email', { isFailure: (err) => !(err.httpStatus < 500) });

export const isEmailConfigured = () =>
  Boolean(env.emailFrom && (env.brevoApiKey || env.resendApiKey));

// "StoryLoom <hello@example.com>" or a bare address
function parseSender(from) {
  const match = from.match(/^(.*)<([^<>]+)>$/);
  if (!match) return { email: from };
  const name = match[1].trim().replace(/^"|"$/g, '');
  return { email: match[2].trim(), ...(name ? { name } : {}) };
}

function buildRequest({ to, subject, text }, idempotencyKey) {
  if (env.brevoApiKey) {
    return {
      url: 'https://api.brevo.com/v3/smtp/email',
      headers: { 'api-key': env.brevoApiKey },
      body: { sender: parseSender(env.emailFrom), to: [{ email: to }], subject, textContent: text },
    };
  }
  return {
    url: 'https://api.resend.com/emails',
    headers: {
      Authorization: `Bearer ${env.resendApiKey}`,
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    body: { from: env.emailFrom, to, subject, text },
  };
}

// Sent over HTTPS because Railway blocks SMTP on its smaller plans.
export function sendEmail(message, idempotencyKey) {
  return breaker.run(async () => {
    const { url, headers, body } = buildRequest(message, idempotencyKey);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      throw Object.assign(new Error(`Email service answered ${res.status}`), { httpStatus: res.status });
    }
  });
}

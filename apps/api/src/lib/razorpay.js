import { env } from '../config/env.js';
import { CircuitBreaker } from './breaker.js';
import { logger } from './logger.js';

const breaker = new CircuitBreaker('Payment service', { isFailure: (err) => !(err.status < 500) });

export function isRazorpayLive() {
  return Boolean(env.razorpayKeyId && env.razorpayKeySecret);
}

export function razorpayRequest(method, path, { body, headers = {}, failMessage } = {}) {
  const auth = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString('base64');
  return breaker.run(async () => {
    const res = await fetch(`https://api.razorpay.com/v1${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Basic ${auth}`, ...headers },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(10000),
    }).catch((err) => {
      logger.error({ err }, 'Razorpay did not answer');
      throw Object.assign(new Error('The payment service did not answer. Please try again.'), {
        status: 504,
      });
    });
    const answer = await res.json().catch(() => null);
    if (!res.ok || !answer) {
      const message = answer?.error?.description || failMessage || 'The payment service refused the request';
      // Our own bad request is not an outage, so it must not trip the breaker.
      const status = res.status >= 400 && res.status < 500 ? 400 : 502;
      throw Object.assign(new Error(message), { status });
    }
    return answer;
  });
}

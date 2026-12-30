import { logger } from './logger.js';

export class CircuitOpenError extends Error {
  constructor(name) {
    super(`${name} is not responding right now. Please try again in a minute.`);
    this.status = 503;
  }
}

// After several failures in a row, stop calling the service for a while so requests fail
// fast instead of piling up. Then one trial call decides whether to resume.
export class CircuitBreaker {
  constructor(name, { failures = 5, resetMs = 30000, isFailure = () => true } = {}) {
    Object.assign(this, { name, maxFailures: failures, resetMs, isFailure });
    this.failures = 0;
    this.openedAt = 0;
    this.trialRunning = false;
  }

  get state() {
    if (!this.openedAt) return 'closed';
    return Date.now() - this.openedAt >= this.resetMs ? 'half-open' : 'open';
  }

  async run(fn) {
    const state = this.state;
    if (state === 'open' || (state === 'half-open' && this.trialRunning)) {
      throw new CircuitOpenError(this.name);
    }
    const isTrial = state === 'half-open';
    if (isTrial) this.trialRunning = true;
    try {
      const result = await fn();
      this.close();
      return result;
    } catch (err) {
      if (this.isFailure(err)) this.recordFailure();
      else this.close(); // The service answered; it only refused this request.
      throw err;
    } finally {
      if (isTrial) this.trialRunning = false;
    }
  }

  close() {
    if (this.openedAt) logger.info({ breaker: this.name }, 'circuit closed');
    this.failures = 0;
    this.openedAt = 0;
  }

  recordFailure() {
    this.failures += 1;
    if (this.failures >= this.maxFailures) {
      if (!this.openedAt) logger.error({ breaker: this.name }, 'circuit opened');
      this.openedAt = Date.now();
    }
  }
}

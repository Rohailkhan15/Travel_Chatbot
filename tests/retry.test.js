// @ts-check
import { describe, it, expect, vi } from 'vitest';
import {
  withRetry,
  withTimeout,
  isTransientError,
  backoffDelay,
  TimeoutError,
} from '../src/utils/retry.js';

const httpError = (/** @type {number} */ status) => Object.assign(new Error(`HTTP ${status}`), { status });
const fast = { baseDelayMs: 1, maxDelayMs: 2, timeoutMs: 200 };

describe('isTransientError', () => {
  it.each([429, 500, 502, 503])('retries HTTP %i', (s) => expect(isTransientError(httpError(s))).toBe(true));
  it.each([400, 401, 403, 404, 422])('does not retry HTTP %i', (s) =>
    expect(isTransientError(httpError(s))).toBe(false),
  );
  it('retries network errors and timeouts', () => {
    expect(isTransientError(Object.assign(new Error('x'), { code: 'ECONNRESET' }))).toBe(true);
    expect(isTransientError(new TypeError('fetch failed'))).toBe(true);
    expect(isTransientError(new TimeoutError(10))).toBe(true);
  });
  it('does not retry programming errors', () => {
    expect(isTransientError(new TypeError('x is not a function'))).toBe(false);
  });
});

describe('backoffDelay', () => {
  const o = { baseDelayMs: 100, maxDelayMs: 1000 };
  it('grows exponentially and is capped', () => {
    const top = () => 1;
    expect(backoffDelay(0, { ...o, random: top })).toBe(100);
    expect(backoffDelay(2, { ...o, random: top })).toBe(400);
    expect(backoffDelay(10, { ...o, random: top })).toBe(1000);
  });
  it('applies full jitter', () => {
    expect(backoffDelay(3, { ...o, random: () => 0.5 })).toBe(400);
    expect(backoffDelay(3, { ...o, random: () => 0 })).toBe(0);
  });
});

describe('withRetry', () => {
  it('retries transient errors, then succeeds', async () => {
    const fn = vi.fn().mockRejectedValueOnce(httpError(503)).mockRejectedValueOnce(httpError(429)).mockResolvedValue('ok');
    const onRetry = vi.fn();
    await expect(withRetry(fn, { ...fast, onRetry })).resolves.toBe('ok');
    expect(fn).toHaveBeenCalledTimes(3);
    expect(onRetry).toHaveBeenCalledTimes(2);
  });

  it('does not retry a 400', async () => {
    const fn = vi.fn().mockRejectedValue(httpError(400));
    await expect(withRetry(fn, fast)).rejects.toThrow('HTTP 400');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('gives up after the retry budget', async () => {
    const fn = vi.fn().mockRejectedValue(httpError(500));
    await expect(withRetry(fn, { ...fast, retries: 2 })).rejects.toThrow('HTTP 500');
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('times out a hanging call, aborts its signal, and retries it', async () => {
    /** @type {AbortSignal[]} */
    const signals = [];
    const fn = vi.fn((/** @type {AbortSignal} */ signal) => {
      signals.push(signal);
      return new Promise(() => {}); // never settles
    });
    await expect(withRetry(fn, { ...fast, timeoutMs: 20, retries: 1 })).rejects.toBeInstanceOf(TimeoutError);
    expect(fn).toHaveBeenCalledTimes(2);
    expect(signals.every((s) => s.aborted)).toBe(true);
  });
});

describe('withTimeout', () => {
  it('returns the result when fast enough', async () => {
    await expect(withTimeout(async () => 42, 100)).resolves.toBe(42);
  });
});

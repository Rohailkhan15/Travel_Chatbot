// @ts-check

/**
 * Timeouts and retries for every external call (WhatsApp, Sheets, Gemini,
 * Groq, notifier).
 *
 * Retries: 429, 5xx, network errors and our own timeouts.
 * No retry: any other 4xx (bad request, auth, not found). Retrying those just
 * burns quota and delays the error.
 * Backoff: exponential with "full jitter", so many failing calls do not retry
 * in lockstep. A Retry-After hint on the error is respected.
 */

export class TimeoutError extends Error {
  /** @param {number} ms */
  constructor(ms) {
    super(`Timed out after ${ms} ms`);
    this.name = 'TimeoutError';
  }
}

const TRANSIENT_NETWORK_CODES = new Set([
  'ECONNRESET',
  'ECONNREFUSED',
  'ECONNABORTED',
  'ETIMEDOUT',
  'EPIPE',
  'EAI_AGAIN',
  'ENETUNREACH',
  'EHOSTUNREACH',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_HEADERS_TIMEOUT',
  'UND_ERR_BODY_TIMEOUT',
  'UND_ERR_SOCKET',
]);

/**
 * Read an HTTP status from the error shapes our clients produce
 * (fetch wrappers, googleapis/gaxios, SDK errors).
 *
 * @param {any} err
 * @returns {number | undefined}
 */
export function statusOf(err) {
  const s = err?.status ?? err?.statusCode ?? err?.response?.status ?? err?.code;
  return typeof s === 'number' ? s : undefined;
}

/**
 * @param {any} err
 * @returns {boolean}
 */
export function isTransientError(err) {
  if (err instanceof TimeoutError) return true;
  const status = statusOf(err);
  if (status !== undefined) return status === 429 || status >= 500;
  const code = err?.code ?? err?.cause?.code;
  if (typeof code === 'string' && TRANSIENT_NETWORK_CODES.has(code)) return true;
  // fetch() throws a bare TypeError("fetch failed") on network failure
  return err instanceof TypeError && err.message === 'fetch failed';
}

/**
 * Run `fn` with a timeout. `fn` receives an AbortSignal and should pass it to
 * fetch/SDK calls so the underlying request is actually cancelled.
 *
 * @template T
 * @param {(signal: AbortSignal) => Promise<T>} fn
 * @param {number} timeoutMs
 * @returns {Promise<T>}
 */
export async function withTimeout(fn, timeoutMs) {
  const controller = new AbortController();
  /** @type {NodeJS.Timeout | undefined} */
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new TimeoutError(timeoutMs);
      controller.abort(err);
      reject(err);
    }, timeoutMs);
  });
  try {
    return await Promise.race([fn(controller.signal), /** @type {Promise<never>} */ (timeout)]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * @typedef {object} RetryOptions
 * @property {number} [retries=3]        extra attempts after the first one
 * @property {number} [timeoutMs=15000]  per-attempt timeout
 * @property {number} [baseDelayMs=300]
 * @property {number} [maxDelayMs=8000]
 * @property {(err: unknown) => boolean} [isRetryable=isTransientError]
 * @property {(info: { attempt: number, delayMs: number, err: unknown }) => void} [onRetry]
 * @property {() => number} [random=Math.random]  injectable for tests
 */

/**
 * Exponential backoff with full jitter: random(0, min(max, base * 2^attempt)).
 *
 * @param {number} attempt  0 for the first retry
 * @param {{ baseDelayMs: number, maxDelayMs: number, random: () => number }} o
 */
export function backoffDelay(attempt, { baseDelayMs, maxDelayMs, random }) {
  const ceiling = Math.min(maxDelayMs, baseDelayMs * 2 ** attempt);
  return Math.round(random() * ceiling);
}

/**
 * @param {any} err
 * @returns {number | undefined} milliseconds
 */
function retryAfterMs(err) {
  if (typeof err?.retryAfterMs === 'number') return err.retryAfterMs;
  const header = err?.response?.headers?.get?.('retry-after') ?? err?.response?.headers?.['retry-after'];
  const seconds = Number(header);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : undefined;
}

const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Call `fn` with a per-attempt timeout, retrying transient failures.
 *
 * @template T
 * @param {(signal: AbortSignal, attempt: number) => Promise<T>} fn
 * @param {RetryOptions} [options]
 * @returns {Promise<T>}
 */
export async function withRetry(fn, options = {}) {
  const {
    retries = 3,
    timeoutMs = 15_000,
    baseDelayMs = 300,
    maxDelayMs = 8_000,
    isRetryable = isTransientError,
    onRetry,
    random = Math.random,
  } = options;

  for (let attempt = 0; ; attempt++) {
    try {
      return await withTimeout((signal) => fn(signal, attempt), timeoutMs);
    } catch (err) {
      if (attempt >= retries || !isRetryable(err)) throw err;
      const jittered = backoffDelay(attempt, { baseDelayMs, maxDelayMs, random });
      const hinted = retryAfterMs(err);
      const delayMs = hinted === undefined ? jittered : Math.min(Math.max(hinted, jittered), maxDelayMs);
      onRetry?.({ attempt: attempt + 1, delayMs, err });
      await sleep(delayMs);
    }
  }
}

// @ts-check

/**
 * A minimal in-process mutex. Google Sheets has no locking, so every
 * reservation write runs inside `reservationLock.runExclusive(...)` and
 * re-checks seat availability inside the lock before writing.
 *
 * This only works because v1 runs a single app instance. Two instances would
 * each have their own lock and could double-book a seat.
 */
export class Mutex {
  /** @type {Promise<void>} */
  #tail = Promise.resolve();
  #pending = 0;

  /** Number of callers holding or waiting for the lock. */
  get pending() {
    return this.#pending;
  }

  /**
   * Run `fn` once every earlier caller has finished. The lock is released even
   * if `fn` throws.
   *
   * @template T
   * @param {() => Promise<T> | T} fn
   * @returns {Promise<T>}
   */
  runExclusive(fn) {
    this.#pending++;
    const run = this.#tail.then(() => fn());
    this.#tail = run.then(
      () => {},
      () => {},
    ).finally(() => {
      this.#pending--;
    });
    return run;
  }
}

/** The one lock around all reservation writes. */
export const reservationLock = new Mutex();

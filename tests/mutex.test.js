// @ts-check
import { describe, it, expect } from 'vitest';
import { Mutex } from '../src/utils/mutex.js';

const tick = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));

describe('Mutex', () => {
  it('runs critical sections one at a time, in order', async () => {
    const lock = new Mutex();
    /** @type {string[]} */
    const events = [];
    const job = (/** @type {string} */ name, /** @type {number} */ ms) =>
      lock.runExclusive(async () => {
        events.push(`${name}:start`);
        await tick(ms);
        events.push(`${name}:end`);
        return name;
      });

    const results = await Promise.all([job('a', 15), job('b', 1), job('c', 5)]);
    expect(results).toEqual(['a', 'b', 'c']);
    expect(events).toEqual(['a:start', 'a:end', 'b:start', 'b:end', 'c:start', 'c:end']);
  });

  it('simulates two customers racing for the last seat', async () => {
    const lock = new Mutex();
    let seatsLeft = 1;
    const book = () =>
      lock.runExclusive(async () => {
        const available = seatsLeft; // re-check inside the lock
        await tick(5); // slow sheet write
        if (available < 1) return 'full';
        seatsLeft = available - 1;
        return 'booked';
      });
    const results = await Promise.all([book(), book()]);
    expect(results.sort()).toEqual(['booked', 'full']);
    expect(seatsLeft).toBe(0);
  });

  it('releases the lock when a section throws', async () => {
    const lock = new Mutex();
    await expect(lock.runExclusive(() => Promise.reject(new Error('boom')))).rejects.toThrow('boom');
    await expect(lock.runExclusive(() => 'next')).resolves.toBe('next');
    await tick(0);
    expect(lock.pending).toBe(0);
  });
});

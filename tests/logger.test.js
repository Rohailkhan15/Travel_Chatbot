// @ts-check
import { describe, it, expect } from 'vitest';
import { Writable } from 'node:stream';
import { createLogger } from '../src/utils/logger.js';

function capture() {
  /** @type {string[]} */
  const lines = [];
  const destination = new Writable({
    write(chunk, _enc, cb) {
      lines.push(chunk.toString());
      cb();
    },
  });
  const logger = createLogger({ level: 'debug', destination });
  return { logger, output: () => lines.join('') };
}

describe('logger', () => {
  it('masks phone numbers at the top level and nested', () => {
    const { logger, output } = capture();
    logger.info({ phone: '923001234567', msg_meta: { from: '923331112222' } }, 'incoming');
    logger.info({ webhook: { contact: { wa_id: '923449998888' } } }, 'contact');
    const out = output();
    expect(out).toContain('****4567');
    expect(out).toContain('****2222');
    expect(out).toContain('****8888');
    expect(out).not.toMatch(/923001234567|923331112222|923449998888/);
  });

  it('redacts tokens, API keys and auth headers', () => {
    const { logger, output } = capture();
    logger.info(
      {
        token: 'tok-SECRET',
        apiKey: 'key-SECRET',
        cfg: { access_token: 'at-SECRET' },
        req: { headers: { authorization: 'Bearer SECRET', 'x-hub-signature-256': 'sha256=SECRET' } },
      },
      'call',
    );
    const out = output();
    expect(out).not.toContain('SECRET');
    expect(out).toContain('[REDACTED]');
  });

  it('does not touch unrelated fields', () => {
    const { logger, output } = capture();
    logger.info({ trip_id: 'ISB-LHE-20261120-0900', seats: 2 }, 'booked');
    expect(output()).toContain('ISB-LHE-20261120-0900');
  });
});

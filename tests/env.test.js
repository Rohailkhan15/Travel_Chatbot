// @ts-check
import { describe, it, expect } from 'vitest';
import { loadEnv, EnvValidationError } from '../src/config/env.js';
import { fakeEnv } from './helpers/fakeEnv.js';

/** @param {() => unknown} fn */
function catchEnvError(fn) {
  try {
    fn();
  } catch (err) {
    if (err instanceof EnvValidationError) return err;
    throw err;
  }
  throw new Error('expected loadEnv to throw');
}

describe('loadEnv', () => {
  it('accepts a complete environment and coerces numbers', () => {
    const env = loadEnv(fakeEnv());
    expect(env.MAX_SEATS_PER_BOOKING).toBe(4);
    expect(env.NOTIFIER).toBe('telegram');
    expect(Object.isFrozen(env)).toBe(true);
  });

  it('lists every missing variable by name', () => {
    const err = catchEnvError(() =>
      loadEnv(fakeEnv({ GEMINI_API_KEY: undefined, GOOGLE_SHEET_ID: '', GROQ_MODEL: '   ' })),
    );
    expect(err.missing).toEqual(['GEMINI_API_KEY', 'GOOGLE_SHEET_ID', 'GROQ_MODEL']);
  });

  it('reports everything missing from an empty environment in one go', () => {
    const err = catchEnvError(() => loadEnv({}));
    expect(err.missing).toContain('WHATSAPP_ACCESS_TOKEN');
    expect(err.missing).toContain('NOTIFIER');
    expect(err.missing).not.toContain('PORT'); // has a default
  });

  it('never puts secret values in the error message', () => {
    const env = fakeEnv({ WHATSAPP_GRAPH_API_VERSION: 'fake-bad-version-SECRET', GEMINI_MODEL: '' });
    const err = catchEnvError(() => loadEnv(env));
    expect(err.message).toContain('WHATSAPP_GRAPH_API_VERSION');
    expect(err.message).not.toMatch(/SECRET/);
  });

  it('requires Telegram credentials only when NOTIFIER=telegram', () => {
    const err = catchEnvError(() => loadEnv(fakeEnv({ TELEGRAM_BOT_TOKEN: '' })));
    expect(err.missing).toEqual(['TELEGRAM_BOT_TOKEN']);

    const env = loadEnv(
      fakeEnv({
        NOTIFIER: 'discord',
        TELEGRAM_BOT_TOKEN: '',
        TELEGRAM_CHAT_ID: '',
        DISCORD_WEBHOOK_URL: 'https://discord.example/webhook',
      }),
    );
    expect(env.NOTIFIER).toBe('discord');
  });

  it('requires a Discord webhook when NOTIFIER=discord', () => {
    const err = catchEnvError(() => loadEnv(fakeEnv({ NOTIFIER: 'discord' })));
    expect(err.missing).toEqual(['DISCORD_WEBHOOK_URL']);
  });

  it('rejects invalid values with a reason', () => {
    const err = catchEnvError(() =>
      loadEnv(fakeEnv({ TIMEZONE: 'Mars/Olympus', MAX_SEATS_PER_BOOKING: '0', NOTIFIER: 'pigeon' })),
    );
    const keys = err.invalid.map((i) => i.key).sort();
    expect(keys).toEqual(['MAX_SEATS_PER_BOOKING', 'NOTIFIER', 'TIMEZONE']);
  });

  it('rejects a short verify token', () => {
    const err = catchEnvError(() => loadEnv(fakeEnv({ WHATSAPP_VERIFY_TOKEN: 'short' })));
    expect(err.invalid[0].key).toBe('WHATSAPP_VERIFY_TOKEN');
  });
});

// @ts-check
import { describe, it, expect } from 'vitest';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { fakeEnv } from './helpers/fakeEnv.js';

const serverPath = fileURLToPath(new URL('../src/server.js', import.meta.url));

/**
 * Start the real server process with exactly the given env (no .env file).
 * @param {Record<string, string | undefined>} env
 */
function startServer(env) {
  const child = spawn(process.execPath, [serverPath], {
    env: { PATH: process.env.PATH, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (d) => (stdout += d));
  child.stderr.on('data', (d) => (stderr += d));
  const exited = new Promise((resolve) => child.on('exit', (code) => resolve(code)));
  return { child, exited, out: () => ({ stdout, stderr }) };
}

describe('server process', () => {
  it('refuses to start when required env vars are missing, naming them', async () => {
    const env = fakeEnv({ WHATSAPP_ACCESS_TOKEN: '', GEMINI_API_KEY: undefined });
    const { exited, out } = startServer(env);
    expect(await exited).toBe(1);
    const { stderr } = out();
    expect(stderr).toContain('WHATSAPP_ACCESS_TOKEN');
    expect(stderr).toContain('GEMINI_API_KEY');
    expect(stderr).not.toContain('SECRET'); // no values leak
  });

  it('starts, serves /health, and shuts down cleanly on SIGTERM', async () => {
    const { child, exited, out } = startServer(fakeEnv({ LOG_LEVEL: 'info', PORT: '0' }));

    const port = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`no listen log: ${JSON.stringify(out())}`)), 5000);
      child.stdout.on('data', () => {
        const match = out().stdout.match(/"port":(\d+)/);
        if (match) {
          clearTimeout(timer);
          resolve(Number(match[1]));
        }
      });
    });

    const res = await fetch(`http://127.0.0.1:${port}/health`);
    expect(await res.json()).toEqual({ status: 'ok' });

    child.kill('SIGTERM');
    expect(await exited).toBe(0);
    expect(out().stdout).not.toContain('SECRET');
  });
});

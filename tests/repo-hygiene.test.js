// @ts-check
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const gitignore = readFileSync(new URL('../.gitignore', import.meta.url), 'utf8');

/** @param {string} path */
const isIgnored = (path) => {
  try {
    execFileSync('git', ['check-ignore', '-q', path], { cwd: new URL('..', import.meta.url) });
    return true;
  } catch {
    return false;
  }
};

describe('repo hygiene', () => {
  it.each(['.env', '.env.local', 'service-account.json', 'my-credentials.json', 'node_modules/x'])(
    'git ignores %s',
    (path) => expect(isIgnored(path)).toBe(true),
  );

  it('does not ignore .env.example', () => {
    expect(isIgnored('.env.example')).toBe(false);
    expect(gitignore).toContain('!.env.example');
  });
});

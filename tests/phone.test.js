// @ts-check
import { describe, it, expect } from 'vitest';
import { normalizePhone, samePhone, maskPhone } from '../src/utils/phone.js';

describe('normalizePhone', () => {
  it.each([
    ['923001234567', '923001234567'],
    ['+92 300 123-4567', '923001234567'],
    ['+92 (300) 1234567', '923001234567'],
    ['00923001234567', '923001234567'],
    [923001234567, '923001234567'],
  ])('%s -> %s', (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });

  it.each([
    ['0300 1234567', 'national format, country code unknown'],
    ['12345', 'too short'],
    ['1234567890123456', 'too long'],
    ['', 'empty'],
    ['call me', 'no digits'],
    [null, 'null'],
    [{}, 'not a string'],
  ])('rejects %s (%s)', (input) => {
    expect(normalizePhone(input)).toBeNull();
  });
});

describe('samePhone', () => {
  it('matches the same number written differently', () => {
    expect(samePhone('+92 300 1234567', '923001234567')).toBe(true);
  });
  it('does not match different numbers', () => {
    expect(samePhone('923001234567', '923001234568')).toBe(false);
  });
  it('never matches two invalid numbers', () => {
    expect(samePhone('', '')).toBe(false);
    expect(samePhone('0300 1234567', '0300 1234567')).toBe(false);
  });
});

describe('maskPhone', () => {
  it('keeps only the last 4 digits', () => {
    expect(maskPhone('923001234567')).toBe('****4567');
    expect(maskPhone('+92 300 1234567')).toBe('****4567');
  });
  it('fully masks very short values and handles empty input', () => {
    expect(maskPhone('123')).toBe('****');
    expect(maskPhone(undefined)).toBe('');
  });
});

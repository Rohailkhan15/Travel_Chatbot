// @ts-check

/**
 * Phone helpers. The canonical format everywhere in this app is WhatsApp's
 * `wa_id` format: digits only, with country code, no "+" (e.g. 923001234567).
 */

/** E.164 allows at most 15 digits. Shorter than 8 is not a real mobile number. */
const MIN_DIGITS = 8;
const MAX_DIGITS = 15;

/**
 * Normalize a phone number typed by staff or received from WhatsApp into
 * wa_id format. Accepts "+92 300 123-4567", "0092300...", "92300...".
 *
 * Returns null when the input cannot be turned into an international number.
 * National formats such as "0300 1234567" return null on purpose: guessing the
 * country code would let one customer's number match another's.
 *
 * @param {unknown} input
 * @returns {string | null}
 */
export function normalizePhone(input) {
  if (typeof input !== 'string' && typeof input !== 'number') return null;
  const raw = String(input).trim();
  if (!raw) return null;

  let digits = raw.replace(/\D/g, '');
  if (raw.startsWith('+')) {
    // already international
  } else if (digits.startsWith('00')) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0')) {
    return null; // national format, country code unknown
  }

  if (digits.length < MIN_DIGITS || digits.length > MAX_DIGITS) return null;
  return digits;
}

/**
 * True when two inputs are the same number after normalization.
 * Two invalid numbers are never equal.
 *
 * @param {unknown} a
 * @param {unknown} b
 */
export function samePhone(a, b) {
  const na = normalizePhone(a);
  return na !== null && na === normalizePhone(b);
}

/**
 * Mask a phone number for logs: keep only the last 4 digits.
 * Works on anything, so it is safe to call on unvalidated input.
 *
 * @param {unknown} input
 * @returns {string}
 */
export function maskPhone(input) {
  if (input === undefined || input === null || input === '') return '';
  const digits = String(input).replace(/\D/g, '');
  if (digits.length <= 4) return '****';
  return `****${digits.slice(-4)}`;
}

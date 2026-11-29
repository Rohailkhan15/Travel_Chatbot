// @ts-check
import pino from 'pino';
import { maskPhone } from './phone.js';

/**
 * Field names that hold a phone number anywhere in a log object.
 * Covers our own fields and WhatsApp webhook fields (`from`, `wa_id`, `to`).
 */
const PHONE_KEYS = ['phone', 'from', 'to', 'wa_id', 'recipient_id', 'display_phone_number'];

/** Field names that hold secrets or full message bodies. Removed entirely. */
const SECRET_KEYS = [
  'token',
  'accessToken',
  'access_token',
  'apiKey',
  'api_key',
  'secret',
  'password',
  'authorization',
  'Authorization',
  'privateKey',
  'private_key',
];

/** Paths are matched at the top level and one/two levels deep. */
const nest = (/** @type {string[]} */ keys) =>
  keys.flatMap((k) => [k, `*.${k}`, `*.*.${k}`]);

export const REDACT_SECRET_PATHS = [
  ...nest(SECRET_KEYS),
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-hub-signature-256"]',
  '*.headers.authorization',
];
export const MASK_PHONE_PATHS = nest(PHONE_KEYS);

/**
 * Create the app logger.
 *
 * - phone numbers in known fields are masked to the last 4 digits;
 * - secret fields are replaced with "[REDACTED]";
 * - message bodies must never be logged in full at info level. Log a length or
 *   a short preview at debug level instead (enforced by convention, see README).
 *
 * @param {{ level?: string, destination?: import('pino').DestinationStream }} [opts]
 */
export function createLogger({ level = 'info', destination } = {}) {
  /** @type {import('pino').LoggerOptions} */
  const options = {
    level,
    base: undefined, // no pid/hostname noise
    timestamp: pino.stdTimeFunctions.isoTime,
    redact: {
      paths: [...REDACT_SECRET_PATHS, ...MASK_PHONE_PATHS],
      censor: (value, path) => {
        const key = path[path.length - 1];
        return PHONE_KEYS.includes(key) ? maskPhone(value) : '[REDACTED]';
      },
    },
  };
  return destination ? pino(options, destination) : pino(options);
}

/** @typedef {import('pino').Logger} Logger */

// @ts-check
import { z } from 'zod';

/**
 * Environment configuration, validated once at startup.
 *
 * Rules (from the plan's Agent Rules):
 * - every secret comes from the environment, never from code;
 * - model names, the Graph API version and every limit come from here too;
 * - a missing or invalid variable stops the app with a message that names the
 *   variable but never prints its value.
 */

/** Empty strings count as "not set", so `FOO=` in .env behaves like a missing FOO. */
const blankToUndefined = (/** @type {unknown} */ v) =>
  typeof v === 'string' && v.trim() === '' ? undefined : v;

/** @param {(s: z.ZodString) => z.ZodType} [refine] extra string rules */
const str = (refine = (s) => s) => z.preprocess(blankToUndefined, refine(z.string().trim().min(1)));
const optionalStr = () => z.preprocess(blankToUndefined, z.string().trim().min(1).optional());
const positiveInt = () => z.preprocess(blankToUndefined, z.coerce.number().int().positive());

const timezone = () =>
  str((s) => s.refine(
    (tz) => {
      try {
        new Intl.DateTimeFormat('en', { timeZone: tz });
        return true;
      } catch {
        return false;
      }
    },
    { message: 'must be an IANA timezone, e.g. Asia/Karachi' },
  ));

const envSchema = z.object({
  NODE_ENV: z.preprocess(
    blankToUndefined,
    z.enum(['development', 'test', 'production']).default('development'),
  ),
  PORT: z.preprocess(blankToUndefined, z.coerce.number().int().min(0).max(65535).default(3000)),
  LOG_LEVEL: z.preprocess(
    blankToUndefined,
    z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  ),
  TIMEZONE: timezone(),
  AGENCY_NAME: str(),

  // WhatsApp Cloud API
  WHATSAPP_GRAPH_API_VERSION: str((s) => s.regex(/^v\d+\.\d+$/, 'must look like v23.0')),
  WHATSAPP_PHONE_NUMBER_ID: str(),
  WHATSAPP_ACCESS_TOKEN: str(),
  WHATSAPP_APP_SECRET: str(),
  WHATSAPP_VERIFY_TOKEN: str((s) => s.min(16, 'must be at least 16 characters')),
  WHATSAPP_REMINDER_TEMPLATE_NAME: str(),
  WHATSAPP_REMINDER_TEMPLATE_LANG: str(),

  // Google Sheets
  GOOGLE_SHEET_ID: str(),
  GOOGLE_SERVICE_ACCOUNT_JSON_BASE64: str(),

  // LLMs
  GEMINI_API_KEY: str(),
  GEMINI_MODEL: str(),
  GROQ_API_KEY: str(),
  GROQ_MODEL: str(),

  // Staff notifications
  NOTIFIER: z.preprocess(blankToUndefined, z.enum(['telegram', 'discord'])),
  TELEGRAM_BOT_TOKEN: optionalStr(),
  TELEGRAM_CHAT_ID: optionalStr(),
  TELEGRAM_STAFF_CHAT_ID: optionalStr(),
  DISCORD_WEBHOOK_URL: z.preprocess(blankToUndefined, z.url().optional()),

  // Business limits (all configurable, none hardcoded)
  REMINDER_MINUTES_BEFORE: positiveInt(),
  RATE_LIMIT_PER_MINUTE: positiveInt(),
  MAX_SEATS_PER_BOOKING: positiveInt(),
  MAX_ACTIVE_RESERVATIONS_PER_PHONE: positiveInt(),
  MAX_AUDIO_SECONDS: positiveInt(),
  MAX_AUDIO_BYTES: positiveInt(),
  HANDOFF_AUTO_RESUME_HOURS: positiveInt(),
  LLM_MAX_TOOL_ITERATIONS: positiveInt(),
});

/** Variables that become required depending on NOTIFIER. */
const NOTIFIER_REQUIREMENTS = /** @type {const} */ ({
  telegram: ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID'],
  discord: ['DISCORD_WEBHOOK_URL'],
});

/** @typedef {z.infer<typeof envSchema>} Env */

export class EnvValidationError extends Error {
  /**
   * @param {string[]} missing
   * @param {{ key: string, reason: string }[]} invalid
   */
  constructor(missing, invalid) {
    const lines = ['Invalid environment configuration. The app will not start.'];
    if (missing.length) lines.push(`Missing: ${missing.join(', ')}`);
    for (const { key, reason } of invalid) lines.push(`Invalid: ${key} (${reason})`);
    lines.push('See .env.example for every variable and what it is for.');
    super(lines.join('\n'));
    this.name = 'EnvValidationError';
    this.missing = missing;
    this.invalid = invalid;
  }
}

/**
 * Validate an environment object. Throws EnvValidationError listing variable
 * names only; values are never included in the message.
 *
 * @param {Record<string, string | undefined>} [source]
 * @returns {Readonly<Env>}
 */
export function loadEnv(source = process.env) {
  const result = envSchema.safeParse(source);

  /** @type {Set<string>} */
  const missing = new Set();
  /** @type {Map<string, string>} */
  const invalid = new Map();
  const isBlank = (/** @type {string} */ key) =>
    source[key] === undefined || String(source[key]).trim() === '';

  if (!result.success) {
    for (const issue of result.error.issues) {
      const key = String(issue.path[0] ?? '(root)');
      if (isBlank(key)) missing.add(key);
      else if (!invalid.has(key)) invalid.set(key, issue.message);
    }
  }

  // Checked by hand (not with a zod refinement) so these are reported in the
  // same error as every other missing variable, not only after a second run.
  const notifier = /** @type {keyof typeof NOTIFIER_REQUIREMENTS | undefined} */ (
    String(source.NOTIFIER ?? '').trim()
  );
  for (const key of NOTIFIER_REQUIREMENTS[notifier] ?? []) {
    if (isBlank(key)) missing.add(key);
  }

  if (result.success && missing.size === 0) return Object.freeze(result.data);

  throw new EnvValidationError(
    [...missing].sort(),
    [...invalid].map(([key, reason]) => ({ key, reason })),
  );
}

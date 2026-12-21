import 'dotenv/config';
import { z } from 'zod';

/**
 * Environment variables, validated once at startup (zod).
 * Booleans accept: 1/0, true/false, yes/no, on/off (case-insensitive).
 */
const booleanFromString = (defaultValue: boolean) =>
  z.preprocess((value) => {
    if (value === undefined) return defaultValue;
    if (typeof value !== 'string') return value;
    return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase());
  }, z.boolean());

const portNumber = z.coerce.number().int().min(1).max(65535);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_HOST: z.string().min(1).default('0.0.0.0'),
  APP_PORT: portNumber.default(3000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),

  POSTGRES_USER: z.string().min(1).default('audiobook'),
  POSTGRES_PASSWORD: z.string().min(1).default('audiobook'),
  POSTGRES_HOST: z.string().min(1).default('localhost'),
  POSTGRES_PORT: portNumber.default(5432),
  POSTGRES_DB: z.string().min(1).default('audiobook_harvester'),
  /** Direct connection string; takes precedence over the POSTGRES_* parts. */
  DATABASE_URL: z.string().min(1).optional(),

  /** Root folder of the downloaded library (inside the container: /library). */
  LIBRARY_ROOT: z.string().min(1).default('./library'),

  /** Politeness: explicit User-Agent sent to every source server. */
  USER_AGENT: z
    .string()
    .min(3)
    .default(
      'audiobook-harvester/0.1.0 (+https://github.com/digitaleflex/audiobook-harvester; personal offline library)',
    ),

  // --- Sources ---
  LIBRIVOX_ENABLED: booleanFromString(true),
  LIBRIVOX_BASE_URL: z.string().url().default('https://librivox.org/api/feed/audiobooks'),
  LIBRIVOX_MIN_REQUEST_INTERVAL_MS: z.coerce.number().int().min(0).default(1500),

  IA_ENABLED: booleanFromString(true),
  IA_BASE_URL: z.string().url().default('https://archive.org'),
  IA_MIN_REQUEST_INTERVAL_MS: z.coerce.number().int().min(0).default(1500),

  // --- Worker / downloads ---
  DOWNLOAD_CONCURRENCY: z.coerce.number().int().min(1).max(16).default(2),
  DOWNLOAD_MAX_RETRIES: z.coerce.number().int().min(0).default(5),
  DOWNLOAD_TIMEOUT_MS: z.coerce.number().int().min(1000).default(60_000),
  SYNC_DEFAULT_LIMIT: z.coerce.number().int().min(1).max(500).default(50),
});

export type Env = z.infer<typeof envSchema>;

export class EnvValidationError extends Error {}

/** Parse & validate an environment (defaults applied for missing keys). */
export function loadEnv(raw: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new EnvValidationError(`Invalid environment variables:\n${details}`);
  }
  return parsed.data;
}

/** Build the PostgreSQL connection string from parts when DATABASE_URL is absent. */
export function databaseUrl(from: Env = env): string {
  return (
    from.DATABASE_URL ??
    `postgres://${encodeURIComponent(from.POSTGRES_USER)}:${encodeURIComponent(
      from.POSTGRES_PASSWORD,
    )}@${from.POSTGRES_HOST}:${from.POSTGRES_PORT}/${from.POSTGRES_DB}`
  );
}

/** Validated environment (loaded once, from process.env + optional .env file). */
export const env: Env = (() => {
  try {
    return loadEnv();
  } catch (error) {
    console.error(error instanceof EnvValidationError ? error.message : error);
    process.exit(1);
  }
})();

import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  CORS_ORIGIN: z.string().default("*"),

  DATABASE_URL: z
    .string()
    .min(1)
    .refine(
      (s) => s.startsWith("postgresql://") || s.startsWith("postgres://"),
      "Must be a PostgreSQL URL",
    ),

  REDIS_URL: z.string().default("redis://127.0.0.1:6379"),

  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  ACCESS_TOKEN_TTL: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_TTL: z.coerce
    .number()
    .int()
    .positive()
    .default(60 * 60 * 24 * 7),

  COOKIE_NAME: z.string().default("cmm_refresh"),

  ALLOW_OPEN_REGISTRATION: z
    .union([z.literal("true"), z.literal("false")])
    .optional(),

  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),

  /// Ingest HMAC; alias CMM_HMAC_SECRET supported in getIngestHmacSecret()
  WEBHOOK_SECRET: z.string().min(16),
  /** Optional override; when set, used for ingest HMAC verification instead of WEBHOOK_SECRET */
  CMM_HMAC_SECRET: z.string().min(16).optional(),
  /** Identifies which HMAC key the agent should use (rotation); exposed via GET /api/v1/agent/config */
  HMAC_KEY_ID: z.string().min(1).default("default"),

  /** Public dashboard URL for device auth verification link (`…/device`; match Next dev, e.g. http://localhost:3000) */
  PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),

  RATE_LIMIT_DEVICE_AUTH_PER_MINUTE: z.coerce.number().int().positive().default(10),

  OPENAI_API_KEY: z.string().optional(),
  EMBEDDING_BASE_URL: z.string().url().default("https://api.openai.com/v1"),
  EMBEDDING_MODEL: z.string().default("text-embedding-3-small"),

  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default("gemini-2.0-flash"),

  RATE_LIMIT_IP_PER_MINUTE: z.coerce.number().int().positive().default(100),
  RATE_LIMIT_API_KEY_PER_MINUTE: z.coerce
    .number()
    .int()
    .positive()
    .default(1000),
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | null = null;

export function loadEnv(overrides?: Record<string, string | undefined>): Env {
  if (cached && !overrides) {
    return cached;
  }
  const parsed = envSchema.safeParse({ ...process.env, ...overrides });
  if (!parsed.success) {
    const msg = parsed.error.flatten().fieldErrors;
    throw new Error(`Invalid environment: ${JSON.stringify(msg)}`);
  }
  if (!overrides) {
    cached = parsed.data;
  }
  return parsed.data;
}

export function resetEnvCache(): void {
  cached = null;
}

/** Secret used to verify ingest HMAC (`CMM_HMAC_SECRET` or `WEBHOOK_SECRET`). */
export function getIngestHmacSecret(env: Env): string {
  return env.CMM_HMAC_SECRET ?? env.WEBHOOK_SECRET;
}

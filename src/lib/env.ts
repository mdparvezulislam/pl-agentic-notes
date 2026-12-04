import "server-only";
import { z } from "zod";

const boolish = z
  .string()
  .optional()
  .transform((value) => value === "true" || value === "1");

/**
 * Server environment contract.
 *
 * `getEnv` is intentionally lenient: it must be safe to import during builds and
 * tests with no secrets present. Production completeness is enforced by
 * `assertProductionEnv()` from the server entry points, not at module load.
 */
const ServerEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  APP_ROLE: z.enum(["all", "web", "worker"]).default("all"),

  // App
  APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  WORKER_PUBLIC_URL: z.string().url().optional(),
  AUTH_SECRET: z.string().min(16).optional(),
  AGENT_SIGNING_KEY: z.string().min(16).optional(),
  ENCRYPTION_KEY: z.string().min(16).optional(),
  ADMIN_EMAILS: z.string().default(""),

  // Database
  DATABASE_URL: z.string().min(1).optional(),

  // CloudHike Auth
  AUTH_URL: z.string().url().optional(),
  AUTH_PUBLISHABLE_KEY: z.string().optional(),
  AUTH_SECRET_KEY: z.string().optional(),

  // CloudHike Storage (S3-compatible)
  S3_ENDPOINT: z.string().url().optional(),
  S3_REGION: z.string().default("us-east-1"),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),

  // CloudHike AI (OpenAI-compatible)
  AI_BASE_URL: z.string().url().optional(),
  AI_API_KEY: z.string().optional(),
  AI_MODEL_FAST: z.string().default("anthropic/claude-haiku-4.5"),
  AI_MODEL_AGENT: z.string().default("anthropic/claude-sonnet-4.5"),
  AI_MODEL_CHEAP: z.string().default("google/gemini-2.5-flash"),
  AI_MODEL_VISION: z.string().default("google/gemini-2.5-flash"),

  // Direct provider keys (local/dev fallback when the gateway is not configured)
  GOOGLE_GENERATIVE_AI_API_KEY: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),

  // CloudHike Jobs
  JOBS_API_URL: z.string().url().optional(),
  JOBS_API_KEY: z.string().optional(),
  JOBS_TASK_SECRET: z.string().min(16).optional(),

  // Browserbase
  BROWSERBASE_API_KEY: z.string().optional(),
  BROWSERBASE_PROJECT_ID: z.string().optional(),
  BROWSERBASE_REGION: z.string().default("ap-southeast-1"),

  // Fish Audio
  FISH_API_KEY: z.string().optional(),
  FISH_API_URL: z.string().url().default("https://api.fish.audio"),
  FISH_ASR_MODEL: z.string().default("transcribe-2-pro"),

  // Stripe (optional until billing lands)
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_PRICE_MONTHLY: z.string().optional(),
  STRIPE_PRICE_YEARLY: z.string().optional(),

  // CloudHike Connect
  CLOUDHIKE_CLIENT_ID: z.string().optional(),
  CLOUDHIKE_CLIENT_SECRET: z.string().optional(),
  CLOUDHIKE_API_URL: z.string().url().default("https://cloudhike.dev/api"),

  // Infra
  REDIS_URL: z.string().optional(),
  SENTRY_DSN: z.string().optional(),
  POSTHOG_KEY: z.string().optional(),
  POSTHOG_HOST: z.string().url().default("https://us.i.posthog.com"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  CRON_SECRET: z.string().optional(),

  // Optional local payments (Phase 10)
  BKASH_ENABLED: boolish,
  NEXT_PUBLIC_BKASH_NUMBER: z.string().default("01XXXXXXXXX"),
  NEXT_PUBLIC_PRO_MONTHLY_BDT: z.coerce.number().int().positive().default(149),
  NEXT_PUBLIC_PRO_YEARLY_BDT: z.coerce.number().int().positive().default(999),
  PLAN_MONTHLY_USD: z.coerce.number().positive().default(5),
  PLAN_YEARLY_USD: z.coerce.number().positive().default(39.99),

  // Google OAuth & Cloudflare R2
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET_NAME: z.string().optional(),
  NEXT_PUBLIC_R2_PUBLIC_URL: z.string().optional(),
});

export type ServerEnv = z.infer<typeof ServerEnvSchema>;

export function getEnv(source: Record<string, unknown> = process.env): ServerEnv {
  return ServerEnvSchema.parse(source);
}

export function getAdminEmails(env: ServerEnv = getEnv()): Set<string> {
  return new Set(
    env.ADMIN_EMAILS.split(",")
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean),
  );
}

const REQUIRED_IN_PRODUCTION = [
  "DATABASE_URL",
  "AUTH_SECRET",
  "S3_ENDPOINT",
  "S3_BUCKET",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
] as const;

/** Fail fast at boot in production; call from the server/worker entry only. */
export function assertProductionEnv(env: ServerEnv = getEnv()): void {
  if (env.NODE_ENV !== "production") return;
  const missing = REQUIRED_IN_PRODUCTION.filter((key) => !env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required production environment: ${missing.join(", ")}`);
  }
  const hasGateway = Boolean(env.AI_BASE_URL && env.AI_API_KEY);
  const hasDirectKey = Boolean(
    env.GOOGLE_GENERATIVE_AI_API_KEY || env.ANTHROPIC_API_KEY || env.OPENAI_API_KEY,
  );
  if (!hasGateway && !hasDirectKey) {
    throw new Error("Configure AI_BASE_URL + AI_API_KEY or a direct provider key.");
  }
}

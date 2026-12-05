import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { getEnv, getCloudHikeClientId, isStripeConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";

async function databaseReachable(): Promise<boolean> {
  if (!getEnv().DATABASE_URL) return false;
  try {
    await Promise.race([
      getDb().execute(sql`select 1`),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 2500)),
    ]);
    return true;
  } catch {
    return false;
  }
}

export async function GET() {
  const env = getEnv();
  const database = await databaseReachable();

  return NextResponse.json({
    ok: database,
    service: "pl-agentic-notebook",
    version: "0.3.0",
    role: env.APP_ROLE,
    timestamp: new Date().toISOString(),
    // Presence only — never expose secret values.
    checks: {
      database,
      auth: Boolean(env.AUTH_SECRET),
      google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
      storage: Boolean(env.S3_BUCKET && env.S3_ENDPOINT),
      ai: Boolean(
        (env.AI_BASE_URL && env.AI_API_KEY) ||
          env.ANTHROPIC_API_KEY ||
          env.GOOGLE_GENERATIVE_AI_API_KEY ||
          env.OPENAI_API_KEY,
      ),
      jobs: Boolean(env.JOBS_API_URL && env.JOBS_API_KEY),
      browser: Boolean(env.BROWSERBASE_API_KEY && env.BROWSERBASE_PROJECT_ID),
      voice: Boolean(env.FISH_API_KEY),
      billing: isStripeConfigured(env),
      connect: Boolean(getCloudHikeClientId(env) && env.CLOUDHIKE_CLIENT_SECRET),
      email: Boolean(env.EMAIL_API_URL && env.EMAIL_API_KEY),
    },
  });
}

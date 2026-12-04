import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";

export function GET() {
  const env = getEnv();
  return NextResponse.json({
    ok: true,
    service: "pl-agentic-notebook",
    role: env.APP_ROLE,
    version: "0.1.0",
    timestamp: new Date().toISOString(),
    // Presence only — never expose secret values.
    checks: {
      database: Boolean(env.DATABASE_URL),
      auth: Boolean(env.AUTH_URL && env.AUTH_PUBLISHABLE_KEY),
      storage: Boolean(env.S3_BUCKET && env.S3_ENDPOINT),
      ai: Boolean(env.AI_BASE_URL && env.AI_API_KEY),
      jobs: Boolean(env.JOBS_API_URL && env.JOBS_API_KEY),
      browser: Boolean(env.BROWSERBASE_API_KEY),
      voice: Boolean(env.FISH_API_KEY),
      billing: Boolean(env.STRIPE_SECRET_KEY),
    },
  });
}

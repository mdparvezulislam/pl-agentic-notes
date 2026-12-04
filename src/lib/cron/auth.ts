import "server-only";
import { timingSafeEqual } from "node:crypto";
import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { verifyCloudHikeSignature } from "@/lib/cron/signature";

function safeEqualString(expected: string, actual: string): boolean {
  const left = Buffer.from(expected);
  const right = Buffer.from(actual);
  if (left.length === 0 || left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function bearerToken(req: Request): string | null {
  const header = req.headers.get("authorization");
  if (!header) return null;
  const [scheme, token] = header.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) return null;
  return token.trim();
}

export function hasCronSecret(): boolean {
  return Boolean(getEnv().CRON_SECRET);
}

function unauthorized(messageEn: string): AppError {
  return new AppError({
    code: "UNAUTHORIZED",
    status: 401,
    messageBn: "এই এন্ডপয়েন্টে অ্যাক্সেসের অনুমতি নেই।",
    messageEn,
  });
}

/**
 * Authorises internal scheduler requests:
 *   1. `Authorization: Bearer <CRON_SECRET>` (dashboard cron, self-hosted worker)
 *   2. CloudHike Jobs HMAC signature over `<timestamp>.<raw body>`.
 * An unset secret fails closed — the endpoint is never public.
 */
export function authorizeCronRequest(req: Request, rawBody: string): void {
  const env = getEnv();
  const token = bearerToken(req);
  if (env.CRON_SECRET && token && safeEqualString(env.CRON_SECRET, token)) return;

  const jobsSecret = env.JOBS_API_KEY ?? env.JOBS_TASK_SECRET ?? null;
  const signatureOk = verifyCloudHikeSignature({
    headers: {
      signature: req.headers.get("x-cloudhike-signature"),
      timestamp: req.headers.get("x-cloudhike-timestamp"),
    },
    rawBody,
    secret: jobsSecret,
  });
  if (signatureOk) return;

  throw unauthorized("Invalid or missing scheduler credentials.");
}

export function isCronBearer(req: Request): boolean {
  const env = getEnv();
  const token = bearerToken(req);
  return Boolean(env.CRON_SECRET && token && safeEqualString(env.CRON_SECRET, token));
}

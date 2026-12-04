import "server-only";
import { getAdminEmails, getEnv } from "@/lib/env";
import { AppError } from "@/lib/errors";
import type { SessionClaims } from "./jwt";
import { readSessionClaims } from "./session";

export function unauthorized(messageBn = "আগে লগইন করুন।"): AppError {
  return new AppError({
    code: "UNAUTHORIZED",
    status: 401,
    messageBn,
    messageEn: "Authentication required.",
  });
}

export function forbidden(messageBn = "এই কাজটি করার অনুমতি নেই।"): AppError {
  return new AppError({
    code: "FORBIDDEN",
    status: 403,
    messageBn,
    messageEn: "You do not have permission to do that.",
  });
}

/** Route handlers call this first; it returns the signed session claims. */
export async function requireSession(): Promise<SessionClaims> {
  const claims = await readSessionClaims();
  if (!claims) throw unauthorized();
  return claims;
}

/** Admin check is by email until the users row is loaded. */
export function requireAdminEmail(email: string | null | undefined): void {
  if (!email) throw forbidden();
  const admins = getAdminEmails(getEnv());
  if (!admins.has(email.toLowerCase())) throw forbidden();
}

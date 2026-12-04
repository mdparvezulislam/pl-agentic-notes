import "server-only";
import { cookies } from "next/headers";
import { getEnv } from "@/lib/env";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
  verifySessionToken,
  type SessionClaims,
} from "./jwt";

function requireSecret(): string {
  const secret = getEnv().AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET is not configured.");
  }
  return secret;
}

export async function setSessionCookie(claims: SessionClaims): Promise<void> {
  const token = await signSessionToken(claims, requireSecret());
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function readSessionCookie(): Promise<string | null> {
  const jar = await cookies();
  return jar.get(SESSION_COOKIE)?.value ?? null;
}

export async function readSessionClaims(): Promise<SessionClaims | null> {
  const token = await readSessionCookie();
  if (!token) return null;
  return verifySessionToken(token, requireSecret());
}

export async function clearSessionCookie(): Promise<void> {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS };
export type { SessionClaims };

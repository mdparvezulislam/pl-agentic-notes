import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { timingSafeEqual } from "node:crypto";
import { getSession } from "@/lib/auth";
import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { log } from "@/lib/log";
import {
  CONNECT_STATE_COOKIE,
  completeConnection,
} from "@/lib/connect/cloudhike-connect";

function statesMatch(expected: string, actual: string): boolean {
  const left = Buffer.from(expected);
  const right = Buffer.from(actual);
  if (left.length === 0 || left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function settingsUrl(query: string): URL {
  return new URL(`/dashboard/settings?${query}`, getEnv().APP_URL);
}

/**
 * CloudHike Connect callback: verifies state, exchanges the code server-side,
 * stores the encrypted token and redirects back to Settings with a result flag.
 */
export async function GET(req: Request) {
  const requestUrl = new URL(req.url);
  const oauthError = requestUrl.searchParams.get("error");
  const code = requestUrl.searchParams.get("code");
  const state = requestUrl.searchParams.get("state");

  const finish = (target: URL): NextResponse => {
    const response = NextResponse.redirect(target);
    response.cookies.set(CONNECT_STATE_COOKIE, "", { path: "/", maxAge: 0 });
    return response;
  };

  const fail = (reason: string): NextResponse =>
    finish(settingsUrl(`cloudhike=error&reason=${encodeURIComponent(reason)}`));

  if (oauthError) return fail(oauthError);
  if (!code) return fail("missing_code");
  if (!state) return fail("missing_state");

  const cookieStore = await cookies();
  const storedState = cookieStore.get(CONNECT_STATE_COOKIE)?.value;
  if (!storedState || !statesMatch(storedState, state)) {
    return fail("state_mismatch");
  }

  const ctx = await getSession();
  if (!ctx) {
    return finish(new URL("/login?next=/dashboard/settings", getEnv().APP_URL));
  }

  try {
    await completeConnection(ctx.user.id, code);
    return finish(settingsUrl("cloudhike=connected"));
  } catch (err) {
    const reason =
      err instanceof AppError ? err.code.toLowerCase() : "connect_failed";
    log.warn("CloudHike Connect callback failed", {
      userId: ctx.user.id,
      reason,
      error: err instanceof Error ? err.message : String(err),
    });
    return fail(reason);
  }
}

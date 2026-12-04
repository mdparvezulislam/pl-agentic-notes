import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-response";
import { getEnv } from "@/lib/env";
import {
  CONNECT_STATE_COOKIE,
  CONNECT_STATE_MAX_AGE_SECONDS,
  assertConnectConfigured,
  buildAuthorizeUrl,
  newConnectState,
} from "@/lib/connect/cloudhike-connect";

function attachStateCookie(response: NextResponse, state: string): NextResponse {
  response.cookies.set(CONNECT_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: getEnv().NODE_ENV === "production",
    path: "/",
    maxAge: CONNECT_STATE_MAX_AGE_SECONDS,
  });
  return response;
}

/**
 * Starts the CloudHike Connect consent flow.
 *
 * - Browser navigation: 302 to CloudHike with a random state cookie.
 * - `?format=json`: returns `{ url }` so the client can show errors nicely.
 */
export async function GET(req: Request) {
  try {
    await requireUser();
    assertConnectConfigured();

    const state = newConnectState();
    const authorizeUrl = buildAuthorizeUrl(state);
    const wantsJson = new URL(req.url).searchParams.get("format") === "json";

    if (wantsJson) {
      return attachStateCookie(NextResponse.json({ url: authorizeUrl }), state);
    }

    return attachStateCookie(NextResponse.redirect(authorizeUrl), state);
  } catch (err) {
    return handleApiError(err);
  }
}

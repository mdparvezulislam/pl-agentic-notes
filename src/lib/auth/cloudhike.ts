import "server-only";
import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/errors";

export type CloudHikeUser = {
  id: string;
  email: string;
  name?: string;
  image?: string | null;
  emailVerified?: boolean;
};

export type CloudHikeSession = {
  token: string;
  user: CloudHikeUser;
};

function config() {
  const env = getEnv();
  if (!env.AUTH_URL || !env.AUTH_PUBLISHABLE_KEY) {
    throw new AppError({
      code: "AUTH_NOT_CONFIGURED",
      status: 503,
      messageBn: "লগইন সার্ভিস এখনো কনফিগার করা হয়নি।",
      messageEn: "Auth service is not configured.",
    });
  }
  return {
    url: env.AUTH_URL.replace(/\/$/, ""),
    key: env.AUTH_PUBLISHABLE_KEY,
  };
}

async function request<T>(
  path: string,
  init: { method?: string; body?: unknown; token?: string } = {},
): Promise<T> {
  const { url, key } = config();
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "x-api-key": key,
  };
  if (init.token) headers.authorization = `Bearer ${init.token}`;

  let response: Response;
  try {
    response = await fetch(`${url}${path}`, {
      method: init.method ?? "GET",
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new AppError({
      code: "AUTH_UNAVAILABLE",
      status: 503,
      messageBn: "লগইন সার্ভিসে সংযোগ করা যাচ্ছে না। একটু পরে চেষ্টা করুন।",
      messageEn: "Could not reach the auth service.",
    });
  }

  if (!response.ok) {
    let message = `Auth request failed (${response.status}).`;
    try {
      const body = (await response.json()) as { message?: string };
      if (body.message) message = body.message;
    } catch {
      // ignore non-JSON error bodies
    }
    throw new AppError({
      code: response.status === 401 ? "AUTH_INVALID" : "AUTH_FAILED",
      status: response.status === 401 ? 401 : 502,
      messageBn:
        response.status === 401
          ? "ইমেইল বা পাসওয়ার্ড সঠিক নয়।"
          : "লগইন সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।",
      messageEn: message,
    });
  }

  return (await response.json()) as T;
}

export async function signUpWithEmail(input: {
  name: string;
  email: string;
  password: string;
}): Promise<CloudHikeSession> {
  return request<CloudHikeSession>("/sign-up/email", {
    method: "POST",
    body: input,
  });
}

export async function signInWithEmail(input: {
  email: string;
  password: string;
}): Promise<CloudHikeSession> {
  return request<CloudHikeSession>("/sign-in/email", {
    method: "POST",
    body: input,
  });
}

export async function getCloudHikeSession(
  token: string,
): Promise<CloudHikeSession | null> {
  const result = await request<{ user?: CloudHikeUser } | null>("/get-session", {
    token,
  });
  if (!result?.user?.id) return null;
  return { token, user: result.user };
}

export async function signOutFromCloudHike(token: string): Promise<void> {
  try {
    await request<unknown>("/sign-out", { method: "POST", token });
  } catch {
    // Signing out locally is enough; a failed remote revoke must not trap the user.
  }
}

export function googleSignInUrl(returnTo: string): string {
  const { url } = config();
  return `${url}/social/google?to=${encodeURIComponent(returnTo)}`;
}

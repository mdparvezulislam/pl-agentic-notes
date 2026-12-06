import "server-only";
import { cache } from "react";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { accounts, sessions, users, verifications } from "@/db/schema";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { getAdminEmails, getEnv } from "@/lib/env";
import { buildResetPasswordEmail, isEmailConfigured, sendEmail } from "@/lib/email";
import { AppError } from "@/lib/errors";
import { log } from "@/lib/log";

/** True only when both Google OAuth keys are configured. */
export function isGoogleAuthEnabled(env = getEnv()): boolean {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

/** Password reset needs a working transactional email provider. */
export function isPasswordResetEnabled(env = getEnv()): boolean {
  return isEmailConfigured(env);
}

/**
 * Returns a Proxy that resolves `getDb()` on every property/method access.
 *
 * `getAuth()` caches the Better Auth instance per isolate, whereas Cloudflare
 * Workers (`runWithRequestDb`) bind a fresh `postgres` connection per request
 * and close it when the request finishes. Passing a direct `getDb()` instance
 * into `drizzleAdapter` would pin Request #1's closed socket into the cached
 * Better Auth instance and fail subsequent requests with CONNECTION_ENDED.
 */
function createDynamicDb(connectionString?: string): ReturnType<typeof getDb> {
  return new Proxy({} as ReturnType<typeof getDb>, {
    get(_target, prop) {
      const activeDb = getDb(connectionString);
      const value = Reflect.get(activeDb, prop, activeDb);
      return typeof value === "function" ? value.bind(activeDb) : value;
    },
  });
}

/**
 * Builds a Better Auth instance. Called at most once per process — see
 * `getAuth()` for the cache.
 */
function buildAuth(env: ReturnType<typeof getEnv>) {
  const db = createDynamicDb(env.DATABASE_URL);
  const adminEmails = getAdminEmails(env);

  const googleClientId = env.GOOGLE_CLIENT_ID;
  const googleClientSecret = env.GOOGLE_CLIENT_SECRET;
  const socialProviders =
    googleClientId && googleClientSecret
      ? {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
          },
        }
      : undefined;

  return betterAuth({
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        user: users,
        session: sessions,
        account: accounts,
        verification: verifications,
      },
    }),
    secret: env.AUTH_SECRET,
    baseURL: env.APP_URL,
    trustedOrigins: Array.from(
      new Set(
        [
          env.APP_URL,
          env.NEXT_PUBLIC_APP_URL,
          "https://pan.projuktilabs.tech",
          "http://localhost:3000",
          "http://localhost:5173",
          "http://127.0.0.1:3000",
          "http://127.0.0.1:5173",
        ].filter(Boolean),
      ),
    ),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      autoSignIn: true,
      resetPasswordTokenExpiresIn: 60 * 60,
      password: {
        hash: hashPassword,
        verify: verifyPassword,
      },
      sendResetPassword: async ({ user, url }) => {
        // Better Auth only calls this when an email provider is configured;
        // without one the forgot-password page shows a "configure email"
        // state instead of calling this route.
        const message = buildResetPasswordEmail(url);
        const result = await sendEmail({
          to: user.email,
          subject: message.subject,
          html: message.html,
          text: message.text,
        });
        if (!result.sent) {
          // Do not throw: Better Auth would leak provider failures. The page
          // still shows the neutral "check your email" confirmation.
          log.warn("Password reset email was not delivered", { error: result.error });
        }
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 90,
      updateAge: 60 * 60 * 24,
      cookieCache: {
        enabled: true,
        maxAge: 60 * 5,
      },
    },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 60,
    },
    ...(socialProviders ? { socialProviders } : {}),
    user: {
      additionalFields: {
        role: { type: "string", defaultValue: "user" },
        plan: { type: "string", defaultValue: "free" },
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            const isAdmin = adminEmails.has(user.email.toLowerCase());
            return {
              data: {
                ...user,
                role: isAdmin ? "admin" : "user",
              },
            };
          },
        },
      },
    },
    advanced: {
      cookiePrefix: "pan",
      ipAddress: {
        ipAddressHeaders: ["cf-connecting-ip", "x-forwarded-for"],
      },
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: "lax",
        secure: env.NODE_ENV === "production",
      },
    },
  });
}

/**
 * Memoised Better Auth instances, keyed by the config that built them.
 * Constructing the instance is pure CPU (adapters, KMS, rate limiter), so it
 * is built once per isolate instead of once per request.
 */
const authInstanceCache = new Map<string, ReturnType<typeof buildAuth>>();

/**
 * The process-wide Better Auth instance.
 *
 * Never sign sessions with a public fallback: a predictable secret lets anyone
 * mint a valid cookie for any user id.
 */
export function getAuth() {
  const env = getEnv();
  if (!env.AUTH_SECRET) {
    throw new Error(
      "AUTH_SECRET is required. Generate one with `openssl rand -base64 48`.",
    );
  }

  const cacheKey = `${env.AUTH_SECRET}|${env.DATABASE_URL}|${env.APP_URL}`;
  const cached = authInstanceCache.get(cacheKey);
  if (cached) return cached;

  const instance = buildAuth(env);
  authInstanceCache.set(cacheKey, instance);
  return instance;
}

function isTransientConnectionError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const text = `${err.name} ${err.message}`.toLowerCase();
  return (
    text.includes("connection_closed") ||
    text.includes("connection_ended") ||
    text.includes("connect_timeout") ||
    text.includes("econnreset") ||
    text.includes("etimedout") ||
    text.includes("socket") ||
    text.includes("terminated")
  );
}

/**
 * Identity from the signed session cookie only — **no database round trip**.
 *
 * With `session.cookieCache` enabled Better Auth can validate the session from
 * the cookie it issued, so this resolves in microseconds. Use it to gate a
 * route and to learn the user id, then fetch whatever else you need in
 * parallel with the page's own queries.
 */
export const getAuthIdentity = cache(async () => {
  const auth = getAuth();
  const hdrs = await headers();
  const session = await auth.api.getSession({ headers: hdrs });
  if (!session) return null;
  // The cookie cache also carries the basic profile, so callers that only need
  // "who is this" (nav state, share acceptance) never touch the database.
  return {
    session: session.session,
    userId: session.user.id,
    email: session.user.email,
    name: session.user.name,
  };
});

/** One `users` row read. Safe to call in parallel with other data queries. */
export const getUserRecord = cache(async (userId: string) => {
  const db = getDb();
  let dbUser: typeof users.$inferSelect | undefined;
  try {
    [dbUser] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  } catch (err) {
    if (!isTransientConnectionError(err)) throw err;
    await new Promise((resolve) => setTimeout(resolve, 150));
    [dbUser] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  }
  return dbUser ?? null;
});

/**
 * Full session context: identity + the user row.
 *
 * Prefer `getAuthIdentity()` + `getUserRecord()` in pages so the row read can
 * overlap the page's own queries; this combined form is kept for route
 * handlers and call sites that need both in one await.
 */
export const getSession = cache(async () => {
  const identity = await getAuthIdentity();
  if (!identity) return null;

  const dbUser = await getUserRecord(identity.userId);
  if (!dbUser) return null;
  return { session: identity.session, user: dbUser };
});

export async function requireUser() {
  const ctx = await getSession();
  if (!ctx) {
    throw new AppError({
      code: "UNAUTHORIZED",
      status: 401,
      messageBn: "অনুগ্রহ করে প্রথমে লগইন করুন।",
      messageEn: "Authentication required.",
    });
  }
  return ctx;
}

export async function requireAdmin() {
  const ctx = await requireUser();
  if (ctx.user.role !== "admin") {
    throw new AppError({
      code: "FORBIDDEN",
      status: 403,
      messageBn: "এই পেজটি শুধুমাত্র অ্যাডমিনের জন্য।",
      messageEn: "Admin access required.",
    });
  }
  return ctx;
}

import "server-only";
import { cache } from "react";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { accounts, sessions, users, verifications } from "@/db/schema";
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

export function getAuth() {
  const env = getEnv();
  // Never sign sessions with a public fallback: a predictable secret lets
  // anyone mint a valid cookie for any user id.
  if (!env.AUTH_SECRET) {
    throw new Error(
      "AUTH_SECRET is required. Generate one with `openssl rand -base64 48`.",
    );
  }
  const db = getDb(env.DATABASE_URL);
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

export const getSession = cache(async () => {
  const auth = getAuth();
  const hdrs = await headers();
  const session = await auth.api.getSession({ headers: hdrs });
  if (!session) return null;

  const db = getDb();
  let dbUser: typeof users.$inferSelect | undefined;
  try {
    [dbUser] = await db
      .select()
      .from(users)
      .where(eq(users.id, session.user.id))
      .limit(1);
  } catch (err) {
    if (!isTransientConnectionError(err)) throw err;
    await new Promise((resolve) => setTimeout(resolve, 150));
    [dbUser] = await db
      .select()
      .from(users)
      .where(eq(users.id, session.user.id))
      .limit(1);
  }

  if (!dbUser) return null;
  return { session: session.session, user: dbUser };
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

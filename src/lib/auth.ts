import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { accounts, sessions, users, verifications } from "@/db/schema";
import { getAdminEmails, getEnv } from "@/lib/env";
import { AppError } from "@/lib/errors";

export function getAuth() {
  const env = getEnv();
  if (process.env.NODE_ENV === "production" && !env.AUTH_SECRET) {
    throw new Error("AUTH_SECRET is required in production.");
  }
  const db = getDb(env.DATABASE_URL);
  const adminEmails = getAdminEmails(env);

  const socialProviders =
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: env.GOOGLE_CLIENT_ID,
            clientSecret: env.GOOGLE_CLIENT_SECRET,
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
    secret: env.AUTH_SECRET ?? "dev-only-secret-change-in-production-32ch",
    baseURL: env.NEXT_PUBLIC_APP_URL,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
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
      ipAddress: {
        ipAddressHeaders: ["cf-connecting-ip", "x-forwarded-for"],
      },
    },
  });
}

export async function getSession() {
  const auth = getAuth();
  const hdrs = await headers();
  const session = await auth.api.getSession({ headers: hdrs });
  if (!session) return null;

  const db = getDb();
  const [dbUser] = await db
    .select()
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1);

  if (!dbUser) return null;
  return { session: session.session, user: dbUser };
}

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

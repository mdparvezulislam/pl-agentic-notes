import "server-only";
import { and, count, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { notebooks, usageCounters, users } from "@/db/schema";
import { AppError } from "@/lib/errors";

export type QuotaAction =
  | "create_notebook"
  | "ai_chat"
  | "pdf_analyze"
  | "voice_note"
  | "browser"
  | "schedule";

export type PlanLimits = {
  maxNotebooks: number;
  monthlyAiActions: number;
  monthlyAiPages: number;
  monthlyVoiceSeconds: number;
  maxSchedules: number;
};

export const PLAN_LIMITS: Record<"free" | "monthly" | "yearly", PlanLimits> = {
  free: {
    maxNotebooks: 2,
    monthlyAiActions: 5,
    monthlyAiPages: 0,
    monthlyVoiceSeconds: 10 * 60,
    maxSchedules: 0,
  },
  monthly: {
    maxNotebooks: Number.POSITIVE_INFINITY,
    monthlyAiActions: 300,
    monthlyAiPages: 20,
    monthlyVoiceSeconds: 120 * 60,
    maxSchedules: 5,
  },
  yearly: {
    maxNotebooks: Number.POSITIVE_INFINITY,
    monthlyAiActions: 400,
    monthlyAiPages: 30,
    monthlyVoiceSeconds: 180 * 60,
    maxSchedules: 10,
  },
};

/** YYYY-MM in Asia/Dhaka — the billing/usage period for all counters. */
export function getUsagePeriod(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
  }).format(date);
}

/** Kept for compatibility with early Phase 1 code. */
export function getTodayDhaka(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function limitsFor(plan: string, isProActive: boolean): PlanLimits {
  if (!isProActive) return PLAN_LIMITS.free;
  return plan === "yearly" ? PLAN_LIMITS.yearly : PLAN_LIMITS.monthly;
}

export function isPlanActive(user: {
  plan: string;
  planExpiresAt: Date | null;
}): boolean {
  if (user.plan !== "monthly" && user.plan !== "yearly") return false;
  return !user.planExpiresAt || user.planExpiresAt.getTime() > Date.now();
}

export async function assertPlanAllows(userId: string, action: QuotaAction) {
  const db = getDb();
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);

  if (!user) {
    throw new AppError({
      code: "UNAUTHORIZED",
      status: 401,
      messageBn: "ইউজার পাওয়া যায়নি।",
      messageEn: "User not found.",
    });
  }

  const isPro = isPlanActive(user);
  const limits = limitsFor(user.plan, isPro);

  if (action === "create_notebook") {
    const [row] = await db
      .select({ value: count() })
      .from(notebooks)
      .where(and(eq(notebooks.userId, userId), isNull(notebooks.archivedAt)));

    const total = Number(row?.value ?? 0);
    if (total >= limits.maxNotebooks) {
      throw new AppError({
        code: "NOTEBOOK_LIMIT",
        status: 402,
        messageBn: `ফ্রি প্ল্যানে সর্বোচ্চ ${limits.maxNotebooks}টি নোটবুক রাখা যায়। আরও নোটবুকের জন্য Pro প্ল্যান নিন।`,
        messageEn: `Free plan is limited to ${limits.maxNotebooks} notebooks. Upgrade to Pro.`,
      });
    }
    return { user, isPro, limits };
  }

  if (action === "schedule") {
    return { user, isPro, limits };
  }

  const period = getUsagePeriod();

  if (action === "ai_chat" || action === "pdf_analyze" || action === "browser") {
    const [row] = await db
      .select({ used: usageCounters.used })
      .from(usageCounters)
      .where(
        and(
          eq(usageCounters.userId, userId),
          eq(usageCounters.period, period),
          eq(usageCounters.kind, "ai_chat"),
        ),
      )
      .limit(1);

    const used = row?.used ?? 0;
    if (used >= limits.monthlyAiActions) {
      throw new AppError({
        code: "QUOTA_EXCEEDED",
        status: 402,
        messageBn: isPro
          ? "এই মাসের AI ব্যবহারের সীমা শেষ হয়েছে। পরের মাসে রিসেট হবে।"
          : "এই মাসের ৫টি ফ্রি AI ব্যবহার শেষ হয়েছে। আনলিমিটেড ব্যবহারের জন্য Pro প্ল্যান নিন।",
        messageEn: isPro
          ? "Monthly AI fair-use limit reached."
          : "Free monthly AI limit reached. Upgrade to Pro.",
      });
    }
  }

  if (action === "voice_note") {
    const [row] = await db
      .select({ used: usageCounters.used })
      .from(usageCounters)
      .where(
        and(
          eq(usageCounters.userId, userId),
          eq(usageCounters.period, period),
          eq(usageCounters.kind, "voice_sec"),
        ),
      )
      .limit(1);

    const used = row?.used ?? 0;
    if (used >= limits.monthlyVoiceSeconds) {
      throw new AppError({
        code: "VOICE_QUOTA_EXCEEDED",
        status: 402,
        messageBn: `এই মাসের ভয়েস নোটের সীমা শেষ হয়েছে (${Math.round(limits.monthlyVoiceSeconds / 60)} মিনিট)।`,
        messageEn: "Monthly voice quota reached.",
      });
    }
  }

  return { user, isPro, limits };
}

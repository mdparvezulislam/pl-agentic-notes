import "server-only";
import { and, count, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { notebooks, usageCounters, users } from "@/db/schema";
import { AppError } from "@/lib/errors";

export type QuotaAction =
  | "create_notebook"
  | "ai_chat"
  | "pdf_analyze"
  | "ai_page"
  | "voice_note"
  | "browser"
  | "schedule"
  | "upload";

export type UsageKind = "ai_chat" | "ai_page" | "voice_sec" | "browser_sec";

export type PlanLimits = {
  maxNotebooks: number;
  monthlyAiActions: number;
  monthlyAiPages: number;
  monthlyVoiceSeconds: number;
  monthlyBrowserSeconds: number;
  maxSchedules: number;
  /** Rough storage ceiling in bytes (documents + images + covers). */
  maxStorageBytes: number;
};

/**
 * Plan matrix — the single source of truth. Mirrors the Pricing & Upgrade page
 * and must also be reflected in `docs/10-COMPLETE-A-TO-Z-PLAN.md`.
 *
 * Free:    2 notebooks, 5 AI uses / month, no scheduled agent, no AI pages.
 * Monthly: unlimited notebooks, 5 000 AI uses (fair use), 20 AI pages.
 * Yearly:  unlimited notebooks, 8 000 AI uses (fair use), 30 AI pages.
 */
export const PLAN_LIMITS: Record<"free" | "monthly" | "yearly", PlanLimits> = {
  free: {
    maxNotebooks: 2,
    monthlyAiActions: 5,
    monthlyAiPages: 0,
    monthlyVoiceSeconds: 10 * 60,
    monthlyBrowserSeconds: 10 * 60,
    maxSchedules: 0,
    maxStorageBytes: 100 * 1024 * 1024,
  },
  monthly: {
    maxNotebooks: Number.POSITIVE_INFINITY,
    monthlyAiActions: 5_000,
    monthlyAiPages: 20,
    monthlyVoiceSeconds: 120 * 60,
    monthlyBrowserSeconds: 60 * 60,
    maxSchedules: 5,
    maxStorageBytes: 5 * 1024 * 1024 * 1024,
  },
  yearly: {
    maxNotebooks: Number.POSITIVE_INFINITY,
    monthlyAiActions: 8_000,
    monthlyAiPages: 30,
    monthlyVoiceSeconds: 180 * 60,
    monthlyBrowserSeconds: 120 * 60,
    maxSchedules: 10,
    maxStorageBytes: 10 * 1024 * 1024 * 1024,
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

/**
 * A user who connected their own CloudHike backend is billed by their own
 * workspace, so platform-managed notebook / AI / schedule limits do not apply.
 * (Safety limits such as upload size still do.)
 */
export async function hasByoBackend(_userId: string): Promise<boolean> {
  void _userId;
  return false;
}

export type QuotaContext = {
  user: typeof users.$inferSelect;
  isPro: boolean;
  byo: boolean;
  limits: PlanLimits;
  used: number;
  limit: number;
};

function quotaError(params: {
  code: string;
  status?: number;
  messageBn: string;
  messageEn: string;
}) {
  return new AppError({
    code: params.code,
    status: params.status ?? 402,
    messageBn: params.messageBn,
    messageEn: params.messageEn,
  });
}

const KIND_FOR_ACTION: Partial<Record<QuotaAction, UsageKind>> = {
  ai_chat: "ai_chat",
  pdf_analyze: "ai_chat",
  browser: "browser_sec",
  ai_page: "ai_page",
  voice_note: "voice_sec",
};

const LIMIT_FOR_KIND: Record<UsageKind, keyof PlanLimits> = {
  ai_chat: "monthlyAiActions",
  ai_page: "monthlyAiPages",
  voice_sec: "monthlyVoiceSeconds",
  browser_sec: "monthlyBrowserSeconds",
};

const ACTION_KIND: Partial<Record<QuotaAction, UsageKind>> = {
  ai_chat: "ai_chat",
  pdf_analyze: "ai_chat",
  browser: "browser_sec",
  ai_page: "ai_page",
  voice_note: "voice_sec",
};

function limitNumber(limits: PlanLimits, key: keyof PlanLimits): number {
  const value = limits[key];
  return Number.isFinite(value) ? Number(value) : 1_000_000_000;
}

/** Read-only quota check. Prefer `assertAndConsume` for anything that costs money. */
export async function assertPlanAllows(
  userId: string,
  action: QuotaAction,
  opts: { prefetchedUser?: typeof users.$inferSelect } = {},
): Promise<QuotaContext> {
  const db = getDb();
  const user =
    opts.prefetchedUser ??
    (await db.select().from(users).where(eq(users.id, userId)).limit(1))[0];

  if (!user) {
    throw quotaError({
      code: "UNAUTHORIZED",
      status: 401,
      messageBn: "ইউজার পাওয়া যায়নি।",
      messageEn: "User not found.",
    });
  }

  const isPro = isPlanActive(user);
  const byo = await hasByoBackend(userId);
  const limits = limitsFor(user.plan, isPro);

  if (action === "create_notebook") {
    if (!byo && Number.isFinite(limits.maxNotebooks)) {
      const [row] = await db
        .select({ value: count() })
        .from(notebooks)
        .where(and(eq(notebooks.userId, userId), isNull(notebooks.archivedAt)));

      if (Number(row?.value ?? 0) >= limits.maxNotebooks) {
        throw quotaError({
          code: "NOTEBOOK_LIMIT",
          messageBn: `ফ্রি প্ল্যানে সর্বোচ্চ ${limits.maxNotebooks}টি নোটবুক রাখা যায়। আরও নোটবুকের জন্য Pro প্ল্যান নিন অথবা CloudHike Connect দিয়ে নিজের ব্যাকএন্ড যুক্ত করুন।`,
          messageEn: `Free plan is limited to ${limits.maxNotebooks} notebooks. Upgrade to Pro or connect your own backend.`,
        });
      }
    }
    return { user, isPro, byo, limits, used: 0, limit: 0 };
  }

  if (action === "schedule") {
    return { user, isPro, byo, limits, used: 0, limit: limits.maxSchedules };
  }

  const kind = ACTION_KIND[action];
  const limitKey = kind ? LIMIT_FOR_KIND[kind] : "monthlyAiActions";
  const limit = limitNumber(limits, limitKey);

  if (byo) {
    return { user, isPro, byo, limits, used: 0, limit };
  }

  const period = getUsagePeriod();
  const [row] = await db
    .select({ used: usageCounters.used })
    .from(usageCounters)
    .where(
      and(
        eq(usageCounters.userId, userId),
        eq(usageCounters.period, period),
        eq(usageCounters.kind, kind ?? "ai_chat"),
      ),
    )
    .limit(1);

  const used = row?.used ?? 0;
  if (used >= limit) {
    throw quotaExceeded(user, limits, action, isPro, used, limit);
  }

  return { user, isPro, byo, limits, used, limit };
}

function quotaExceeded(
  user: typeof users.$inferSelect,
  limits: PlanLimits,
  action: QuotaAction,
  isPro: boolean,
  used: number,
  limit: number,
): AppError {
  if (action === "ai_page") {
    return quotaError({
      code: "AI_PAGE_LIMIT",
      messageBn: isPro
        ? `এই মাসে ${limit}টি AI-জেনারেটেড পেজের সীমা শেষ হয়েছে।`
        : "ফ্রি প্ল্যানে AI দিয়ে নতুন পেজ তৈরি করা যায় না। Pro প্ল্যান নিন।",
      messageEn: isPro
        ? `Monthly AI page limit reached (${limit}).`
        : "AI page generation requires a Pro plan.",
    });
  }
  if (action === "voice_note") {
    return quotaError({
      code: "VOICE_QUOTA_EXCEEDED",
      messageBn: `এই মাসের ভয়েস নোটের সীমা শেষ হয়েছে (${Math.round(limit / 60)} মিনিট)।`,
      messageEn: `Monthly voice quota reached (${Math.round(limit / 60)} min).`,
    });
  }
  return quotaError({
    code: "QUOTA_EXCEEDED",
    messageBn: isPro
      ? "এই মাসের AI ব্যবহারের সীমা শেষ হয়েছে। পরের মাসে রিসেট হবে।"
      : "এই মাসের ৫টি ফ্রি AI ব্যবহার শেষ হয়েছে। আনলিমিটেড ব্যবহারের জন্য Pro প্ল্যান নিন অথবা নিজের CloudHike ব্যাকএন্ড যুক্ত করুন।",
    messageEn: isPro
      ? `Monthly AI fair-use limit reached (${used}/${limit}).`
      : "Free monthly AI limit reached. Upgrade to Pro or connect your own backend.",
  });
}

/**
 * Atomically checks and consumes quota in one SQL statement.
 * Two parallel requests can never both slip past the limit.
 *
 * Returns the new usage total; throws `QUOTA_EXCEEDED` when over the limit.
 */
export async function assertAndConsume(
  userId: string,
  action: QuotaAction,
  opts: { amount?: number; notebookId?: string; prefetchedUser?: typeof users.$inferSelect } = {},
): Promise<QuotaContext> {
  const amount = Math.max(0, Math.ceil(opts.amount ?? 1));
  const db = getDb();
  const user =
    opts.prefetchedUser ??
    (await db.select().from(users).where(eq(users.id, userId)).limit(1))[0];

  if (!user) {
    throw quotaError({
      code: "UNAUTHORIZED",
      status: 401,
      messageBn: "ইউজার পাওয়া যায়নি।",
      messageEn: "User not found.",
    });
  }

  const isPro = isPlanActive(user);
  const byo = await hasByoBackend(userId);
  const limits = limitsFor(user.plan, isPro);

  if (action === "create_notebook" || action === "schedule" || action === "upload") {
    const ctx = await assertPlanAllows(userId, action, { prefetchedUser: user });
    return { ...ctx, used: 0, limit: 0 };
  }

  const kind = KIND_FOR_ACTION[action] ?? "ai_chat";
  const limitKey = LIMIT_FOR_KIND[kind];
  const limit = limitNumber(limits, limitKey);
  const period = getUsagePeriod();

  if (byo) {
    // BYO users are billed by their own backend; still record usage for the UI.
    await db
      .insert(usageCounters)
      .values({ userId, period, kind, used: amount })
      .onConflictDoUpdate({
        target: [usageCounters.userId, usageCounters.period, usageCounters.kind],
        set: { used: sql`${usageCounters.used} + ${amount}`, updatedAt: new Date() },
      });
    return { user, isPro, byo, limits, used: amount, limit };
  }

  // Single atomic upsert: the WHERE clause is evaluated against the post-insert row.
  const rows = await db
    .insert(usageCounters)
    .values({ userId, period, kind, used: amount })
    .onConflictDoUpdate({
      target: [usageCounters.userId, usageCounters.period, usageCounters.kind],
      set: { used: sql`${usageCounters.used} + ${amount}`, updatedAt: new Date() },
      where: sql`${usageCounters.used} + ${amount} <= ${limit}`,
    })
    .returning({ used: usageCounters.used });

  if (rows.length === 0) {
    const [row] = await db
      .select({ used: usageCounters.used })
      .from(usageCounters)
      .where(
        and(
          eq(usageCounters.userId, userId),
          eq(usageCounters.period, period),
          eq(usageCounters.kind, kind),
        ),
      )
      .limit(1);
    throw quotaExceeded(user, limits, action, isPro, row?.used ?? limit, limit);
  }

  return { user, isPro, byo, limits, used: rows[0].used, limit };
}

/** Single indexed read of the plan-bearing user row. */
async function getUserRow(userId: string): Promise<typeof users.$inferSelect | null> {
  const [row] = await getDb().select().from(users).where(eq(users.id, userId)).limit(1);
  return row ?? null;
}

/** Records AI-generated notebook pages (called after a page-write agent run). */
export async function consumeAiPages(userId: string, pages: number): Promise<void> {
  if (pages <= 0) return;
  await assertAndConsume(userId, "ai_page", { amount: pages });
}

/**
 * Usage meters + plan limits for the current period.
 *
 * Both reads run in parallel: postgres.js pipelines concurrent queries over the
 * single request connection, so this costs one network round trip instead of
 * two. Pass `prefetchedUser` when the caller is already loading the user row
 * (every page shell does) to drop the duplicate read entirely.
 */
export async function getUsageSummary(
  userId: string,
  prefetchedUser?: Promise<typeof users.$inferSelect | null>,
) {
  const period = getUsagePeriod();

  const [rows, user] = await Promise.all([
    getDb()
      .select()
      .from(usageCounters)
      .where(and(eq(usageCounters.userId, userId), eq(usageCounters.period, period))),
    prefetchedUser ?? getUserRow(userId),
  ]);

  const byKind = Object.fromEntries(rows.map((r) => [r.kind, r.used])) as Partial<
    Record<UsageKind, number>
  >;

  const isPro = user ? isPlanActive(user) : false;
  const limits = limitsFor(user?.plan ?? "free", isPro);
  // Stub today; kept awaited in case a real BYO probe lands here.
  const byo = await hasByoBackend(userId);

  return {
    period,
    isPro,
    byo,
    plan: user?.plan ?? "free",
    limits,
    aiActionsUsed: byKind.ai_chat ?? 0,
    aiPagesUsed: byKind.ai_page ?? 0,
    voiceSecondsUsed: byKind.voice_sec ?? 0,
    browserSecondsUsed: byKind.browser_sec ?? 0,
    aiActionsLimit: limitNumber(limits, "monthlyAiActions"),
    aiPagesLimit: limitNumber(limits, "monthlyAiPages"),
    voiceSecondsLimit: limitNumber(limits, "monthlyVoiceSeconds"),
  };
}

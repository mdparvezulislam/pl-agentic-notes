import "server-only";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { usageCounters } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { getUsagePeriod, getUsageSummary } from "@/lib/quotas";

/**
 * Charges browser wall-clock seconds (`browser_sec` counter) atomically.
 *
 * `assertAndConsume("browser", { amount: 30 })` in quotas.ts currently maps the
 * `browser` action to the `ai_chat` counter (KIND_FOR_ACTION) even though
 * `assertPlanAllows("browser")` validates `browser_sec`. Until that mapping is
 * fixed in quotas.ts (owned by the foundation), browser features must charge
 * the correct counter themselves or a 30-second reservation would eat a free
 * user's five monthly AI actions.
 */
export async function consumeBrowserSeconds(
  userId: string,
  seconds = 30,
  prefetchedUser?: Parameters<typeof getUsageSummary>[1],
): Promise<void> {
  const amount = Math.max(1, Math.ceil(seconds));
  const summary = await getUsageSummary(userId, prefetchedUser);
  const limit = Number.isFinite(summary.limits.monthlyBrowserSeconds)
    ? summary.limits.monthlyBrowserSeconds
    : 1_000_000_000;
  const period = getUsagePeriod();
  const db = getDb();

  if (summary.byo) {
    await db
      .insert(usageCounters)
      .values({ userId, period, kind: "browser_sec", used: amount })
      .onConflictDoUpdate({
        target: [usageCounters.userId, usageCounters.period, usageCounters.kind],
        set: { used: sql`${usageCounters.used} + ${amount}`, updatedAt: new Date() },
      });
    return;
  }

  const rows = await db
    .insert(usageCounters)
    .values({ userId, period, kind: "browser_sec", used: amount })
    .onConflictDoUpdate({
      target: [usageCounters.userId, usageCounters.period, usageCounters.kind],
      set: { used: sql`${usageCounters.used} + ${amount}`, updatedAt: new Date() },
      where: sql`${usageCounters.used} + ${amount} <= ${limit}`,
    })
    .returning({ used: usageCounters.used });

  if (rows.length === 0) {
    throw new AppError({
      code: "BROWSER_QUOTA_EXCEEDED",
      status: 402,
      messageBn: `এই মাসের ক্লাউড ব্রাউজারের সীমা শেষ হয়েছে (${Math.round(limit / 60)} মিনিট)।`,
      messageEn: `Monthly browser quota reached (${Math.round(limit / 60)} minutes).`,
    });
  }
}

/** Read-only browser usage for UI banners (never trusts client input). */
export async function getBrowserUsage(userId: string): Promise<{ used: number; limit: number }> {
  const summary = await getUsageSummary(userId);
  return {
    used: summary.browserSecondsUsed,
    limit: summary.limits.monthlyBrowserSeconds,
  };
}

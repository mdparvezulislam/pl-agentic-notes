import { redirect } from "next/navigation";
import { and, desc, eq, isNull } from "drizzle-orm";
import { getAuthIdentity, getUserRecord } from "@/lib/auth";
import { getDb } from "@/db";
import { notebooks, scheduledTasks, taskRuns } from "@/db/schema";
import { PLAN_LIMITS, getUsageSummary } from "@/lib/quotas";
import { getEnv, getPlanPricing } from "@/lib/env";
import { buildPlanCards } from "@/lib/billing/plans";
import { DashboardClient } from "@/components/dashboard/dashboard-client";

export const dynamic = "force-dynamic";

/**
 * Notebook shelf: server-loads the user's notebooks, schedules, run history,
 * usage meters, pricing matrix and CloudHike connection state.
 */
export default async function DashboardPage() {
  // Identity comes from the signed session cookie — no database round trip.
  const identity = await getAuthIdentity();
  if (!identity) {
    redirect("/login?next=/dashboard");
  }
  const userId = identity.userId;

  const db = getDb();
  // The user row reads in parallel with the page data. postgres.js pipelines
  // concurrent queries over the one request connection, so all five cost a
  // single round trip to the database instead of four sequential ones.
  const userPromise = getUserRecord(userId);
  const [user, notebookRows, taskRows, runRows, usage] = await Promise.all([
    userPromise,
    db
      .select()
      .from(notebooks)
      .where(and(eq(notebooks.userId, userId), isNull(notebooks.archivedAt)))
      .orderBy(desc(notebooks.updatedAt)),
    db
      .select()
      .from(scheduledTasks)
      .where(eq(scheduledTasks.userId, userId))
      .orderBy(desc(scheduledTasks.createdAt)),
    db
      .select()
      .from(taskRuns)
      .where(eq(taskRuns.userId, userId))
      .orderBy(desc(taskRuns.startedAt))
      .limit(20),
    getUsageSummary(userId, userPromise),
  ]);

  if (!user) {
    redirect("/login?next=/dashboard");
  }

  const env = getEnv();
  const pricing = getPlanPricing(env);
  // The real quota matrix keeps dialog copy in lockstep with enforcement.
  const planCards = buildPlanCards(pricing, PLAN_LIMITS);

  const effectivePlan =
    usage.isPro && (usage.plan === "yearly" || usage.plan === "monthly")
      ? usage.plan
      : ("free" as const);

  const dp = user.settings?.documentProfile;
  const hasSavedProfile = Boolean(dp?.fullNameBn || dp?.fullNameEn);

  return (
    <DashboardClient
      user={{
        id: user.id,
        name: user.name,
        email: user.email,
        image: user.image,
        role: user.role,
        plan: effectivePlan,
        planExpiresAt: user.planExpiresAt ? user.planExpiresAt.toISOString() : null,
        hasSavedProfile,
        whatsNewSeenAt: user.settings.whatsNewSeenAt ?? null,
      }}
      initialNotebooks={notebookRows}
      initialTasks={taskRows}
      initialRuns={runRows}
      usage={{
        aiActionsUsed: usage.aiActionsUsed,
        aiActionsLimit: usage.aiActionsLimit,
        aiPagesUsed: usage.aiPagesUsed,
        aiPagesLimit: usage.aiPagesLimit,
        schedulesLimit: usage.byo ? null : usage.limits.maxSchedules,
        isPro: usage.isPro,
        byo: usage.byo,
        plan: effectivePlan,
      }}
      notebookQuota={{
        used: notebookRows.length,
        limit: usage.byo
          ? null
          : Number.isFinite(usage.limits.maxNotebooks)
            ? usage.limits.maxNotebooks
            : null,
      }}
      plans={planCards}
      bkashNumber={env.NEXT_PUBLIC_BKASH_NUMBER}
    />
  );
}

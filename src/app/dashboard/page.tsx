import { redirect } from "next/navigation";
import { and, desc, eq, isNull } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { getDb } from "@/db";
import { notebooks, scheduledTasks, taskRuns } from "@/db/schema";
import { PLAN_LIMITS, getUsageSummary } from "@/lib/quotas";
import { getEnv, getPlanPricing, isStripeConfigured } from "@/lib/env";
import { buildPlanCards } from "@/lib/billing/plans";
import { getConnectStatus } from "@/lib/connect/cloudhike-connect";
import { DashboardClient } from "@/components/dashboard/dashboard-client";

export const dynamic = "force-dynamic";

/**
 * Notebook shelf: server-loads the user's notebooks, schedules, run history,
 * usage meters, pricing matrix and CloudHike connection state.
 */
export default async function DashboardPage() {
  const ctx = await getSession();
  if (!ctx) {
    redirect("/login?next=/dashboard");
  }

  const db = getDb();
  const [notebookRows, taskRows, runRows, usage, connectStatus] = await Promise.all([
    db
      .select()
      .from(notebooks)
      .where(and(eq(notebooks.userId, ctx.user.id), isNull(notebooks.archivedAt)))
      .orderBy(desc(notebooks.updatedAt)),
    db
      .select()
      .from(scheduledTasks)
      .where(eq(scheduledTasks.userId, ctx.user.id))
      .orderBy(desc(scheduledTasks.createdAt)),
    db
      .select()
      .from(taskRuns)
      .where(eq(taskRuns.userId, ctx.user.id))
      .orderBy(desc(taskRuns.startedAt))
      .limit(20),
    getUsageSummary(ctx.user.id),
    getConnectStatus(ctx.user.id),
  ]);

  const env = getEnv();
  const pricing = getPlanPricing(env);
  // The real quota matrix keeps dialog copy in lockstep with enforcement.
  const planCards = buildPlanCards(pricing, PLAN_LIMITS);

  const effectivePlan =
    usage.isPro && (usage.plan === "yearly" || usage.plan === "monthly")
      ? usage.plan
      : ("free" as const);

  return (
    <DashboardClient
      user={{
        id: ctx.user.id,
        name: ctx.user.name,
        email: ctx.user.email,
        image: ctx.user.image,
        role: ctx.user.role,
        plan: effectivePlan,
        whatsNewSeenAt: ctx.user.settings.whatsNewSeenAt ?? null,
      }}
      initialNotebooks={notebookRows}
      initialTasks={taskRows}
      initialRuns={runRows}
      usage={{
        aiActionsUsed: usage.aiActionsUsed,
        aiActionsLimit: usage.aiActionsLimit,
        aiPagesUsed: usage.aiPagesUsed,
        aiPagesLimit: usage.aiPagesLimit,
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
      stripeConfigured={isStripeConfigured(env)}
      bkashNumber={env.NEXT_PUBLIC_BKASH_NUMBER}
      connect={{
        configured: connectStatus.configured,
        connected: connectStatus.connected,
        projectName: connectStatus.projectName,
      }}
    />
  );
}

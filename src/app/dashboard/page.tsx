import { redirect } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { getDb } from "@/db";
import { notebooks, scheduledTasks, taskRuns, usageCounters } from "@/db/schema";
import { PLAN_LIMITS, getUsagePeriod, isPlanActive } from "@/lib/quotas";
import { DashboardClient } from "@/components/dashboard/dashboard-client";

export default async function DashboardPage() {
  const ctx = await getSession();
  if (!ctx) {
    redirect("/login?next=/dashboard");
  }

  const db = getDb();
  const rows = await db
    .select()
    .from(notebooks)
    .where(eq(notebooks.userId, ctx.user.id))
    .orderBy(desc(notebooks.updatedAt));

  const period = getUsagePeriod();
  const [aiCounter] = await db
    .select()
    .from(usageCounters)
    .where(
      and(
        eq(usageCounters.userId, ctx.user.id),
        eq(usageCounters.period, period),
        eq(usageCounters.kind, "ai_chat"),
      ),
    )
    .limit(1);

  const tasks = await db
    .select()
    .from(scheduledTasks)
    .where(eq(scheduledTasks.userId, ctx.user.id))
    .orderBy(desc(scheduledTasks.createdAt));

  const runs = await db
    .select()
    .from(taskRuns)
    .where(eq(taskRuns.userId, ctx.user.id))
    .orderBy(desc(taskRuns.startedAt))
    .limit(20);

  return (
    <DashboardClient
      user={{
        id: ctx.user.id,
        name: ctx.user.name,
        email: ctx.user.email,
        image: ctx.user.image,
        role: ctx.user.role,
        plan: ctx.user.plan,
        aiUsed: aiCounter?.used ?? 0,
        aiLimit: isPlanActive(ctx.user)
          ? ctx.user.plan === "yearly"
            ? PLAN_LIMITS.yearly.monthlyAiActions
            : PLAN_LIMITS.monthly.monthlyAiActions
          : PLAN_LIMITS.free.monthlyAiActions,
      }}
      initialNotebooks={rows}
      initialTasks={tasks}
      initialRuns={runs}
    />
  );
}

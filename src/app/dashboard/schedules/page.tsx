import { redirect } from "next/navigation";
import { and, desc, eq, isNull } from "drizzle-orm";
import { getAuthIdentity, getUserRecord } from "@/lib/auth";
import { getDb } from "@/db";
import { notebooks, scheduledTasks, taskRuns } from "@/db/schema";
import { PLAN_LIMITS, getUsageSummary } from "@/lib/quotas";
import { getEnv, getPlanPricing } from "@/lib/env";
import { buildPlanCards, type PlanId } from "@/lib/billing/plans";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { PageShell } from "@/components/common/page-shell";
import { SchedulesClient } from "@/components/dashboard/schedules-client";

export const dynamic = "force-dynamic";

/** Scheduled agent page: list, edit, run history. */
export default async function SchedulesPage() {
  const identity = await getAuthIdentity();
  if (!identity) {
    redirect("/login?next=/dashboard/schedules");
  }

  const userId = identity.userId;
  const db = getDb();
  // One database round trip for the user row plus all three lists.
  const userPromise = getUserRecord(userId);
  const [user, taskRows, runRows, notebookRows, usage] = await Promise.all([
    userPromise,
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
      .limit(60),
    db
      .select({ id: notebooks.id, title: notebooks.title })
      .from(notebooks)
      .where(and(eq(notebooks.userId, userId), isNull(notebooks.archivedAt)))
      .orderBy(desc(notebooks.updatedAt)),
    getUsageSummary(userId, userPromise),
  ]);

  if (!user) {
    redirect("/login?next=/dashboard/schedules");
  }

  const env = getEnv();
  const plans = buildPlanCards(getPlanPricing(env), PLAN_LIMITS);
  const plan: PlanId =
    usage.isPro && (usage.plan === "yearly" || usage.plan === "monthly") ? usage.plan : "free";
  const maxSchedules = usage.byo ? null : usage.limits.maxSchedules;

  return (
    <PageShell
      title="Scheduled tasks"
      subtitleBn="এজেন্ট নির্ধারিত সময়ে রিসার্চ করে নিজেই নোট লিখবে"
      backHref="/dashboard"
      backLabel="Back to dashboard"
      actions={<ThemeToggle />}
    >
        <div className="mb-5 rounded-[var(--radius-lg)] border border-line bg-surface p-4 shadow-paper">
          <p className="text-sm font-medium text-ink">
            Runs on {user.settings.locale === "en" ? "the platform" : "CloudHike / the platform"} —
            fair-use quotas apply per plan.
          </p>
          <p lang="bn" className="mt-0.5 text-xs leading-relaxed text-ink-soft">
            প্রতিটি রান একটি AI অ্যাকশন হিসেবে গণ্য হয়। BYO ব্যাকএন্ড কানেক্ট থাকলে প্ল্যাটফর্মের কোটা
            প্রযোজ্য হয় না।
          </p>
        </div>

        <SchedulesClient
          initialTasks={taskRows}
          initialRuns={runRows}
          notebooks={notebookRows}
          canSchedule={usage.byo || (maxSchedules ?? 0) > 0}
          maxSchedules={maxSchedules}
          plan={plan}
          plans={plans}
          bkashNumber={env.NEXT_PUBLIC_BKASH_NUMBER}
        />
    </PageShell>
  );
}

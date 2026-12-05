import Link from "next/link";
import { redirect } from "next/navigation";
import { and, desc, eq, isNull } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { getDb } from "@/db";
import { notebooks, scheduledTasks, taskRuns } from "@/db/schema";
import { PLAN_LIMITS, getUsageSummary } from "@/lib/quotas";
import { getEnv, getPlanPricing } from "@/lib/env";
import { buildPlanCards, type PlanId } from "@/lib/billing/plans";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { MobileAppNav } from "@/components/common/mobile-app-nav";
import { SchedulesClient } from "@/components/dashboard/schedules-client";

export const dynamic = "force-dynamic";

/** Scheduled agent page: list, edit, run history. */
export default async function SchedulesPage() {
  const ctx = await getSession();
  if (!ctx) {
    redirect("/login?next=/dashboard/schedules");
  }

  const db = getDb();
  const [taskRows, runRows, notebookRows, usage] = await Promise.all([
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
      .limit(60),
    db
      .select({ id: notebooks.id, title: notebooks.title })
      .from(notebooks)
      .where(and(eq(notebooks.userId, ctx.user.id), isNull(notebooks.archivedAt)))
      .orderBy(desc(notebooks.updatedAt)),
    getUsageSummary(ctx.user.id),
  ]);

  const env = getEnv();
  const plans = buildPlanCards(getPlanPricing(env), PLAN_LIMITS);
  const plan: PlanId =
    usage.isPro && (usage.plan === "yearly" || usage.plan === "monthly") ? usage.plan : "free";
  const maxSchedules = usage.byo ? null : usage.limits.maxSchedules;

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-line px-3 text-xs font-medium text-ink-soft transition-colors hover:bg-paper-deep"
            >
              ← Dashboard
            </Link>
            <div>
              <h1 className="text-base font-semibold tracking-tight">Scheduled tasks</h1>
              <p lang="bn" className="text-[11px] text-muted">
                এজেন্ট নির্ধারিত সময়ে রিসার্চ করে নিজেই নোট লিখবে
              </p>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 pb-24 sm:px-6 sm:py-8 md:pb-10">
        <div className="mb-5 rounded-[var(--radius-lg)] border border-line bg-surface p-4 shadow-paper">
          <p className="text-sm font-medium text-ink">
            Runs on {ctx.user.settings.locale === "en" ? "the platform" : "CloudHike / the platform"} —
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
      </main>
      <MobileAppNav />
    </div>
  );
}

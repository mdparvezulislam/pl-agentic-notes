import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { getDb } from "@/db";
import { bkashPayments } from "@/db/schema";
import { PLAN_LIMITS, getUsageSummary } from "@/lib/quotas";
import { getEnv, getPlanPricing } from "@/lib/env";
import { buildPlanCards, type PlanId } from "@/lib/billing/plans";
import { getSubscriptionForUser } from "@/lib/billing/entitlements";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { MobileAppNav } from "@/components/common/mobile-app-nav";
import { BillingClient } from "@/components/billing/billing-client";

export const dynamic = "force-dynamic";

interface BillingPageProps {
  searchParams: Promise<{ success?: string; canceled?: string }>;
}

/** Pricing & Upgrade page (server shell) for signed-in users. */
export default async function BillingPage({ searchParams }: BillingPageProps) {
  const ctx = await getSession();
  if (!ctx) {
    redirect("/login?next=/dashboard/billing");
  }

  const params = await searchParams;
  const [usage, subscription, payments] = await Promise.all([
    getUsageSummary(ctx.user.id),
    getSubscriptionForUser(ctx.user.id),
    getDb()
      .select()
      .from(bkashPayments)
      .where(eq(bkashPayments.userId, ctx.user.id))
      .orderBy(desc(bkashPayments.createdAt)),
  ]);

  const env = getEnv();
  const pricing = getPlanPricing(env);
  const plans = buildPlanCards(pricing, PLAN_LIMITS);
  const currentPlan: PlanId =
    usage.isPro && (usage.plan === "yearly" || usage.plan === "monthly")
      ? usage.plan
      : "free";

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
            <h1 className="text-base font-semibold tracking-tight">Pricing &amp; Billing</h1>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 pb-24 sm:px-6 md:pb-10">
        <div className="mb-6">
          <p className="text-xs font-medium uppercase tracking-wide text-ai">Plans &amp; upgrade</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Choose the plan for your notebook
          </h2>
          <p lang="bn" className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-soft">
            ফ্রি প্ল্যানে শুরু করুন, পরে যেকোনো সময় আপগ্রেড করুন। AI ব্যবহারের সীমা ফেয়ার-ইউজ —
            “আনলিমিটেড AI” নয়।
          </p>
        </div>

        <BillingClient
          plans={plans}
          currentPlan={currentPlan}
          planExpiresAt={ctx.user.planExpiresAt}
          bkashNumber={env.NEXT_PUBLIC_BKASH_NUMBER}
          usage={{
            aiActionsUsed: usage.aiActionsUsed,
            aiActionsLimit: usage.aiActionsLimit,
            aiPagesUsed: usage.aiPagesUsed,
            aiPagesLimit: usage.aiPagesLimit,
            isPro: usage.isPro,
            byo: usage.byo,
          }}
          subscription={
            subscription
              ? {
                  provider: subscription.provider,
                  status: subscription.status,
                  plan: subscription.plan,
                  currentPeriodEnd: subscription.currentPeriodEnd,
                  cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
                  hasCustomer: Boolean(subscription.customerId),
                }
              : null
          }
          payments={payments}
          flash={
            params.success === "1" ? "success" : params.canceled === "1" ? "canceled" : null
          }
        />
      </main>
      <MobileAppNav />
    </div>
  );
}

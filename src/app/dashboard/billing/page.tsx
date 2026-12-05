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
import { PageShell } from "@/components/common/page-shell";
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
    <PageShell
      title="Pricing & Billing"
      subtitleBn="ফ্রি প্ল্যানে শুরু করুন, পরে যেকোনো সময় আপগ্রেড করুন।"
      backHref="/dashboard"
      backLabel="Back to dashboard"
      actions={<ThemeToggle />}
      intro={
        <div className="mb-6">
          <p className="text-app-xs font-medium uppercase tracking-[0.14em] text-ai">Plans &amp; upgrade</p>
          <h2 className="mt-1 text-app-2xl font-semibold tracking-tight sm:text-app-3xl">
            Choose the plan for your notebook
          </h2>
          <p lang="bn" className="mt-1 max-w-2xl text-app-base leading-[1.7] text-ink-soft">
            AI ব্যবহারের সীমা ফেয়ার-ইউজ — “আনলিমিটেড AI” নয়।
          </p>
        </div>
      }
    >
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
    </PageShell>
  );
}

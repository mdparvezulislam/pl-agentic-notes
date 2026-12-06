import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { getAuthIdentity, getUserRecord } from "@/lib/auth";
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
  const identity = await getAuthIdentity();
  if (!identity) {
    redirect("/login?next=/dashboard/billing");
  }

  const params = await searchParams;
  const userId = identity.userId;
  const userPromise = getUserRecord(userId);
  const [user, usage, subscription, payments] = await Promise.all([
    userPromise,
    getUsageSummary(userId, userPromise),
    getSubscriptionForUser(userId),
    getDb()
      .select()
      .from(bkashPayments)
      .where(eq(bkashPayments.userId, userId))
      .orderBy(desc(bkashPayments.createdAt)),
  ]);

  if (!user) {
    redirect("/login?next=/dashboard/billing");
  }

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
          <h2 className="text-app-xl font-semibold tracking-tight sm:text-app-2xl">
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
          planExpiresAt={user.planExpiresAt}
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

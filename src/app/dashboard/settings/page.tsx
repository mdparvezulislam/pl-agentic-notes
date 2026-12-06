import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { PLAN_LIMITS, getUsageSummary } from "@/lib/quotas";
import { getEnv, getPlanPricing } from "@/lib/env";
import { buildPlanCards } from "@/lib/billing/plans";
import { getSubscriptionForUser } from "@/lib/billing/entitlements";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { PageShell } from "@/components/common/page-shell";
import { SettingsClient } from "@/components/dashboard/settings-client";

export const dynamic = "force-dynamic";

/** Settings shell: server guard + data loading, client handles the forms. */
export default async function SettingsPage() {
  const ctx = await getSession();
  if (!ctx) {
    redirect("/login?next=/dashboard/settings");
  }

  const [usage, subscription] = await Promise.all([
    getUsageSummary(ctx.user.id),
    getSubscriptionForUser(ctx.user.id),
  ]);

  const env = getEnv();
  const pricing = getPlanPricing(env);
  const plans = buildPlanCards(pricing, PLAN_LIMITS);

  return (
    <PageShell
      title="Settings"
      subtitleBn="প্রোফাইল, চেহারা, নোটিফিকেশন ও কানেকশন"
      backHref="/dashboard"
      backLabel="Back to dashboard"
      actions={<ThemeToggle />}
    >
      <SettingsClient
          user={{
            id: ctx.user.id,
            name: ctx.user.name,
            email: ctx.user.email,
            image: ctx.user.image,
            role: ctx.user.role,
            plan: ctx.user.plan,
            createdAt: ctx.user.createdAt,
            settings: {
              theme: ctx.user.settings.theme,
              locale: ctx.user.settings.locale,
              banglaDigits: ctx.user.settings.banglaDigits,
              reduceMotion: ctx.user.settings.reduceMotion,
              notifications: ctx.user.settings.notifications,
              documentProfile: ctx.user.settings.documentProfile,
            },
          }}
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
          plans={plans}
          bkashNumber={env.NEXT_PUBLIC_BKASH_NUMBER}
          googleEnabled={Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)}
        />
    </PageShell>
  );
}

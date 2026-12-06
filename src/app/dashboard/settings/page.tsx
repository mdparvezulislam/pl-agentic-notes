import { redirect } from "next/navigation";
import { getAuthIdentity, getUserRecord } from "@/lib/auth";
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
  const identity = await getAuthIdentity();
  if (!identity) {
    redirect("/login?next=/dashboard/settings");
  }

  const userId = identity.userId;
  const userPromise = getUserRecord(userId);
  const [user, usage, subscription] = await Promise.all([
    userPromise,
    getUsageSummary(userId, userPromise),
    getSubscriptionForUser(userId),
  ]);

  if (!user) {
    redirect("/login?next=/dashboard/settings");
  }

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
            id: user.id,
            name: user.name,
            email: user.email,
            image: user.image,
            role: user.role,
            plan: user.plan,
            createdAt: user.createdAt,
            settings: {
              theme: user.settings.theme,
              locale: user.settings.locale,
              banglaDigits: user.settings.banglaDigits,
              reduceMotion: user.settings.reduceMotion,
              notifications: user.settings.notifications,
              documentProfile: user.settings.documentProfile,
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

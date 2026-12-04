import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { PLAN_LIMITS, getUsageSummary } from "@/lib/quotas";
import { getEnv, getPlanPricing, isStripeConfigured } from "@/lib/env";
import { buildPlanCards } from "@/lib/billing/plans";
import { getSubscriptionForUser } from "@/lib/billing/entitlements";
import { getConnectStatus } from "@/lib/connect/cloudhike-connect";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { SettingsClient } from "@/components/dashboard/settings-client";

export const dynamic = "force-dynamic";

/** Settings shell: server guard + data loading, client handles the forms. */
export default async function SettingsPage() {
  const ctx = await getSession();
  if (!ctx) {
    redirect("/login?next=/dashboard/settings");
  }

  const [usage, subscription, connectStatus] = await Promise.all([
    getUsageSummary(ctx.user.id),
    getSubscriptionForUser(ctx.user.id),
    getConnectStatus(ctx.user.id),
  ]);

  const env = getEnv();
  const pricing = getPlanPricing(env);
  const plans = buildPlanCards(pricing, PLAN_LIMITS);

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
              <h1 className="text-base font-semibold tracking-tight">Settings</h1>
              <p lang="bn" className="text-[11px] text-muted">
                প্রোফাইল, চেহারা, নোটিফিকেশন ও কানেকশন
              </p>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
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
          connect={{
            configured: connectStatus.configured,
            connected: connectStatus.connected,
            projectName: connectStatus.projectName,
            accountEmail: connectStatus.accountEmail,
            connectedAt: connectStatus.connectedAt,
            services: connectStatus.services,
            overall: connectStatus.overall,
            byoUnlocked: connectStatus.byoUnlocked,
          }}
          plans={plans}
          stripeConfigured={isStripeConfigured(env)}
          bkashNumber={env.NEXT_PUBLIC_BKASH_NUMBER}
          googleEnabled={Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)}
        />
      </main>
    </div>
  );
}

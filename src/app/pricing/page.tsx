import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  CloudServerIcon,
  SparklesIcon,
} from "@hugeicons/core-free-icons";
import { getSession } from "@/lib/auth";
import { isProActive } from "@/lib/billing/plans";
import { PLAN_LIMITS } from "@/lib/quotas";
import { getEnv, getPlanPricing } from "@/lib/env";
import { PRICING_FAQ, buildPlanCards } from "@/lib/billing/plans";
import { PlanCards, PlanLimitsHint } from "@/components/billing/pricing-plans";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { SiteFooter } from "@/components/common/site-footer";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Pricing — PL Agentic Notebook",
  description:
    "Free, Monthly and Yearly plans for the Bangla-English AI notebook. Clear fair-use AI limits, no hidden 'unlimited AI' claims.",
};

/** Public pricing page. Signed-in visitors get a Manage Billing link too. */
export default async function PricingPage() {
  const ctx = await getSession();
  const env = getEnv();
  const pricing = getPlanPricing(env);
  const plans = buildPlanCards(pricing, PLAN_LIMITS);

  const primaryHref = ctx ? "/dashboard/billing" : "/register";
  const primaryLabel = ctx ? "Manage billing" : "Start free";
  const currentPlan: "free" | "monthly" | "yearly" =
    ctx && isProActive({ plan: ctx.user.plan, planExpiresAt: ctx.user.planExpiresAt })
      ? ctx.user.plan === "yearly"
        ? "yearly"
        : "monthly"
      : "free";

  // Server components must pass rendered elements (not callbacks) to the
  // client plan grid.
  const planActions = Object.fromEntries(
    plans.map((plan) => [
      plan.id,
      plan.id === "free" ? (
        <Link
          key={`${plan.id}-action`}
          href={primaryHref}
          className="flex h-11 items-center justify-center rounded-[var(--radius-md)] border border-line bg-paper text-sm font-medium text-ink transition-colors hover:bg-paper-deep sm:h-10 sm:text-xs"
        >
          {primaryLabel}
        </Link>
      ) : (
        <Link
          key={`${plan.id}-action`}
          href={ctx ? "/dashboard/billing" : `/register?plan=${plan.id}`}
          className={`flex h-11 items-center justify-center gap-1.5 rounded-[var(--radius-md)] text-sm font-medium text-white transition-opacity hover:opacity-95 sm:h-10 ${
            plan.highlighted ? "bg-ai" : "bg-accent"
          }`}
        >
          {ctx ? `Upgrade to ${plan.name}` : `Choose ${plan.name}`}
          <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
        </Link>
      ),
    ]),
  );

  return (
    <div className="flex min-h-app flex-col bg-paper text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/85 pt-safe backdrop-blur-md supports-[backdrop-filter]:bg-surface/75">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
          <Link href="/" className="flex min-h-[44px] min-w-0 items-center gap-2 sm:min-h-0">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-accent text-sm font-semibold text-white">
              PL
            </span>
            <span className="truncate text-sm font-semibold tracking-tight sm:hidden">PL Notebook</span>
            <span className="hidden truncate text-base font-semibold tracking-tight sm:inline">PL Agentic Notebook</span>
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/pricing"
              aria-current="page"
              className="hidden text-sm font-medium text-ink sm:inline"
            >
              Pricing
            </Link>
            {ctx ? (
              <Link
                href="/dashboard"
                className="inline-flex h-11 items-center rounded-[var(--radius-md)] bg-accent px-3.5 text-app-base font-medium text-white transition-opacity hover:opacity-95 sm:h-9"
              >
                Dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="hidden h-9 items-center rounded-[var(--radius-md)] border border-line bg-surface px-3.5 text-app-base font-medium text-ink-soft hover:bg-paper-deep sm:inline-flex"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="inline-flex h-11 items-center rounded-[var(--radius-md)] bg-accent px-3.5 text-app-base font-semibold text-white transition-opacity hover:opacity-95 sm:h-9"
                >
                  Start free
                </Link>
              </>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-2 rounded-full border border-line bg-ai-tint px-3 py-1 text-xs font-medium text-ai">
            <HugeiconsIcon icon={SparklesIcon} size={14} />
            Simple, honest pricing
          </p>
          <h1 className="mt-4 text-app-3xl font-semibold tracking-tight text-ink sm:text-app-5xl">
            Pick the plan that fits your notebook.
          </h1>
          <p lang="bn" className="mt-3 text-app-lg leading-[1.75] text-ink-soft">
            ফ্রি প্ল্যানে ২টি নোটবুক ও মাসে ৫টি AI ব্যবহার। Pro প্ল্যানে আনলিমিটেড নোটবুক, বেশি AI
            অ্যাকশন, AI-জেনারেটেড পেজ এবং অটোমেটেড রিসার্চ শিডিউল।
          </p>
          <p className="mt-2 text-app-base text-muted">
            Pay by card via Stripe, or bKash from Bangladesh. AI limits are fair-use, never
            advertised as unlimited.
          </p>
        </div>

        <div className="mt-8">
          <PlanCards plans={plans} currentPlan={currentPlan} actions={planActions} />
          <div className="mt-3">
            <PlanLimitsHint plans={plans} />
          </div>
        </div>

        <section className="mt-10 flex flex-col justify-between gap-4 rounded-[var(--radius-lg)] border border-ai/30 bg-ai-tint/40 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-ai">
              <HugeiconsIcon icon={CloudServerIcon} size={20} />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-ink">Already have a CloudHike workspace?</h2>
              <p lang="bn" className="mt-0.5 text-xs leading-relaxed text-ink-soft">
                নিজের CloudHike ব্যাকএন্ড যুক্ত করুন — আপনার ডেটাবেস, স্টোরেজ, AI ও জবস ব্যবহার হবে,
                প্ল্যাটফর্মের প্ল্যান লিমিট আর প্রযোজ্য হবে না।
              </p>
            </div>
          </div>
          <Link
            href={ctx ? "/dashboard/settings" : "/login?next=/dashboard/settings"}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[var(--radius-md)] bg-ai px-4 text-sm font-medium text-white"
          >
            Connect CloudHike
            <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
          </Link>
        </section>

        <section className="mt-10" aria-label="Pricing frequently asked questions">
          <h2 className="text-xl font-semibold tracking-tight text-ink">Questions</h2>
          <div className="mt-3 divide-y divide-line rounded-[var(--radius-lg)] border border-line bg-surface">
            {PRICING_FAQ.map((item) => (
              <details key={item.q} className="px-4 py-3">
                <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-medium text-ink sm:min-h-0">{item.q}</summary>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{item.a}</p>
                <p lang="bn" className="mt-1 text-xs leading-relaxed text-muted">
                  {item.aBn}
                </p>
              </details>
            ))}
          </div>
        </section>

        <p className="mt-10 text-center text-xs text-muted">
          {ctx ? (
            <>
              Signed in —{" "}
              <Link href="/dashboard/billing" className="inline-flex min-h-[44px] items-center font-medium text-accent hover:underline sm:min-h-0 sm:py-1.5">
                go to your billing page
              </Link>
              .
            </>
          ) : (
            <>
              New here?{" "}
              <Link href="/register" className="inline-flex min-h-[44px] items-center font-medium text-accent hover:underline sm:min-h-0 sm:py-1.5">
                Create a free account
              </Link>
              .
            </>
          )}
        </p>
      </main>

      <SiteFooter />
    </div>
  );
}

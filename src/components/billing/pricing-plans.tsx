"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Tick02Icon } from "@hugeicons/core-free-icons";
import {
  formatBdt,
  formatUsd,
  toBanglaDigits,
  type PlanCard,
  type PlanId,
} from "@/lib/billing/plans";

interface PlanCardsProps {
  plans: PlanCard[];
  currentPlan: PlanId;
  /**
   * Functions cannot cross the server→client boundary, so server components
   * pass pre-rendered `actions` elements. Client components may use
   * `renderAction` instead.
   */
  actions?: Partial<Record<PlanId, React.ReactNode>>;
  renderAction?: (plan: PlanCard) => React.ReactNode;
  compact?: boolean;
}

function intervalLabel(plan: PlanCard): string {
  if (plan.interval === "forever") return "forever";
  return `/${plan.interval}`;
}

/** Shared Free / Monthly / Yearly pricing grid (public page, billing page, dialog). */
export function PlanCards({
  plans,
  currentPlan,
  actions,
  renderAction,
  compact = false,
}: PlanCardsProps) {
  return (
    <div className={`grid grid-cols-1 gap-3 sm:gap-4 ${compact ? "sm:grid-cols-3" : "md:grid-cols-3"}`}>
      {plans.map((plan) => {
        const isCurrent = plan.id === currentPlan;
        return (
          <article
            key={plan.id}
            className={`relative flex flex-col rounded-[var(--radius-lg)] border bg-surface p-4 shadow-paper transition-shadow duration-200 hover:shadow-lift sm:p-5 ${
              plan.highlighted
                ? "border-2 border-ai"
                : isCurrent
                  ? "border-2 border-accent"
                  : "border-line"
            }`}
            aria-label={`${plan.name} plan`}
          >
            {plan.badge ? (
              <span className="absolute -top-3 right-4 rounded-full bg-ai px-2.5 py-0.5 text-app-2xs font-semibold text-white">
                {plan.badge}
                {plan.savingsPct > 0 ? ` · Save ${plan.savingsPct}%` : ""}
              </span>
            ) : null}
            {isCurrent ? (
              <span className="absolute -top-3 left-4 rounded-full border border-line bg-surface px-2.5 py-0.5 text-app-2xs font-semibold text-accent-ink">
                Current plan
              </span>
            ) : null}

            <h3 className="text-app-lg font-semibold text-ink">{plan.name}</h3>
            <p className="mt-0.5 text-app-xs text-muted">{plan.tagline}</p>

            <div className="mt-3 flex items-baseline gap-1">
              <span className="text-app-3xl font-bold tracking-tight text-ink">
                {formatUsd(plan.priceUsd)}
              </span>
              <span className="text-app-base text-muted">{intervalLabel(plan)}</span>
            </div>
            {plan.priceBdt > 0 ? (
              <p className="mt-0.5 text-app-2xs text-muted">
                bKash: {formatBdt(plan.priceBdt)} {plan.interval === "year" ? "/ year" : "/ month"}
              </p>
            ) : null}

            <ul className="mt-4 flex-1 space-y-2 text-app-base text-ink-soft">
              {plan.features.map((feature, index) => (
                <li key={feature} className="flex items-start gap-2">
                  <HugeiconsIcon
                    icon={Tick02Icon}
                    size={16}
                    className="mt-1 shrink-0 text-success"
                  />
                  <span>{feature}</span>
                  {plan.featuresBn[index] ? (
                    <span className="sr-only" lang="bn">
                      {plan.featuresBn[index]}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>

            <div className="mt-5">{actions?.[plan.id] ?? renderAction?.(plan)}</div>
          </article>
        );
      })}
    </div>
  );
}

/** Bangla helper text block listing the three plan limits compactly. */
export function PlanLimitsHint({ plans }: { plans: PlanCard[] }) {
  const monthly = plans.find((plan) => plan.id === "monthly");
  const yearly = plans.find((plan) => plan.id === "yearly");
  if (!monthly || !yearly) return null;
  return (
    <p lang="bn" className="text-app-xs leading-[1.7] text-muted">
      ফ্রি: ২টি নোটবুক, মাসে ৫টি AI ব্যবহার · মাসিক: আনলিমিটেড নোটবুক, মাসে{" "}
      {toBanglaDigits(5000)} AI ও ২০টি AI পেজ · বাৎসরিক: মাসে {toBanglaDigits(8000)} AI ও ৩০টি AI
      পেজ। AI ব্যবহারের সীমা ফেয়ার-ইউজ।
    </p>
  );
}

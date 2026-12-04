"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  BankIcon,
  CloudServerIcon,
  SparklesIcon,
  ZapIcon,
} from "@hugeicons/core-free-icons";
import { ModalShell, ModalHeader } from "@/components/dashboard/modal-shell";
import { PlanCards } from "@/components/billing/pricing-plans";
import { StripeCheckoutButton } from "@/components/billing/stripe-buttons";
import { BkashPaymentModal } from "@/components/billing/bkash-payment-modal";
import type { PlanCard, PlanId } from "@/lib/billing/plans";

const REASON_COPY: Record<string, { title: string; titleBn: string; body: string }> = {
  NOTEBOOK_LIMIT: {
    title: "You have used all your free notebooks",
    titleBn: "ফ্রি প্ল্যানের সব নোটবুক ব্যবহার হয়ে গেছে",
    body: "Free plan includes 2 notebooks. Upgrade for unlimited notebooks, or connect your own CloudHike backend to remove platform limits.",
  },
  QUOTA_EXCEEDED: {
    title: "Monthly AI limit reached",
    titleBn: "এই মাসের AI ব্যবহারের সীমা শেষ হয়েছে",
    body: "Free plan includes 5 AI actions per month. Upgrade for 5,000+ AI actions and scheduled research, or connect your own backend.",
  },
  AI_PAGE_LIMIT: {
    title: "AI page limit reached",
    titleBn: "AI-জেনারেটেড পেজের সীমা শেষ হয়েছে",
    body: "AI page generation is a Pro feature with a monthly fair-use limit. Upgrade to keep writing notes with the agent.",
  },
  SCHEDULE_LIMIT: {
    title: "Schedule limit reached",
    titleBn: "শিডিউল টাস্কের সীমা শেষ হয়েছে",
    body: "Pro plans include 5 (monthly) or 10 (yearly) active scheduled tasks, or run them on your own CloudHike backend.",
  },
  VOICE_QUOTA_EXCEEDED: {
    title: "Voice quota reached",
    titleBn: "ভয়েস কোটা শেষ হয়েছে",
    body: "Upgrade for more Bangla voice-to-text minutes every month.",
  },
};

const DEFAULT_REASON = {
  title: "Upgrade your notebook",
  titleBn: "আপনার নোটবুক আপগ্রেড করুন",
  body: "Unlock unlimited notebooks, more AI actions, AI-generated pages and scheduled research.",
};

interface UpgradeDialogProps {
  open: boolean;
  onClose: () => void;
  /** Error code from the API (NOTEBOOK_LIMIT, QUOTA_EXCEEDED, ...). */
  reason: string | null;
  plans: PlanCard[];
  currentPlan: PlanId;
  stripeConfigured: boolean;
  bkashNumber: string;
  onConnect: () => void;
}

/** Reusable upgrade modal: plan comparison + Stripe checkout (bKash fallback). */
export function UpgradeDialog({
  open,
  onClose,
  reason,
  plans,
  currentPlan,
  stripeConfigured,
  bkashNumber,
  onConnect,
}: UpgradeDialogProps) {
  const [bkashPlan, setBkashPlan] = useState<"monthly" | "yearly" | null>(null);
  const copy = (reason && REASON_COPY[reason]) || DEFAULT_REASON;

  if (!open) return null;

  function actionFor(plan: PlanCard) {
    if (plan.id === "free") {
      return (
        <span className="flex h-10 items-center justify-center rounded-[var(--radius-md)] border border-line bg-paper text-xs font-medium text-muted">
          {currentPlan === "free" ? "Your current plan" : "Included by default"}
        </span>
      );
    }

    const planId: "monthly" | "yearly" = plan.id;
    const bdt = plan.priceBdt;

    if (plan.id === currentPlan) {
      return (
        <a
          href="/dashboard/billing"
          className="flex h-10 items-center justify-center rounded-[var(--radius-md)] border border-line bg-paper text-xs font-medium text-ink transition-colors hover:bg-paper-deep"
        >
          Manage your current plan
        </a>
      );
    }

    return (
      <div className="space-y-2">
        <StripeCheckoutButton
          plan={plan.id}
          label={`Upgrade · $${plan.priceUsd % 1 === 0 ? plan.priceUsd.toFixed(0) : plan.priceUsd.toFixed(2)}`}
          disabled={!stripeConfigured}
          disabledReason="Stripe not configured — use bKash or connect your own backend."
          className="w-full bg-accent text-white"
        />
        {!stripeConfigured ? (
          <p className="text-[11px] leading-snug text-warning">Stripe not configured</p>
        ) : null}
        <button
          type="button"
          onClick={() => setBkashPlan(planId)}
          className="flex h-9 w-full items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-line px-3 text-xs font-medium text-ink-soft transition-colors hover:bg-paper-deep"
        >
          <HugeiconsIcon icon={BankIcon} size={15} />
          <span>Pay with bKash · ৳{bdt}</span>
        </button>
      </div>
    );
  }

  return (
    <>
      <ModalShell
        open={open && bkashPlan === null}
        onClose={onClose}
        labelledBy="upgrade-dialog-title"
        widthClass="max-w-3xl"
      >
        <ModalHeader
          id="upgrade-dialog-title"
          title={copy.title}
          titleBn={copy.titleBn}
          description={copy.body}
        />

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div className="mb-4 flex items-start gap-2 rounded-[var(--radius-md)] border border-ai/30 bg-ai-tint/40 p-3 text-xs text-ink-soft">
            <HugeiconsIcon icon={ZapIcon} size={16} className="mt-0.5 shrink-0 text-ai" />
            <p>
              Pro plans are fair-use: 5,000 AI actions/month (monthly) or 8,000 (yearly) and
              20/30 AI-generated pages. Nothing is “unlimited AI”.
            </p>
          </div>

          <PlanCards
            plans={plans}
            currentPlan={currentPlan}
            compact
            renderAction={(plan) => actionFor(plan)}
          />

          <div className="mt-5 rounded-[var(--radius-md)] border border-line bg-paper p-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onConnect();
              }}
              className="flex w-full items-center justify-between gap-3 text-left"
            >
              <span className="flex items-start gap-2">
                <HugeiconsIcon icon={CloudServerIcon} size={18} className="mt-0.5 text-ai" />
                <span>
                  <span className="block text-sm font-semibold text-ink">
                    Connect your own backend
                  </span>
                  <span lang="bn" className="block text-[11px] leading-relaxed text-muted">
                    নিজের CloudHike ওয়ার্কস্পেস যুক্ত করুন — প্ল্যাটফর্মের প্ল্যান লিমিট আর প্রযোজ্য
                    হবে না।
                  </span>
                </span>
              </span>
              <HugeiconsIcon icon={SparklesIcon} size={18} className="shrink-0 text-ai" />
            </button>
          </div>
        </div>
      </ModalShell>

      {bkashPlan ? (
        <BkashPaymentModal
          open={bkashPlan !== null}
          planType={bkashPlan}
          amountBdt={
            bkashPlan === "yearly"
              ? plans.find((plan) => plan.id === "yearly")?.priceBdt ?? 999
              : plans.find((plan) => plan.id === "monthly")?.priceBdt ?? 149
          }
          bkashNumber={bkashNumber}
          onClose={() => setBkashPlan(null)}
          onSubmitted={() => {
            setBkashPlan(null);
            onClose();
          }}
        />
      ) : null}
    </>
  );
}

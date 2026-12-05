"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { BankIcon, ZapIcon } from "@hugeicons/core-free-icons";
import { ModalShell, ModalHeader } from "@/components/dashboard/modal-shell";
import { PlanCards } from "@/components/billing/pricing-plans";
import { BkashPaymentModal } from "@/components/billing/bkash-payment-modal";
import type { PlanCard, PlanId } from "@/lib/billing/plans";

const REASON_COPY: Record<string, { title: string; titleBn: string; body: string }> = {
  NOTEBOOK_LIMIT: {
    title: "You have used all your free notebooks",
    titleBn: "ফ্রি প্ল্যানের সব নোটবুক ব্যবহার হয়ে গেছে",
    body: "Free plan includes 2 notebooks. Upgrade to Pro via bKash for unlimited notebooks and more AI.",
  },
  QUOTA_EXCEEDED: {
    title: "Monthly AI limit reached",
    titleBn: "এই মাসের AI ব্যবহারের সীমা শেষ হয়েছে",
    body: "Free plan includes 5 AI actions per month. Upgrade to Pro for 5,000+ AI actions and scheduled research.",
  },
  AI_PAGE_LIMIT: {
    title: "AI page limit reached",
    titleBn: "AI-জেনারেটেড পেজের সীমা শেষ হয়েছে",
    body: "AI page generation is a Pro feature with a monthly fair-use limit. Upgrade to keep writing notes with the agent.",
  },
  SCHEDULE_LIMIT: {
    title: "Schedule limit reached",
    titleBn: "শিডিউল টাস্কের সীমা শেষ হয়েছে",
    body: "Pro plans include 5 (monthly) or 10 (yearly) active scheduled tasks.",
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
  bkashNumber: string;
}

/** Reusable upgrade modal: plan comparison + bKash manual upgrade flow. */
export function UpgradeDialog({
  open,
  onClose,
  reason,
  plans,
  currentPlan,
  bkashNumber,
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
      <button
        type="button"
        onClick={() => setBkashPlan(planId)}
        className="flex h-10 w-full items-center justify-center gap-1.5 rounded-[var(--radius-md)] bg-accent px-3 text-xs font-semibold text-white transition-opacity hover:opacity-95"
      >
        <HugeiconsIcon icon={BankIcon} size={15} />
        <span>Pay with bKash · ৳{bdt}</span>
      </button>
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
              20/30 AI-generated pages. Pay via bKash and an admin activates your plan.
            </p>
          </div>

          <PlanCards
            plans={plans}
            currentPlan={currentPlan}
            compact
            renderAction={(plan) => actionFor(plan)}
          />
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

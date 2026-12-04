"use client";

import { useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  BankIcon,
  CheckmarkCircle02Icon,
  CreditCardIcon,
  InformationCircleIcon,
  ReceiptTextIcon,
} from "@hugeicons/core-free-icons";
import { PlanCards } from "@/components/billing/pricing-plans";
import {
  StripeCheckoutButton,
  StripePortalButton,
} from "@/components/billing/stripe-buttons";
import { BkashPaymentModal } from "@/components/billing/bkash-payment-modal";
import {
  PRICING_FAQ,
  formatBdt,
  toBanglaDigits,
  type PlanCard,
  type PlanId,
} from "@/lib/billing/plans";

interface BkashPaymentRecord {
  id: string;
  planType: string;
  amountBdt: number;
  senderNumber: string;
  trxId: string;
  status: string;
  adminNote?: string | null;
  createdAt: string | Date;
}

interface BillingClientProps {
  plans: PlanCard[];
  currentPlan: PlanId;
  planExpiresAt: string | Date | null;
  stripeConfigured: boolean;
  bkashNumber: string;
  usage: {
    aiActionsUsed: number;
    aiActionsLimit: number;
    aiPagesUsed: number;
    aiPagesLimit: number;
    isPro: boolean;
    byo: boolean;
  };
  subscription: {
    provider: string;
    status: string;
    plan: string;
    currentPeriodEnd: string | Date | null;
    cancelAtPeriodEnd: boolean;
    hasCustomer: boolean;
  } | null;
  payments: BkashPaymentRecord[];
  flash: "success" | "canceled" | null;
}

function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
  }).format(date);
}

function Meter({
  label,
  labelBn,
  used,
  limit,
}: {
  label: string;
  labelBn: string;
  used: number;
  limit: number;
}) {
  const percent = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const near = limit > 0 && used >= limit * 0.9;
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-ink">{label}</span>
        <span className="text-xs text-muted">
          {toBanglaDigits(used)} / {toBanglaDigits(limit)}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-paper-deep"
      >
        <div
          className={`h-full rounded-full ${near ? "bg-warning" : "bg-accent"}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <p lang="bn" className="mt-1 text-[11px] text-muted">
        {labelBn}
      </p>
    </div>
  );
}

/** Pricing & upgrade body for `/dashboard/billing`. */
export function BillingClient({
  plans,
  currentPlan,
  planExpiresAt,
  stripeConfigured,
  bkashNumber,
  usage,
  subscription,
  payments,
  flash,
}: BillingClientProps) {
  const [bkashPlan, setBkashPlan] = useState<"monthly" | "yearly" | null>(null);
  const [paymentsState, setPaymentsState] = useState<BkashPaymentRecord[]>(payments);

  const monthly = plans.find((plan) => plan.id === "monthly");
  const yearly = plans.find((plan) => plan.id === "yearly");
  const renewalDate =
    subscription?.currentPeriodEnd ?? planExpiresAt ?? null;
  const canPortal = stripeConfigured && Boolean(subscription?.hasCustomer);

  async function reloadPayments() {
    try {
      const response = await fetch("/api/payments/bkash");
      if (!response.ok) return;
      const data: unknown = await response.json();
      const rows =
        typeof data === "object" && data !== null && "payments" in data
          ? (data as { payments?: BkashPaymentRecord[] }).payments
          : undefined;
      if (rows) setPaymentsState(rows);
    } catch {
      // keep current table
    }
  }

  function actionFor(plan: PlanCard) {
    if (plan.id === "free") {
      return (
        <span className="flex h-10 items-center justify-center rounded-[var(--radius-md)] border border-line bg-paper text-xs font-medium text-muted">
          {currentPlan === "free" ? "Your current plan" : "Free forever"}
        </span>
      );
    }

    const planId: "monthly" | "yearly" = plan.id;
    const isCurrent = currentPlan === planId;
    return (
      <div className="space-y-2">
        {isCurrent ? (
          <StripePortalButton
            disabled={!canPortal}
            disabledReason={
              stripeConfigured
                ? "No Stripe customer yet."
                : "Stripe not configured — use bKash below."
            }
            className="w-full"
          />
        ) : (
          <StripeCheckoutButton
            plan={plan.id}
            label={`Upgrade to ${plan.name}`}
            disabled={!stripeConfigured}
            disabledReason="Stripe not configured — use bKash or connect your own backend."
            className="w-full bg-accent text-white"
          />
        )}
        {!stripeConfigured ? (
          <p className="text-[11px] text-warning">Stripe not configured</p>
        ) : null}
        <button
          type="button"
          onClick={() => setBkashPlan(planId)}
          className="flex h-9 w-full items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-line px-3 text-xs font-medium text-ink-soft transition-colors hover:bg-paper-deep"
        >
          <HugeiconsIcon icon={BankIcon} size={14} />
          <span>
            Pay with bKash · {formatBdt(planId === "yearly" ? yearly?.priceBdt ?? 999 : monthly?.priceBdt ?? 149)}
          </span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {flash === "success" ? (
        <div
          role="status"
          className="flex items-start gap-2 rounded-[var(--radius-md)] border border-success/30 bg-success/10 p-4 text-sm text-ink"
        >
          <HugeiconsIcon icon={CheckmarkCircle02Icon} size={18} className="mt-0.5 text-success" />
          <div>
            <p className="font-semibold">Payment received — activating your plan.</p>
            <p lang="bn" className="text-xs text-ink-soft">
              Stripe ওয়েবহুক প্রসেস হলে প্ল্যান স্বয়ংক্রিয়ভাবে চালু হবে। কয়েক সেকেন্ড পর পেজ রিফ্রেশ করুন।
            </p>
          </div>
        </div>
      ) : null}
      {flash === "canceled" ? (
        <div
          role="status"
          className="flex items-start gap-2 rounded-[var(--radius-md)] border border-line bg-surface p-4 text-sm text-ink-soft"
        >
          <HugeiconsIcon icon={InformationCircleIcon} size={18} className="mt-0.5 text-muted" />
          <p>Checkout canceled — your plan was not changed.</p>
        </div>
      ) : null}

      <section
        aria-label="Current plan and usage"
        className="rounded-[var(--radius-lg)] border border-line bg-surface p-5 shadow-paper"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Current plan</p>
            <h2 className="mt-1 text-xl font-semibold text-ink">
              {plans.find((plan) => plan.id === currentPlan)?.name ?? "Free"}
            </h2>
            <p className="mt-1 text-xs text-ink-soft">
              {currentPlan === "free"
                ? "Upgrade any time — cancel from Stripe whenever you want."
                : subscription?.cancelAtPeriodEnd
                  ? `Cancels at the end of the period · ${formatDate(renewalDate)}`
                  : `Renews ${formatDate(renewalDate)}`}
            </p>
            {usage.byo ? (
              <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-success/10 px-2.5 py-0.5 text-[11px] font-medium text-success">
                CloudHike backend connected — platform limits bypassed
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {currentPlan !== "free" ? (
              <StripePortalButton
                disabled={!canPortal}
                disabledReason={
                  stripeConfigured ? "No Stripe customer yet." : "Stripe not configured."
                }
              />
            ) : null}
            <Link
              href="/dashboard/settings"
              className="inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-md)] border border-line px-3 text-sm font-medium text-ink-soft hover:bg-paper-deep"
            >
              Settings
              <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
            </Link>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Meter
            label="AI actions this month"
            labelBn="এই মাসের AI অ্যাকশন (ফেয়ার ইউজ)"
            used={usage.aiActionsUsed}
            limit={usage.aiActionsLimit}
          />
          <Meter
            label="AI-generated pages this month"
            labelBn="এই মাসের AI-জেনারেটেড পেজ"
            used={usage.aiPagesUsed}
            limit={usage.aiPagesLimit}
          />
        </div>

        {!usage.isPro && !usage.byo ? (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-[var(--radius-md)] border border-ai/30 bg-ai-tint/40 p-3">
            <p lang="bn" className="flex-1 text-xs leading-relaxed text-ink-soft">
              ফ্রি প্ল্যানে ২টি নোটবুক ও মাসে ৫টি AI অ্যাকশন। Pro প্ল্যানে আনলিমিটেড নোটবুক, ৫,০০০+ AI
              অ্যাকশন, AI পেজ ও শিডিউল টাস্ক।
            </p>
            <Link
              href="#plans"
              className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] bg-accent px-3 text-xs font-medium text-white"
            >
              Compare plans
              <HugeiconsIcon icon={ArrowRight01Icon} size={13} />
            </Link>
          </div>
        ) : null}
      </section>

      <section aria-label="Plans" id="plans" className="scroll-mt-24">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-ink">Pricing &amp; upgrade</h2>
            <p lang="bn" className="text-xs leading-relaxed text-muted">
              কার্ড দিয়ে Stripe পেমেন্ট, অথবা বিকাশে ম্যানুয়াল পেমেন্ট — যেটা আপনার জন্য সহজ।
            </p>
          </div>
          <p className="text-[11px] text-muted">Prices in USD · bKash in BDT</p>
        </div>
        <PlanCards plans={plans} currentPlan={currentPlan} renderAction={actionFor} />
      </section>

      <section
        aria-label="bKash payment"
        className="rounded-[var(--radius-lg)] border border-line bg-surface p-5"
      >
        <details>
          <summary className="flex cursor-pointer items-center justify-between gap-2 text-sm font-semibold text-ink">
            <span className="flex items-center gap-2">
              <HugeiconsIcon icon={BankIcon} size={18} className="text-muted" />
              Pay with bKash (Bangladesh)
            </span>
            <span className="text-[11px] font-normal text-muted">Fallback option</span>
          </summary>
          <div className="mt-3 space-y-2 text-xs leading-relaxed text-ink-soft">
            <p>
              Stripe is not available for every country. Send the amount to the bKash number below,
              then submit the Transaction ID. An admin verifies it and activates your plan.
            </p>
            <p lang="bn" className="text-muted">
              নিচের বিকাশ নম্বরে Send Money করুন, তারপর Transaction ID সাবমিট করুন। অ্যাডমিন ভেরিফাই
              করে প্ল্যান চালু করবে।
            </p>
            <div className="flex flex-wrap items-center gap-2 rounded-[var(--radius-md)] border border-line bg-paper p-3">
              <span className="font-mono text-sm font-semibold text-ink">{bkashNumber}</span>
              <span className="text-muted">·</span>
              <span>
                Monthly {formatBdt(monthly?.priceBdt ?? 149)} · Yearly{" "}
                {formatBdt(yearly?.priceBdt ?? 999)}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setBkashPlan("monthly")}
                className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-line px-3 text-xs font-medium text-ink-soft hover:bg-paper-deep"
              >
                Submit monthly bKash
              </button>
              <button
                type="button"
                onClick={() => setBkashPlan("yearly")}
                className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-line px-3 text-xs font-medium text-ink-soft hover:bg-paper-deep"
              >
                Submit yearly bKash
              </button>
            </div>
          </div>
        </details>
      </section>

      <section
        aria-label="Billing history"
        className="rounded-[var(--radius-lg)] border border-line bg-surface p-5"
      >
        <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
          <HugeiconsIcon icon={ReceiptTextIcon} size={17} />
          Billing history
        </h2>
        {subscription ? (
          <p className="mt-1 text-xs text-ink-soft">
            Subscription · {subscription.provider === "bkash" ? "bKash (manual)" : "Stripe"} ·{" "}
            <span className="capitalize">{subscription.status}</span> · {subscription.plan}
          </p>
        ) : (
          <p className="mt-1 text-xs text-muted">No subscription yet.</p>
        )}

        {paymentsState.length === 0 ? (
          <p lang="bn" className="mt-3 text-xs text-muted">
            এখনো কোনো ম্যানুয়াল পেমেন্ট সাবমিশন নেই।
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <caption className="sr-only">Manual bKash payment submissions</caption>
              <thead>
                <tr className="border-b border-line text-muted">
                  <th scope="col" className="py-2 pr-4">Plan</th>
                  <th scope="col" className="py-2 pr-4">Amount</th>
                  <th scope="col" className="py-2 pr-4">Sender</th>
                  <th scope="col" className="py-2 pr-4">TrxID</th>
                  <th scope="col" className="py-2 pr-4">Date</th>
                  <th scope="col" className="py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {paymentsState.map((payment) => (
                  <tr key={payment.id} className="border-b border-line/60">
                    <td className="py-2 pr-4 capitalize">{payment.planType}</td>
                    <td className="py-2 pr-4">{formatBdt(payment.amountBdt)}</td>
                    <td className="py-2 pr-4 font-mono">{payment.senderNumber}</td>
                    <td className="py-2 pr-4 font-mono">{payment.trxId}</td>
                    <td className="py-2 pr-4">{formatDate(payment.createdAt)}</td>
                    <td className="py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${
                          payment.status === "approved"
                            ? "bg-success/15 text-success"
                            : payment.status === "rejected"
                              ? "bg-danger/15 text-danger"
                              : "bg-accent-tint text-accent-ink"
                        }`}
                      >
                        {payment.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-label="Frequently asked questions">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
          <HugeiconsIcon icon={CreditCardIcon} size={18} />
          Billing FAQ
        </h2>
        <div className="mt-3 divide-y divide-line rounded-[var(--radius-lg)] border border-line bg-surface">
          {PRICING_FAQ.map((item) => (
            <details key={item.q} className="group px-4 py-3">
              <summary className="cursor-pointer text-sm font-medium text-ink">{item.q}</summary>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">{item.a}</p>
              <p lang="bn" className="mt-1 text-xs leading-relaxed text-muted">
                {item.qBn} — {item.aBn}
              </p>
            </details>
          ))}
        </div>
      </section>

      {bkashPlan ? (
        <BkashPaymentModal
          open
          planType={bkashPlan}
          amountBdt={bkashPlan === "yearly" ? yearly?.priceBdt ?? 999 : monthly?.priceBdt ?? 149}
          bkashNumber={bkashNumber}
          onClose={() => setBkashPlan(null)}
          onSubmitted={() => void reloadPayments()}
        />
      ) : null}
    </div>
  );
}

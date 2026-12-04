"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { CreditCardIcon, Loading03Icon, Settings02Icon } from "@hugeicons/core-free-icons";
import { toast } from "sonner";

async function readError(response: Response): Promise<{ code: string | null; messageBn: string }> {
  try {
    const data: unknown = await response.json();
    if (typeof data === "object" && data !== null && "error" in data) {
      const error = (data as { error?: unknown }).error;
      if (typeof error === "object" && error !== null) {
        const record = error as Record<string, unknown>;
        const code = typeof record.code === "string" ? record.code : null;
        const message =
          typeof record.messageBn === "string"
            ? record.messageBn
            : typeof record.message === "string"
              ? record.message
              : "পেমেন্ট শুরু করা যায়নি।";
        return { code, message };
      }
    }
  } catch {
    // fall through to the generic message
  }
  return { code: null, message: "পেমেন্ট শুরু করা যায়নি।" };
}

interface StripeButtonProps {
  plan: "monthly" | "yearly";
  label: string;
  className?: string;
  disabled?: boolean;
  disabledReason?: string;
  onNavigate?: () => void;
}

/** Starts a Stripe Checkout session and redirects to Stripe. */
export function StripeCheckoutButton({
  plan,
  label,
  className = "",
  disabled = false,
  disabledReason,
  onNavigate,
}: StripeButtonProps) {
  const [loading, setLoading] = useState(false);

  async function handleClick() {
    if (disabled) return;
    setLoading(true);
    try {
      const response = await fetch("/api/payments/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      if (!response.ok) {
        const error = await readError(response);
        toast.error(error.message);
        return;
      }
      const data: unknown = await response.json();
      const url =
        typeof data === "object" && data !== null && "url" in data
          ? (data as { url?: unknown }).url
          : null;
      if (typeof url !== "string") {
        toast.error("Stripe চেকআউট লিংক পাওয়া যায়নি।");
        return;
      }
      onNavigate?.();
      window.location.assign(url);
    } catch {
      toast.error("নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করুন।");
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled || loading}
      aria-disabled={disabled || loading}
      title={disabled ? disabledReason : undefined}
      className={`inline-flex h-10 items-center justify-center gap-2 rounded-[var(--radius-md)] px-4 text-sm font-medium transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${className}`}
    >
      {loading ? (
        <HugeiconsIcon icon={Loading03Icon} size={16} className="animate-spin" />
      ) : (
        <HugeiconsIcon icon={CreditCardIcon} size={16} />
      )}
      <span>{loading ? "Opening Stripe…" : label}</span>
    </button>
  );
}

interface PortalButtonProps {
  disabled?: boolean;
  disabledReason?: string;
  className?: string;
}

/** Opens the Stripe billing portal (cancel plan, update card, invoices). */
export function StripePortalButton({
  disabled = false,
  disabledReason,
  className = "",
}: PortalButtonProps) {
  const [loading, setLoading] = useState(false);

  async function handleClick() {
    if (disabled) return;
    setLoading(true);
    try {
      const response = await fetch("/api/payments/stripe/portal", { method: "POST" });
      if (!response.ok) {
        const error = await readError(response);
        toast.error(error.message);
        return;
      }
      const data: unknown = await response.json();
      const url =
        typeof data === "object" && data !== null && "url" in data
          ? (data as { url?: unknown }).url
          : null;
      if (typeof url !== "string") {
        toast.error("বিলিং পোর্টাল লিংক পাওয়া যায়নি।");
        return;
      }
      window.location.assign(url);
    } catch {
      toast.error("নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করুন।");
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled || loading}
      title={disabled ? disabledReason : undefined}
      className={`inline-flex h-10 items-center justify-center gap-2 rounded-[var(--radius-md)] border border-line-strong bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-paper-deep disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${className}`}
    >
      {loading ? (
        <HugeiconsIcon icon={Loading03Icon} size={16} className="animate-spin" />
      ) : (
        <HugeiconsIcon icon={Settings02Icon} size={16} />
      )}
      <span>{loading ? "Opening…" : "Manage subscription"}</span>
    </button>
  );
}

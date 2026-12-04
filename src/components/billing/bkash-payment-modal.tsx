"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, Loading03Icon } from "@hugeicons/core-free-icons";
import { toast } from "sonner";

interface BkashPaymentModalProps {
  open: boolean;
  planType: "monthly" | "yearly";
  amountBdt: number;
  bkashNumber: string;
  onClose: () => void;
  onSubmitted: () => void;
}

export function BkashPaymentModal({
  open,
  planType,
  amountBdt,
  bkashNumber,
  onClose,
  onSubmitted,
}: BkashPaymentModalProps) {
  const [senderNumber, setSenderNumber] = useState("");
  const [trxId, setTrxId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/payments/bkash", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planType, senderNumber, trxId }),
      });
      const data = (await res.json()) as { error?: { messageBn?: string } };
      if (!res.ok) {
        toast.error(data.error?.messageBn ?? "পেমেন্ট সাবমিট করা যায়নি।");
        return;
      }
      toast.success("পেমেন্ট তথ্য জমা হয়েছে! অ্যাডমিন ভেরিফাই করলে Pro চালু হবে।");
      setSenderNumber("");
      setTrxId("");
      onSubmitted();
      onClose();
    } catch {
      toast.error("নেটওয়ার্ক সমস্যা হয়েছে।");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="bKash Payment"
    >
      <div className="w-full max-w-md overflow-hidden rounded-[var(--radius-lg)] border border-line bg-surface shadow-lift">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-ink">bKash Send Money</h2>
            <p lang="bn" className="text-xs text-muted">
              {planType === "yearly" ? "Yearly Pro" : "Monthly Pro"} · ৳{amountBdt}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div lang="bn" className="space-y-1.5 rounded-[var(--radius-md)] border border-accent/30 bg-accent-tint/40 p-3.5 text-xs text-ink">
            <p className="font-semibold text-accent-ink">পেমেন্টের নিয়মাবলি:</p>
            <p>১. আপনার bKash অ্যাপ থেকে <strong>Send Money</strong> অপশনে যান।</p>
            <p>
              ২. নম্বর: <strong className="font-mono">{bkashNumber}</strong> — টাকা:{" "}
              <strong>৳{amountBdt}</strong> পাঠান।
            </p>
            <p>৩. নিচে আপনার বিকাশ নম্বর ও Transaction ID (TrxID) লিখে সাবমিট করুন।</p>
          </div>

          <div>
            <label htmlFor="bkash-sender" className="block text-xs font-medium text-ink">
              Your bKash Number
            </label>
            <input
              id="bkash-sender"
              type="tel"
              required
              value={senderNumber}
              onChange={(e) => setSenderNumber(e.target.value)}
              placeholder="017XXXXXXXX"
              className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-line-strong bg-paper px-3 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="bkash-trx" className="block text-xs font-medium text-ink">
              Transaction ID (TrxID)
            </label>
            <input
              id="bkash-trx"
              type="text"
              required
              value={trxId}
              onChange={(e) => setTrxId(e.target.value)}
              placeholder="যেমন: BHG78X92KL"
              className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-line-strong bg-paper px-3 font-mono text-sm uppercase text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[var(--radius-md)] bg-accent text-sm font-medium text-white hover:opacity-95 disabled:opacity-60"
          >
            {submitting && <HugeiconsIcon icon={Loading03Icon} size={16} className="animate-spin" />}
            <span>Submit TrxID</span>
          </button>
        </form>
      </div>
    </div>
  );
}

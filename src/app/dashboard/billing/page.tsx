"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { BkashPaymentModal } from "@/components/billing/bkash-payment-modal";

interface PaymentRecord {
  id: string;
  planType: string;
  amountBdt: number;
  senderNumber: string;
  trxId: string;
  status: string;
  createdAt: string;
}

export default function BillingPage() {
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [modalPlan, setModalPlan] = useState<"monthly" | "yearly" | null>(null);

  const bkashNumber = process.env.NEXT_PUBLIC_BKASH_NUMBER ?? "01700000000";
  const monthlyPrice = Number(process.env.NEXT_PUBLIC_PRO_MONTHLY_BDT ?? 149);
  const yearlyPrice = Number(process.env.NEXT_PUBLIC_PRO_YEARLY_BDT ?? 999);

  async function loadPayments() {
    const res = await fetch("/api/payments/bkash");
    if (res.ok) {
      const data = (await res.json()) as { payments?: PaymentRecord[] };
      setPayments(data.payments ?? []);
    }
  }

  useEffect(() => {
    void loadPayments();
  }, []);

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="border-b border-line bg-surface px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="rounded-[var(--radius-sm)] border border-line px-2.5 py-1.5 text-xs font-medium text-ink-soft hover:bg-paper-deep"
            >
              ← Dashboard
            </Link>
            <h1 className="text-base font-semibold">Pricing &amp; Billing</h1>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Upgrade to PL Agentic Pro</h2>
          <p lang="bn" className="mt-1 text-sm text-ink-soft">
            বিকাশে Send Money করে সহজেই আপনার অ্যাকাউন্ট Pro করুন। সাধারণ নোটবুক ও ড্রয়িং সবসময় ফ্রি।
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {/* Free */}
          <div className="flex flex-col justify-between rounded-[var(--radius-lg)] border border-line bg-surface p-6 shadow-paper">
            <div>
              <h3 className="text-lg font-semibold">Freemium</h3>
              <p className="mt-1 text-3xl font-bold">৳0</p>
              <ul lang="bn" className="mt-4 space-y-2 text-sm text-ink-soft">
                <li>✓ আনলিমিটেড নোটবুক ও পেজ</li>
                <li>✓ সব ৩ডি ড্রয়িং টুল ও টেমপ্লেট</li>
                <li>✓ প্রতিদিন ২০টি AI অ্যাকশন ফ্রি</li>
                <li>✓ প্রতিদিন ১৫ মিনিট বাংলা ভয়েস নোট</li>
              </ul>
            </div>
            <span className="mt-6 inline-block rounded-[var(--radius-md)] border border-line bg-paper py-2 text-center text-xs font-medium text-muted">
              Default Plan
            </span>
          </div>

          {/* Monthly */}
          <div className="flex flex-col justify-between rounded-[var(--radius-lg)] border border-line bg-surface p-6 shadow-paper">
            <div>
              <h3 className="text-lg font-semibold">Pro Monthly</h3>
              <p className="mt-1 text-3xl font-bold">
                ৳{monthlyPrice}
                <span className="text-sm font-normal text-muted">/month</span>
              </p>
              <ul lang="bn" className="mt-4 space-y-2 text-sm text-ink-soft">
                <li>✓ আনলিমিটেড AI চ্যাট, ডায়াগ্রাম ও PDF</li>
                <li>✓ আনলিমিটেড বাংলা ভয়েস-টু-টেক্সট</li>
                <li>✓ আনলিমিটেড ক্লাউড ব্রাউজার রিসার্চ</li>
                <li>✓ ১০টি অটোমেটেড শিডিউল টাস্ক</li>
              </ul>
            </div>
            <button
              type="button"
              onClick={() => setModalPlan("monthly")}
              className="mt-6 h-10 rounded-[var(--radius-md)] bg-accent text-sm font-medium text-white hover:opacity-95"
            >
              Pay with bKash (৳{monthlyPrice})
            </button>
          </div>

          {/* Yearly */}
          <div className="relative flex flex-col justify-between rounded-[var(--radius-lg)] border-2 border-ai bg-surface p-6 shadow-paper">
            <span className="absolute -top-3 right-4 rounded-full bg-ai px-3 py-0.5 text-[11px] font-semibold text-white">
              Best Value
            </span>
            <div>
              <h3 className="text-lg font-semibold">Pro Yearly</h3>
              <p className="mt-1 text-3xl font-bold">
                ৳{yearlyPrice}
                <span className="text-sm font-normal text-muted">/year</span>
              </p>
              <ul lang="bn" className="mt-4 space-y-2 text-sm text-ink-soft">
                <li>✓ সব Pro ফিচার (১ বছরের জন্য)</li>
                <li>✓ মাসিক প্যাকেজের চেয়ে ৪৪% সাশ্রয়ী</li>
                <li>✓ প্রায়োরিটি AI মডেল ও সাপোর্ট</li>
              </ul>
            </div>
            <button
              type="button"
              onClick={() => setModalPlan("yearly")}
              className="mt-6 h-10 rounded-[var(--radius-md)] bg-ai text-sm font-medium text-white hover:opacity-95"
            >
              Pay with bKash (৳{yearlyPrice})
            </button>
          </div>
        </div>

        {/* Payment History */}
        <section className="rounded-[var(--radius-lg)] border border-line bg-surface p-5">
          <h3 className="text-sm font-semibold text-ink">Your bKash Submissions</h3>
          {payments.length === 0 ? (
            <p lang="bn" className="mt-2 text-xs text-muted">
              এখনো কোনো পেমেন্ট সাবমিশন নেই।
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-muted">
                    <th className="py-2 pr-4">Plan</th>
                    <th className="py-2 pr-4">Amount</th>
                    <th className="py-2 pr-4">Sender</th>
                    <th className="py-2 pr-4">TrxID</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id} className="border-b border-line/60">
                      <td className="py-2 pr-4 capitalize">{p.planType}</td>
                      <td className="py-2 pr-4">৳{p.amountBdt}</td>
                      <td className="py-2 pr-4 font-mono">{p.senderNumber}</td>
                      <td className="py-2 pr-4 font-mono">{p.trxId}</td>
                      <td className="py-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${
                            p.status === "approved"
                              ? "bg-success/15 text-success"
                              : p.status === "rejected"
                                ? "bg-danger/15 text-danger"
                                : "bg-accent-tint text-accent-ink"
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {modalPlan && (
        <BkashPaymentModal
          open={true}
          planType={modalPlan}
          amountBdt={modalPlan === "yearly" ? yearlyPrice : monthlyPrice}
          bkashNumber={bkashNumber}
          onClose={() => setModalPlan(null)}
          onSubmitted={() => void loadPayments()}
        />
      )}
    </div>
  );
}

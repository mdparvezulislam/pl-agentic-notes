"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ThemeToggle } from "@/components/common/theme-toggle";

interface AdminPaymentRow {
  payment: {
    id: string;
    planType: string;
    amountBdt: number;
    senderNumber: string;
    trxId: string;
    status: string;
    createdAt: string;
  };
  userName: string;
  userEmail: string;
}

export default function AdminPaymentsPage() {
  const [rows, setRows] = useState<AdminPaymentRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/admin/payments");
    if (!res.ok) {
      setError("Admin access required.");
      return;
    }
    const data = (await res.json()) as { payments?: AdminPaymentRow[] };
    setRows(data.payments ?? []);
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleAction(paymentId: string, action: "approve" | "reject") {
    const res = await fetch("/api/admin/payments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentId, action }),
    });
    if (!res.ok) {
      toast.error("Action failed");
      return;
    }
    toast.success(action === "approve" ? "Payment approved & Pro activated!" : "Payment rejected");
    await load();
  }

  return (
    <div className="min-h-app bg-paper text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-surface px-4 py-3 pt-safe backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex h-10 items-center rounded-[var(--radius-sm)] border border-line px-3 text-xs font-medium text-ink-soft hover:bg-paper-deep sm:h-8"
            >
              ← Dashboard
            </Link>
            <h1 className="text-app-base font-semibold sm:text-app-lg">
              Admin · bKash Payment Verification
            </h1>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 pb-12 sm:px-6 sm:py-8">
        {error ? (
          <p className="rounded-[var(--radius-md)] border border-danger/30 bg-danger/10 p-4 text-sm text-danger">
            {error}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-line bg-surface p-4 shadow-paper">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line text-muted">
                  <th className="py-2.5 pr-4">User</th>
                  <th className="py-2.5 pr-4">Plan</th>
                  <th className="py-2.5 pr-4">Amount</th>
                  <th className="py-2.5 pr-4">Sender</th>
                  <th className="py-2.5 pr-4">TrxID</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.payment.id} className="border-b border-line/60">
                    <td className="py-2.5 pr-4">
                      <p className="font-medium text-ink">{r.userName}</p>
                      <p className="text-xs text-muted">{r.userEmail}</p>
                    </td>
                    <td className="py-2.5 pr-4 capitalize">{r.payment.planType}</td>
                    <td className="py-2.5 pr-4">৳{r.payment.amountBdt}</td>
                    <td className="py-2.5 pr-4 font-mono">{r.payment.senderNumber}</td>
                    <td className="py-2.5 pr-4 font-mono font-semibold">{r.payment.trxId}</td>
                    <td className="py-2.5 pr-4 capitalize">{r.payment.status}</td>
                    <td className="py-2.5">
                      {r.payment.status === "pending" && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => void handleAction(r.payment.id, "approve")}
                            className="inline-flex h-9 items-center rounded bg-success px-3 text-xs font-medium text-white sm:h-7 sm:px-2.5"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleAction(r.payment.id, "reject")}
                            className="inline-flex h-9 items-center rounded bg-danger px-3 text-xs font-medium text-white sm:h-7 sm:px-2.5"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}

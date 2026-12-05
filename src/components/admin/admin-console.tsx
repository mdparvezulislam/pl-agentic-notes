"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowLeft01Icon,
  CheckmarkCircle02Icon,
  CreditCardIcon,
  DashboardSpeed01Icon,
  Edit02Icon,
  RefreshIcon,
  Search01Icon,
  Shield01Icon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { ThemeToggle } from "@/components/common/theme-toggle";

type AdminTab = "overview" | "users" | "payments" | "audit";

interface OverviewData {
  metrics: {
    totalUsers: number;
    freeUsers: number;
    monthlyUsers: number;
    yearlyUsers: number;
    totalNotebooks: number;
    pendingBkash: number;
    activeSchedules: number;
    byoUsers: number;
  };
  planLimits: Record<
    "free" | "monthly" | "yearly",
    {
      maxNotebooks: number | null;
      monthlyAiActions: number;
      monthlyAiPages: number;
      monthlyVoiceSeconds: number;
      monthlyBrowserSeconds: number;
      maxSchedules: number;
    }
  >;
  pricing: {
    monthly: number;
    yearly: number;
    monthlyBdt: number;
    yearlyBdt: number;
  };
  recentAuditLogs: Array<{
    id: string;
    actorId: string | null;
    action: string;
    targetType: string | null;
    targetId: string | null;
    meta: Record<string, unknown>;
    createdAt: string;
  }>;
  recentTaskRuns: Array<{
    id: string;
    status: string;
    startedAt: string;
    finishedAt: string | null;
    error: string | null;
    taskTitle: string | null;
  }>;
}

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: "user" | "admin";
  plan: "free" | "monthly" | "yearly";
  planExpiresAt: string | null;
  createdAt: string;
  notebookCount: number;
  byoActive: boolean;
  usage: { aiChat: number; aiPage: number };
}

interface AdminPaymentRow {
  payment: {
    id: string;
    planType: string;
    amountBdt: number;
    senderNumber: string;
    trxId: string;
    status: string;
    adminNote: string | null;
    createdAt: string;
  };
  userName: string;
  userEmail: string;
}

export function AdminConsole({
  adminUser,
}: {
  adminUser: { id: string; name: string; email: string };
}) {
  const [tab, setTab] = useState<AdminTab>("overview");
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [usersList, setUsersList] = useState<AdminUserRow[]>([]);
  const [payments, setPayments] = useState<AdminPaymentRow[]>([]);

  const [userQuery, setUserQuery] = useState("");
  const [planFilter, setPlanFilter] = useState<"all" | "free" | "monthly" | "yearly">("all");
  const [paymentFilter, setPaymentFilter] = useState<"all" | "pending" | "approved" | "rejected">(
    "pending",
  );

  // Edit user modal state
  const [editingUser, setEditingUser] = useState<AdminUserRow | null>(null);
  const [editPlan, setEditPlan] = useState<"free" | "monthly" | "yearly">("free");
  const [editRole, setEditRole] = useState<"user" | "admin">("user");
  const [editExpiry, setEditExpiry] = useState("");
  const [resetUsage, setResetUsage] = useState(false);
  const [editNote, setEditNote] = useState("");
  const [savingUser, setSavingUser] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (userQuery.trim()) params.set("q", userQuery.trim());
      if (planFilter !== "all") params.set("plan", planFilter);

      const [ovRes, uRes, pRes] = await Promise.all([
        fetch("/api/admin/overview"),
        fetch(`/api/admin/users?${params.toString()}`),
        fetch("/api/admin/payments"),
      ]);

      if (ovRes.ok) {
        setOverview((await ovRes.json()) as OverviewData);
      }
      if (uRes.ok) {
        const uData = (await uRes.json()) as { users?: AdminUserRow[] };
        setUsersList(uData.users ?? []);
      }
      if (pRes.ok) {
        const pData = (await pRes.json()) as { payments?: AdminPaymentRow[] };
        setPayments(pData.payments ?? []);
      }
    } catch {
      toast.error("অ্যাডমিন ডেটা লোড করা যায়নি।");
    } finally {
      setLoading(false);
    }
  }, [userQuery, planFilter]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  function openEditUser(u: AdminUserRow) {
    setEditingUser(u);
    setEditPlan(u.plan);
    setEditRole(u.role);
    setEditExpiry(u.planExpiresAt ? u.planExpiresAt.slice(0, 10) : "");
    setResetUsage(false);
    setEditNote("");
  }

  async function handleSaveUser(e: React.FormEvent) {
    e.preventDefault();
    if (!editingUser) return;
    setSavingUser(true);
    try {
      const expiresIso =
        editPlan === "free"
          ? null
          : editExpiry
            ? new Date(`${editExpiry}T23:59:59.000Z`).toISOString()
            : undefined;

      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: editingUser.id,
          plan: editPlan,
          role: editRole,
          ...(expiresIso !== undefined ? { expiresAt: expiresIso } : {}),
          resetUsage,
          note: editNote.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!res.ok) {
        toast.error(data.error?.message ?? "আপডেট করা যায়নি।");
        return;
      }
      toast.success(`${editingUser.name}-এর প্ল্যান ও তথ্য আপডেট হয়েছে।`);
      setEditingUser(null);
      await loadAll();
    } catch {
      toast.error("নেটওয়ার্ক সমস্যা হয়েছে।");
    } finally {
      setSavingUser(false);
    }
  }

  async function handlePaymentAction(paymentId: string, action: "approve" | "reject") {
    const res = await fetch("/api/admin/payments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentId, action }),
    });
    if (!res.ok) {
      toast.error("পেমেন্ট অ্যাকশন ব্যর্থ হয়েছে।");
      return;
    }
    toast.success(
      action === "approve"
        ? "পেমেন্ট অনুমোদিত হয়েছে এবং Pro প্ল্যান চালু হয়েছে!"
        : "পেমেন্ট বাতিল করা হয়েছে।",
    );
    await loadAll();
  }

  const pendingPaymentsCount =
    overview?.metrics.pendingBkash ??
    payments.filter((p) => p.payment.status === "pending").length;

  const filteredPayments = payments.filter((p) =>
    paymentFilter === "all" ? true : p.payment.status === paymentFilter,
  );

  return (
    <div className="min-h-app bg-paper text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 pt-safe backdrop-blur-md supports-[backdrop-filter]:bg-surface/85">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-md)] border border-line px-3 text-xs font-medium text-ink-soft hover:bg-paper-deep sm:h-9"
            >
              <HugeiconsIcon icon={ArrowLeft01Icon} size={16} />
              <span className="hidden sm:inline">Dashboard</span>
            </Link>
            <div className="min-w-0">
              <h1 className="truncate text-app-base font-semibold sm:text-app-lg">
                Admin Console · অ্যাডমিন প্যানেল
              </h1>
              <p className="truncate text-xs text-muted">{adminUser.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={loading}
              aria-label="Refresh admin data"
              className="inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-md)] border border-line px-3 text-xs font-medium text-ink-soft hover:bg-paper-deep disabled:opacity-50 sm:h-9"
            >
              <HugeiconsIcon icon={RefreshIcon} size={16} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <ThemeToggle />
          </div>
        </div>

        <nav
          aria-label="Admin sections"
          className="rail no-scrollbar mx-auto flex max-w-6xl gap-1 px-4 pb-2 sm:px-6"
        >
          {(
            [
              { id: "overview", label: "Overview", icon: DashboardSpeed01Icon },
              { id: "users", label: "Users & Plans", icon: UserGroupIcon },
              {
                id: "payments",
                label: "bKash Payments",
                icon: CreditCardIcon,
                badge: pendingPaymentsCount,
              },
              { id: "audit", label: "System & Audit", icon: Shield01Icon },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[var(--radius-md)] px-3 text-xs font-medium transition sm:h-9 ${
                  active
                    ? "bg-accent-tint text-accent-ink"
                    : "text-ink-soft hover:bg-paper-deep"
                }`}
              >
                <HugeiconsIcon icon={item.icon} size={16} />
                <span>{item.label}</span>
                {"badge" in item && item.badge > 0 && (
                  <span className="rounded-full bg-danger px-1.5 py-0.5 text-xs font-semibold text-white">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {tab === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { label: "Total Users", value: overview?.metrics.totalUsers ?? "—" },
                {
                  label: "Pro Users",
                  value:
                    overview != null
                      ? overview.metrics.monthlyUsers + overview.metrics.yearlyUsers
                      : "—",
                },
                { label: "Pending bKash", value: overview?.metrics.pendingBkash ?? "—" },
                { label: "Notebooks", value: overview?.metrics.totalNotebooks ?? "—" },
                { label: "Active Cron", value: overview?.metrics.activeSchedules ?? "—" },
                { label: "Free Users", value: overview?.metrics.freeUsers ?? "—" },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-[var(--radius-lg)] border border-line bg-surface p-4 shadow-paper"
                >
                  <p className="text-xs font-medium text-muted">{kpi.label}</p>
                  <p className="mt-1 text-2xl font-semibold text-ink">{kpi.value}</p>
                </div>
              ))}
            </div>

            {overview && (
              <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-5 shadow-paper">
                <h2 className="text-sm font-semibold text-ink">
                  Platform Plan Matrix · প্ল্যান লিমিট ও প্রাইসিং
                </h2>
                <p className="mt-1 text-xs text-muted" lang="bn">
                  যেকোনো ইউজারের প্ল্যান পরিবর্তন করতে &quot;Users &amp; Plans&quot; ট্যাবে যান।
                </p>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-line text-muted">
                        <th className="py-2 pr-4">Plan</th>
                        <th className="py-2 pr-4">USD / BDT</th>
                        <th className="py-2 pr-4">Notebooks</th>
                        <th className="py-2 pr-4">AI Actions/mo</th>
                        <th className="py-2 pr-4">AI Pages/mo</th>
                        <th className="py-2">Schedules</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(["free", "monthly", "yearly"] as const).map((p) => {
                        const lim = overview.planLimits[p];
                        const priceText =
                          p === "free"
                            ? "$0 / ৳0"
                            : p === "monthly"
                              ? `$${overview.pricing.monthly} / ৳${overview.pricing.monthlyBdt}`
                              : `$${overview.pricing.yearly} / ৳${overview.pricing.yearlyBdt}`;
                        return (
                          <tr key={p} className="border-b border-line/60">
                            <td className="py-2.5 pr-4 font-semibold capitalize">{p}</td>
                            <td className="py-2.5 pr-4">{priceText}</td>
                            <td className="py-2.5 pr-4">
                              {lim.maxNotebooks == null ? "Unlimited" : lim.maxNotebooks}
                            </td>
                            <td className="py-2.5 pr-4">{lim.monthlyAiActions}</td>
                            <td className="py-2.5 pr-4">{lim.monthlyAiPages}</td>
                            <td className="py-2.5">{lim.maxSchedules}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === "users" && (
          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <HugeiconsIcon
                  icon={Search01Icon}
                  size={16}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                />
                <input
                  type="search"
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  placeholder="Search user by name or email..."
                  aria-label="Search users"
                  className="h-11 w-full rounded-[var(--radius-md)] border border-line bg-surface pl-9 pr-3 text-base text-ink placeholder:text-muted focus:border-accent focus:outline-none sm:h-9 sm:text-xs"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(["all", "free", "monthly", "yearly"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setPlanFilter(f)}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium capitalize transition ${
                      planFilter === f
                        ? "bg-accent text-white"
                        : "border border-line bg-surface text-ink-soft hover:bg-paper-deep"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-line bg-surface shadow-paper">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-muted">
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Plan</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Notebooks</th>
                    <th className="px-4 py-3">AI Used (mo)</th>
                    <th className="px-4 py-3">Expires</th>
                    <th className="px-4 py-3 text-right">Manage</th>
                  </tr>
                </thead>
                <tbody>
                  {usersList.map((u) => (
                    <tr key={u.id} className="border-b border-line/60 hover:bg-paper/50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink">{u.name}</p>
                        <p className="text-[11px] text-muted">{u.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${
                            u.plan === "free"
                              ? "bg-paper-deep text-ink-soft"
                              : "bg-ai-tint text-ai"
                          }`}
                        >
                          {u.plan}
                        </span>
                      </td>
                      <td className="px-4 py-3 capitalize">
                        <span
                          className={
                            u.role === "admin" ? "font-semibold text-accent-ink" : "text-ink-soft"
                          }
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3">{u.notebookCount}</td>
                      <td className="px-4 py-3">
                        {u.usage.aiChat} chat · {u.usage.aiPage} pg
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {u.planExpiresAt
                          ? new Date(u.planExpiresAt).toLocaleDateString("en-GB")
                          : "—"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openEditUser(u)}
                          className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-line px-2.5 py-1 text-[11px] font-medium text-ink hover:bg-paper-deep"
                        >
                          <HugeiconsIcon icon={Edit02Icon} size={13} />
                          Edit Plan
                        </button>
                      </td>
                    </tr>
                  ))}
                  {usersList.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-xs text-muted">
                        No users matched your filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "payments" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">bKash Payment Verification</h2>
              <div className="flex gap-1.5">
                {(["pending", "all", "approved", "rejected"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setPaymentFilter(f)}
                    className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
                      paymentFilter === f
                        ? "bg-accent text-white"
                        : "border border-line bg-surface text-ink-soft hover:bg-paper-deep"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-line bg-surface shadow-paper">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-muted">
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Plan</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Sender</th>
                    <th className="px-4 py-3">TrxID</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPayments.map((r) => (
                    <tr key={r.payment.id} className="border-b border-line/60">
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink">{r.userName}</p>
                        <p className="text-[11px] text-muted">{r.userEmail}</p>
                      </td>
                      <td className="px-4 py-3 capitalize">{r.payment.planType}</td>
                      <td className="px-4 py-3">৳{r.payment.amountBdt}</td>
                      <td className="px-4 py-3 font-mono">{r.payment.senderNumber}</td>
                      <td className="px-4 py-3 font-mono font-semibold">{r.payment.trxId}</td>
                      <td className="px-4 py-3 capitalize">{r.payment.status}</td>
                      <td className="px-4 py-3 text-right">
                        {r.payment.status === "pending" ? (
                          <div className="inline-flex gap-2">
                            <button
                              type="button"
                              onClick={() => void handlePaymentAction(r.payment.id, "approve")}
                              className="rounded-[var(--radius-sm)] bg-success px-2.5 py-1 text-[11px] font-medium text-white hover:opacity-90"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => void handlePaymentAction(r.payment.id, "reject")}
                              className="rounded-[var(--radius-sm)] bg-danger px-2.5 py-1 text-[11px] font-medium text-white hover:opacity-90"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={14} />
                            Verified
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredPayments.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-xs text-muted">
                        No bKash payments in this status.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "audit" && (
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-[var(--radius-lg)] border border-line bg-surface p-4 shadow-paper">
              <h2 className="text-sm font-semibold">Recent Admin Audit Logs</h2>
              <div className="mt-3 space-y-2">
                {(overview?.recentAuditLogs ?? []).map((logRow) => (
                  <div
                    key={logRow.id}
                    className="rounded-[var(--radius-md)] border border-line/70 bg-paper/40 p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-ink">{logRow.action}</span>
                      <span className="text-[11px] text-muted">
                        {new Date(logRow.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-[11px] text-muted">
                      Target: {logRow.targetType ?? "—"} ({logRow.targetId ?? "—"})
                    </p>
                  </div>
                ))}
                {(overview?.recentAuditLogs.length ?? 0) === 0 && (
                  <p className="py-6 text-center text-xs text-muted">No audit logs recorded yet.</p>
                )}
              </div>
            </section>

            <section className="rounded-[var(--radius-lg)] border border-line bg-surface p-4 shadow-paper">
              <h2 className="text-sm font-semibold">Recent Scheduled Task Runs</h2>
              <div className="mt-3 space-y-2">
                {(overview?.recentTaskRuns ?? []).map((run) => (
                  <div
                    key={run.id}
                    className="rounded-[var(--radius-md)] border border-line/70 bg-paper/40 p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-ink">
                        {run.taskTitle ?? "Scheduled task"}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                          run.status === "success"
                            ? "bg-success/15 text-success"
                            : run.status === "failed"
                              ? "bg-danger/15 text-danger"
                              : "bg-paper-deep text-muted"
                        }`}
                      >
                        {run.status}
                      </span>
                    </div>
                    {run.error && <p className="mt-1 text-[11px] text-danger">{run.error}</p>}
                  </div>
                ))}
                {(overview?.recentTaskRuns.length ?? 0) === 0 && (
                  <p className="py-6 text-center text-xs text-muted">No scheduled runs yet.</p>
                )}
              </div>
            </section>
          </div>
        )}
      </main>

      {editingUser && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-user-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4"
        >
          <form
            onSubmit={(e) => void handleSaveUser(e)}
            className="w-full max-w-md rounded-[var(--radius-xl)] border border-line bg-surface p-5 shadow-lift"
          >
            <h2 id="edit-user-title" className="text-base font-semibold text-ink">
              Edit User Plan &amp; Access
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              {editingUser.name} ({editingUser.email})
            </p>

            <div className="mt-4 space-y-3 text-xs">
              <label className="block">
                <span className="font-medium text-ink-soft">Subscription Plan</span>
                <select
                  value={editPlan}
                  onChange={(e) => setEditPlan(e.target.value as "free" | "monthly" | "yearly")}
                  className="mt-1 w-full rounded-[var(--radius-md)] border border-line bg-paper px-3 py-2 text-ink"
                >
                  <option value="free">Free ($0)</option>
                  <option value="monthly">Pro Monthly ($5 / ৳599)</option>
                  <option value="yearly">Pro Yearly ($39.99 / ৳4999)</option>
                </select>
              </label>

              {editPlan !== "free" && (
                <label className="block">
                  <span className="font-medium text-ink-soft">
                    Custom Expiry Date (optional — blank = default 30d/365d)
                  </span>
                  <input
                    type="date"
                    value={editExpiry}
                    onChange={(e) => setEditExpiry(e.target.value)}
                    className="mt-1 w-full rounded-[var(--radius-md)] border border-line bg-paper px-3 py-2 text-ink"
                  />
                </label>
              )}

              <label className="block">
                <span className="font-medium text-ink-soft">Role</span>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as "user" | "admin")}
                  className="mt-1 w-full rounded-[var(--radius-md)] border border-line bg-paper px-3 py-2 text-ink"
                >
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                </select>
              </label>

              <label className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  checked={resetUsage}
                  onChange={(e) => setResetUsage(e.target.checked)}
                  className="h-4 w-4 rounded border-line"
                />
                <span className="text-ink-soft">
                  Reset this month&apos;s AI &amp; voice usage counters to 0
                </span>
              </label>

              <label className="block">
                <span className="font-medium text-ink-soft">Admin Note (audit log)</span>
                <input
                  type="text"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  placeholder="e.g. Approved manual upgrade"
                  className="mt-1 w-full rounded-[var(--radius-md)] border border-line bg-paper px-3 py-2 text-ink"
                />
              </label>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="rounded-[var(--radius-md)] border border-line px-3.5 py-2 text-xs font-medium text-ink-soft hover:bg-paper-deep"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingUser}
                className="rounded-[var(--radius-md)] bg-accent px-4 py-2 text-xs font-medium text-white hover:opacity-95 disabled:opacity-50"
              >
                {savingUser ? "Saving…" : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

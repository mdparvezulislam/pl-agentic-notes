"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  ArrowRight01Icon,
  Calendar03Icon,
  Delete02Icon,
  Edit02Icon,
  HistoryIcon,
  Logout01Icon,
  PauseIcon,
  PlayIcon,
  RefreshIcon,
  Search01Icon,
  Settings02Icon,
  SparklesIcon,
  Time04Icon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { STRINGS } from "@/lib/i18n/strings";
import { BrandLogo } from "@/components/common/brand-logo";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { MobileAppNav } from "@/components/common/mobile-app-nav";
import type { NotebookSummary } from "@/components/dashboard/create-notebook-modal";
import { NotebookCard } from "@/components/dashboard/notebook-card";
import type {
  NotebookOption,
  ScheduledTaskSummary,
} from "@/components/dashboard/schedule-form-card";
import { describeCron } from "@/lib/cron/cron-expr";
import { toBanglaDigits, type PlanCard, type PlanId } from "@/lib/billing/plans";
import { CHANGELOG_VERSION } from "@/lib/changelog";

const CreateNotebookModal = dynamic(
  () => import("@/components/dashboard/create-notebook-modal").then((m) => m.CreateNotebookModal),
  { ssr: false },
);
const DashboardAgentDrawer = dynamic(
  () => import("@/components/dashboard/dashboard-agent-drawer").then((m) => m.DashboardAgentDrawer),
  { ssr: false },
);
const UpgradeDialog = dynamic(
  () => import("@/components/dashboard/upgrade-dialog").then((m) => m.UpgradeDialog),
  { ssr: false },
);
const WhatsNewDialog = dynamic(
  () => import("@/components/dashboard/whats-new-dialog").then((m) => m.WhatsNewDialog),
  { ssr: false },
);
const ConfirmDialog = dynamic(
  () => import("@/components/dashboard/confirm-dialog").then((m) => m.ConfirmDialog),
  { ssr: false },
);

export interface TaskRunItem {
  id: string;
  taskId: string;
  status: string;
  generatedNotebookId: string | null;
  summary: string | null;
  error: string | null;
  startedAt: string | Date;
  finishedAt: string | Date | null;
}

interface DashboardUsage {
  aiActionsUsed: number;
  aiActionsLimit: number;
  aiPagesUsed: number;
  aiPagesLimit: number;
  schedulesLimit?: number | null;
  isPro: boolean;
  byo: boolean;
  plan: PlanId;
}

interface DashboardClientProps {
  user: {
    id: string;
    name: string;
    email: string;
    image: string | null;
    role: string;
    plan: string;
    planExpiresAt?: string | null;
    hasSavedProfile?: boolean;
    whatsNewSeenAt: string | null;
  };
  initialNotebooks: NotebookSummary[];
  initialTasks: ScheduledTaskSummary[];
  initialRuns: TaskRunItem[];
  usage: DashboardUsage;
  notebookQuota: { used: number; limit: number | null };
  plans: PlanCard[];
  bkashNumber: string;
}

interface ApiErrorBody {
  code: string | null;
  messageBn: string;
}

async function parseApiError(response: Response): Promise<ApiErrorBody> {
  try {
    const data: unknown = await response.json();
    if (typeof data === "object" && data !== null && "error" in data) {
      const error = (data as { error?: unknown }).error;
      if (typeof error === "object" && error !== null) {
        const record = error as Record<string, unknown>;
        return {
          code: typeof record.code === "string" ? record.code : null,
          messageBn:
            typeof record.messageBn === "string"
              ? record.messageBn
              : typeof record.message === "string"
                ? record.message
                : "অনুরোধটি ব্যর্থ হয়েছে।",
        };
      }
    }
  } catch {
    // fall through
  }
  return { code: null, messageBn: "অনুরোধটি ব্যর্থ হয়েছে।" };
}

function formatDateTime(value: string | Date | null): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function durationLabel(run: TaskRunItem): string {
  if (!run.finishedAt) return "running";
  const start = new Date(run.startedAt).getTime();
  const end = new Date(run.finishedAt).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return "—";
  const seconds = Math.max(0, Math.round((end - start) / 1000));
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

const STATUS_TONE: Record<string, string> = {
  success: "bg-success/15 text-success",
  active: "bg-success/15 text-success",
  failed: "bg-danger/15 text-danger",
  error: "bg-danger/15 text-danger",
  skipped: "bg-warning/15 text-warning",
  paused: "bg-paper-deep text-muted",
  running: "bg-ai-tint text-ai",
};

function StatusPill({ status }: { status: string }) {
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
        STATUS_TONE[status] ?? "bg-paper-deep text-muted"
      }`}
    >
      {status}
    </span>
  );
}

function UsageMeter({
  label,
  hint,
  used,
  limit,
  unlimited,
}: {
  label: string;
  hint?: string;
  used: number;
  limit: number | null;
  unlimited: boolean;
}) {
  const numericLimit = limit ?? 0;
  const percent =
    unlimited || numericLimit <= 0 ? 0 : Math.min(100, Math.round((used / numericLimit) * 100));
  const nearLimit = !unlimited && numericLimit > 0 && used >= numericLimit * 0.9;
  const remaining = !unlimited && numericLimit > 0 ? Math.max(0, numericLimit - used) : null;

  const subLabel = unlimited
    ? hint ?? "Unlimited"
    : numericLimit === 0
      ? "Pro plan"
      : `${remaining ?? 0} left`;

  return (
    <div className="min-w-0 rounded-[var(--radius-sm)] border border-line/70 bg-paper/50 px-2.5 py-2">
      <div className="flex items-baseline justify-between gap-1">
        <span className="truncate text-[11px] font-medium text-ink-soft">{label}</span>
        <span className="tnum shrink-0 text-xs font-semibold text-ink">
          {unlimited ? `${used} / ∞` : `${used}/${numericLimit}`}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={unlimited ? undefined : percent}
        className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-paper-deep"
      >
        <div
          className={`h-full rounded-full transition-[width] duration-300 ${
            nearLimit ? "bg-warning" : unlimited ? "bg-ai" : "bg-accent"
          }`}
          style={{ width: `${unlimited ? 100 : percent}%` }}
        />
      </div>
      <p className="tnum mt-1 truncate text-[10px] text-muted">{subLabel}</p>
    </div>
  );
}

export function DashboardClient({
  user,
  initialNotebooks,
  initialTasks,
  initialRuns,
  usage,
  notebookQuota,
  plans,
  bkashNumber,
}: DashboardClientProps) {
  const router = useRouter();
  const [notebooks, setNotebooks] = useState<NotebookSummary[]>(initialNotebooks);
  const [tasks, setTasks] = useState<ScheduledTaskSummary[]>(initialTasks);
  const [runs, setRuns] = useState<TaskRunItem[]>(initialRuns);
  const [search, setSearch] = useState("");
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [category, setCategory] = useState("all");
  const [activeTab, setActiveTab] = useState<"notebooks" | "schedules" | "history">("notebooks");
  const [createOpen, setCreateOpen] = useState(false);
  const [agentOpen, setAgentOpen] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [whatsNewOpen, setWhatsNewOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<NotebookSummary | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteTaskTarget, setDeleteTaskTarget] = useState<ScheduledTaskSummary | null>(null);
  const [taskActionId, setTaskActionId] = useState<string | null>(null);
  const [seenAt, setSeenAt] = useState<string | null>(user.whatsNewSeenAt);
  const avatarMenuRef = useRef<HTMLDivElement>(null);
  const avatarButtonRef = useRef<HTMLButtonElement>(null);
  const [greeting, setGreeting] = useState<string | null>(null);

  // Time-of-day greeting in Bangla. Computed after mount only — the server
  // clock and the visitor's clock are usually in different time zones, and a
  // server/client mismatch here would break hydration.
  useEffect(() => {
    router.prefetch("/login");
    const hour = new Date().getHours();
    setGreeting(
      hour < 5 ? "শুভ রাত" : hour < 12 ? "শুভ সকাল" : hour < 16 ? "শুভ অপরাহ্ন" : hour < 20 ? "শুভ সন্ধ্যা" : "শুভ রাত",
    );
  }, []);

  const hasUnseenWhatsNew = !(seenAt && seenAt >= CHANGELOG_VERSION);

  useEffect(() => {
    if (!avatarOpen) return;

    function onPointerDown(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (avatarMenuRef.current?.contains(target) || avatarButtonRef.current?.contains(target)) {
        return;
      }
      setAvatarOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setAvatarOpen(false);
        avatarButtonRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [avatarOpen]);

  const openUpgrade = useCallback((reason: string | null) => {
    setUpgradeReason(reason);
    setUpgradeOpen(true);
  }, []);

  const refreshNotebooks = useCallback(async () => {
    try {
      const response = await fetch("/api/notebooks");
      if (!response.ok) return;
      const data: unknown = await response.json();
      const rows =
        typeof data === "object" && data !== null && "notebooks" in data
          ? (data as { notebooks?: NotebookSummary[] }).notebooks
          : undefined;
      if (rows) setNotebooks(rows);
    } catch {
      // keep the current list
    }
  }, []);

  const refreshSchedules = useCallback(async () => {
    try {
      const response = await fetch("/api/schedules");
      if (!response.ok) return;
      const data: unknown = await response.json();
      if (typeof data !== "object" || data === null) return;
      const nextTasks = (data as { tasks?: ScheduledTaskSummary[] }).tasks;
      const nextRuns = (data as { runs?: TaskRunItem[] }).runs;
      if (nextTasks) setTasks(nextTasks);
      if (nextRuns) setRuns(nextRuns);
    } catch {
      // keep current lists
    }
  }, []);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return notebooks.filter((notebook) => {
      const matchesCategory = category === "all" || notebook.category === category;
      const matchesSearch =
        !query ||
        notebook.title.toLowerCase().includes(query) ||
        (notebook.description ?? "").toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [notebooks, category, search]);

  const notebookOptions: NotebookOption[] = useMemo(
    () => notebooks.map((notebook) => ({ id: notebook.id, title: notebook.title })),
    [notebooks],
  );

  const taskTitles = useMemo(() => {
    const map = new Map<string, string>();
    for (const task of tasks) map.set(task.id, task.title);
    return map;
  }, [tasks]);

  async function handleRename(id: string, title: string) {
    const response = await fetch(`/api/notebooks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    if (!response.ok) {
      const error = await parseApiError(response);
      toast.error(error.messageBn);
      return;
    }
    setNotebooks((previous) =>
      previous.map((notebook) => (notebook.id === id ? { ...notebook, title } : notebook)),
    );
    toast.success("নোটবুকের নাম আপডেট হয়েছে।");
  }

  async function handleDuplicate(id: string) {
    const response = await fetch(`/api/notebooks/${id}/duplicate`, { method: "POST" });
    if (!response.ok) {
      const error = await parseApiError(response);
      if (response.status === 402 && error.code) openUpgrade(error.code);
      toast.error(error.messageBn);
      return;
    }
    const data: unknown = await response.json();
    const notebook =
      typeof data === "object" && data !== null && "notebook" in data
        ? (data as { notebook?: NotebookSummary }).notebook
        : undefined;
    if (!notebook) {
      toast.error("নোটবুক ডুপ্লিকেট করা যায়নি।");
      return;
    }
    setNotebooks((previous) => [notebook, ...previous]);
    toast.success("নোটবুক ডুপ্লিকেট হয়েছে।");
  }

  async function confirmDeleteNotebook() {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      const response = await fetch(`/api/notebooks/${deleteTarget.id}`, { method: "DELETE" });
      if (!response.ok) {
        const error = await parseApiError(response);
        toast.error(error.messageBn);
        return;
      }
      setNotebooks((previous) => previous.filter((notebook) => notebook.id !== deleteTarget.id));
      toast.success("নোটবুক ডিলিট হয়েছে।");
      setDeleteTarget(null);
    } finally {
      setDeleteBusy(false);
    }
  }

  async function handleTaskAction(
    task: ScheduledTaskSummary,
    action: "pause" | "resume" | "run_now",
  ) {
    setTaskActionId(`${task.id}:${action}`);
    try {
      const response = await fetch("/api/schedules", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: task.id, action }),
      });
      if (!response.ok) {
        const error = await parseApiError(response);
        if (response.status === 402 && error.code) openUpgrade(error.code);
        toast.error(error.messageBn);
        return;
      }

      if (action === "run_now") {
        const data: unknown = await response.json();
        const run =
          typeof data === "object" && data !== null && "run" in data
            ? (data as { run?: { status?: string; error?: string | null } }).run
            : undefined;
        if (run?.status === "success") toast.success("শিডিউল এখনই রান হয়েছে — নোটবুক তৈরি হয়েছে!");
        else if (run?.status === "skipped") toast.warning(run.error ?? "রান স্কিপ হয়েছে (কোটা)।");
        else toast.error(run?.error ?? "শিডিউল রান করা যায়নি।");
      } else {
        setTasks((previous) =>
          previous.map((item) =>
            item.id === task.id ? { ...item, status: action === "pause" ? "paused" : "active" } : item,
          ),
        );
        toast.success(action === "pause" ? "শিডিউল বিরত করা হয়েছে।" : "শিডিউল চালু হয়েছে।");
      }

      // Refetch tasks, runs, and newly created notebooks cleanly.
      await Promise.all([
        refreshSchedules(),
        action === "run_now" ? refreshNotebooks() : Promise.resolve(),
      ]);
      router.refresh();
    } finally {
      setTaskActionId(null);
    }
  }

  async function confirmDeleteTask() {
    if (!deleteTaskTarget) return;
    const response = await fetch(`/api/schedules?id=${deleteTaskTarget.id}`, {
      method: "DELETE",
    });
    if (!response.ok) {
      const error = await parseApiError(response);
      toast.error(error.messageBn);
      return;
    }
    setTasks((previous) => previous.filter((task) => task.id !== deleteTaskTarget.id));
    setRuns((previous) => previous.filter((run) => run.taskId !== deleteTaskTarget.id));
    setDeleteTaskTarget(null);
    toast.success("শিডিউল ডিলিট হয়েছে।");
  }

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await authClient.signOut().catch(() => undefined);
    } finally {
      setAvatarOpen(false);
      router.replace("/login");
      router.refresh();
    }
  }

  const initials = user.name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const planLabel =
    usage.plan === "yearly" ? "Pro Yearly" : usage.plan === "monthly" ? "Pro Monthly" : "Free plan";
  const aiUnlimited = usage.byo;
  const aiPageUnlimited = usage.byo;
  const firstName = user.name.split(" ")[0] ?? user.name;

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 pt-safe backdrop-blur-md supports-[backdrop-filter]:bg-surface/80">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6">
          <BrandLogo href="/" />

          <div className="hidden flex-1 justify-center px-2 lg:flex">
            <div className="relative w-full max-w-md">
              <HugeiconsIcon
                icon={Search01Icon}
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={STRINGS.nav.searchPlaceholder}
                aria-label="Search notebooks"
                className="h-11 w-full rounded-[var(--radius-md)] border border-line bg-paper pl-9 pr-3 text-base text-ink placeholder:text-muted focus:border-accent focus:outline-none sm:text-sm"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setMobileSearchOpen((previous) => !previous)}
              aria-label="Toggle search"
              aria-expanded={mobileSearchOpen}
              className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-md)] border border-line bg-surface text-ink-soft hover:bg-paper-deep sm:h-9 sm:w-9 lg:hidden"
            >
              <HugeiconsIcon icon={Search01Icon} size={18} />
            </button>

            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="hidden h-9 items-center gap-1.5 rounded-[var(--radius-md)] bg-accent px-3.5 text-app-base font-medium text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:inline-flex"
            >
              <HugeiconsIcon icon={Add01Icon} size={17} />
              <span>{STRINGS.nav.createNotebook}</span>
            </button>

            <button
              type="button"
              onClick={() => setAgentOpen(true)}
              aria-label="Open AI Agent"
              className="inline-flex h-11 items-center gap-1.5 rounded-[var(--radius-md)] border border-ai/30 bg-ai-tint px-3 text-sm font-medium text-ai transition-colors hover:bg-ai-tint/70 sm:h-9"
            >
              <HugeiconsIcon icon={SparklesIcon} size={17} />
              <span className="hidden md:inline">AI Agent</span>
            </button>

            <ThemeToggle />

            <div className="relative">
              <button
                ref={avatarButtonRef}
                type="button"
                onClick={() => setAvatarOpen((previous) => !previous)}
                aria-label="User menu"
                aria-haspopup="menu"
                aria-expanded={avatarOpen}
                className="relative flex h-11 w-11 items-center justify-center rounded-full border border-line-strong bg-accent-tint text-xs font-semibold text-accent-ink focus-visible:outline-2 focus-visible:outline-accent sm:h-9 sm:w-9"
              >
                {initials}
                {hasUnseenWhatsNew ? (
                  <span
                    aria-label="New updates available"
                    className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-danger"
                  />
                ) : null}
              </button>

              {avatarOpen ? (
                <div
                  ref={avatarMenuRef}
                  role="menu"
                  aria-label="Account menu"
                  className="absolute right-0 top-12 z-40 w-56 rounded-[var(--radius-md)] border border-line bg-surface p-1.5 shadow-lift"
                >
                  <div className="border-b border-line px-2.5 py-2">
                    <p className="truncate text-xs font-semibold text-ink">{user.name}</p>
                    <p className="truncate text-[11px] text-muted">{user.email}</p>
                  </div>
                  <Link
                    href="/dashboard/settings"
                    role="menuitem"
                    onClick={() => setAvatarOpen(false)}
                    className="mt-1 flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-xs font-medium text-ink hover:bg-paper-deep"
                  >
                    <HugeiconsIcon icon={Settings02Icon} size={15} />
                    <span>Settings</span>
                  </Link>
                  <Link
                    href="/dashboard/billing"
                    role="menuitem"
                    onClick={() => setAvatarOpen(false)}
                    className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-xs font-medium text-ink hover:bg-paper-deep"
                  >
                    <HugeiconsIcon icon={SparklesIcon} size={15} />
                    <span>Pricing &amp; Billing</span>
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAvatarOpen(false);
                      setWhatsNewOpen(true);
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-xs font-medium text-ink hover:bg-paper-deep"
                  >
                    <span className="flex items-center gap-2">
                      <HugeiconsIcon icon={HistoryIcon} size={15} />
                      <span>What&apos;s New</span>
                    </span>
                    {hasUnseenWhatsNew ? (
                      <span className="h-2 w-2 rounded-full bg-danger" aria-hidden="true" />
                    ) : null}
                  </button>
                  {user.role === "admin" ? (
                    <Link
                      href="/admin"
                      role="menuitem"
                      onClick={() => setAvatarOpen(false)}
                      className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-xs font-medium text-ai hover:bg-ai-tint"
                    >
                      <span>Admin Console</span>
                    </Link>
                  ) : null}
                  <button
                    type="button"
                    role="menuitem"
                    disabled={signingOut}
                    onClick={handleSignOut}
                    className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-xs font-medium text-danger hover:bg-danger/10 disabled:opacity-60"
                  >
                    <HugeiconsIcon icon={Logout01Icon} size={15} />
                    <span>{signingOut ? "Signing out…" : "Sign out"}</span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {mobileSearchOpen ? (
          <div className="border-t border-line px-3 py-2 lg:hidden">
            <div className="relative">
              <HugeiconsIcon
                icon={Search01Icon}
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                type="search"
                autoFocus
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={STRINGS.nav.searchPlaceholder}
                aria-label="Search notebooks"
                className="h-11 w-full rounded-[var(--radius-md)] border border-line bg-paper pl-9 pr-3 text-base text-ink placeholder:text-muted focus:border-accent focus:outline-none sm:text-sm"
              />
            </div>
          </div>
        ) : null}
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-32 pt-4 sm:px-6 sm:pb-12 sm:pt-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <h1 className="text-app-3xl font-semibold tracking-tight sm:text-app-4xl" lang="bn">
              {greeting ? `${greeting}, ` : ""}
              {firstName}
            </h1>
            <p lang="bn" className="mt-1 text-sm text-ink-soft">
              {toBanglaDigits(notebooks.length)}টি নোটবুক ·{" "}
              {toBanglaDigits(tasks.filter((t) => t.status === "active").length)}টি সক্রিয় শিডিউল
              {user.planExpiresAt
                ? ` · মেয়াদ ${new Intl.DateTimeFormat("bn-BD", { timeZone: "Asia/Dhaka", dateStyle: "medium" }).format(new Date(user.planExpiresAt))}`
                : ""}
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  usage.isPro ? "bg-ai-tint text-ai" : "border border-line bg-surface text-muted"
                }`}
              >
                {planLabel}
              </span>
              <Link
                href="/dashboard/settings"
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors ${
                  user.hasSavedProfile
                    ? "border-ai/30 bg-ai-tint/50 text-ai hover:bg-ai-tint"
                    : "border-line bg-surface text-ink-soft hover:border-accent hover:text-ink"
                }`}
              >
                <HugeiconsIcon icon={Settings02Icon} size={12} />
                <span>{user.hasSavedProfile ? "Autofill profile ready" : "Set autofill profile"}</span>
              </Link>
              {usage.byo ? (
                <span className="rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-medium text-success">
                  CloudHike Unlimited
                </span>
              ) : null}
              {hasUnseenWhatsNew ? (
                <button
                  type="button"
                  onClick={() => setWhatsNewOpen(true)}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-ai-tint px-3 py-0.5 text-xs font-medium text-ai hover:opacity-90 sm:min-h-0"
                >
                  <HugeiconsIcon icon={SparklesIcon} size={12} />
                  What&apos;s new
                </button>
              ) : null}
            </div>
          </div>

          <section
            aria-label="Usage this month"
            className="w-full rounded-[var(--radius-lg)] border border-line bg-surface p-3.5 shadow-paper sm:p-4 lg:w-[460px] lg:shrink-0"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-ink">Usage &amp; limits this month</span>
              <button
                type="button"
                onClick={() =>
                  usage.isPro ? router.push("/dashboard/billing") : openUpgrade(null)
                }
                className="inline-flex min-h-[36px] items-center gap-1 px-1 text-xs font-semibold text-accent hover:underline sm:min-h-0"
              >
                <span>{usage.isPro ? "Manage plan" : "Upgrade"}</span>
                <HugeiconsIcon icon={ArrowRight01Icon} size={12} />
              </button>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <UsageMeter
                label="AI Actions"
                used={usage.aiActionsUsed}
                limit={usage.aiActionsLimit}
                unlimited={aiUnlimited}
              />
              <UsageMeter
                label="AI Pages"
                used={usage.aiPagesUsed}
                limit={usage.aiPagesLimit}
                unlimited={aiPageUnlimited}
              />
              <UsageMeter
                label="Notebooks"
                hint="Unlimited"
                used={notebooks.length}
                limit={notebookQuota.limit}
                unlimited={notebookQuota.limit === null}
              />
              <UsageMeter
                label="Schedules"
                hint="Unlimited"
                used={tasks.filter((t) => t.status === "active").length}
                limit={usage.schedulesLimit ?? (usage.isPro ? 10 : 0)}
                unlimited={usage.byo}
              />
            </div>
          </section>
        </div>

        <div className="mt-6 flex flex-col gap-3 border-b border-line pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label="Dashboard views"
            className="rail no-scrollbar -mx-1 flex gap-1 overflow-x-auto rounded-[var(--radius-lg)] border border-line bg-paper-deep/60 p-1 sm:mx-0 sm:w-auto"
          >
            {(
              [
                ["notebooks", STRINGS.tabs.notebooks],
                ["schedules", STRINGS.tabs.schedules],
                ["history", STRINGS.tabs.history],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={activeTab === key}
                onClick={() => setActiveTab(key)}
                className={`min-h-[40px] flex-1 whitespace-nowrap rounded-[var(--radius-md)] px-2.5 py-2 text-xs transition-all duration-150 sm:min-h-0 sm:flex-none sm:px-3.5 sm:py-1.5 sm:text-app-base ${
                  activeTab === key
                    ? "bg-surface font-semibold text-ink shadow-paper"
                    : "font-medium text-ink-soft hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {activeTab === "notebooks" ? (
            <div
              className="rail no-scrollbar -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0"
              role="group"
              aria-label="Filter by category"
            >
              {["all", "study", "project", "idea", "personal"].map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setCategory(option)}
                  aria-pressed={category === option}
                  className={`min-h-[40px] min-w-[44px] shrink-0 rounded-full px-3.5 py-2 text-xs font-medium capitalize transition-colors sm:min-h-0 ${
                    category === option
                      ? "bg-ink text-paper"
                      : "border border-line bg-surface text-ink-soft hover:bg-paper-deep"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/dashboard/schedules"
                className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
              >
                Manage schedules
                <HugeiconsIcon icon={ArrowRight01Icon} size={13} />
              </Link>
              <button
                type="button"
                onClick={() => setAgentOpen(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-md)] bg-ai-tint px-2.5 text-xs font-medium text-ai hover:opacity-90"
              >
                <HugeiconsIcon icon={SparklesIcon} size={14} />
                New schedule
              </button>
            </div>
          )}
        </div>

        {activeTab === "notebooks" ? (
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="flex min-h-[150px] flex-col items-center justify-center gap-1.5 rounded-[var(--radius-lg)] border-2 border-dashed border-line-strong bg-paper-deep/50 p-5 text-center transition-colors hover:border-accent hover:bg-accent-tint/30 focus-visible:outline-2 focus-visible:outline-accent sm:min-h-[200px] sm:gap-2 sm:p-6"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-tint text-accent">
                <HugeiconsIcon icon={Add01Icon} size={22} />
              </span>
              <span className="text-sm font-semibold text-ink">Add new notebook</span>
              <span lang="bn" className="text-xs leading-relaxed text-muted">
                {STRINGS.nav.createNotebookBn}
              </span>
            </button>

            {notebooks.length === 0 ? (
              <div className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-[var(--radius-lg)] border border-line bg-surface p-6 text-center sm:col-span-2 xl:col-span-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-ai-tint text-ai">
                  <HugeiconsIcon icon={SparklesIcon} size={20} />
                </span>
                <p className="text-sm font-semibold text-ink">Your shelf is empty</p>
                <p lang="bn" className="max-w-sm text-xs leading-relaxed text-ink-soft">
                  প্রথম নোটবুক তৈরি করুন — কভার ও টেমপ্লেট বেছে নিন, অথবা AI এজেন্টকে দিয়ে শুরু করুন।
                </p>
                <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCreateOpen(true)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] bg-accent px-3 text-xs font-medium text-white"
                  >
                    <HugeiconsIcon icon={Add01Icon} size={15} />
                    Create notebook
                  </button>
                  <button
                    type="button"
                    onClick={() => setAgentOpen(true)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-line px-3 text-xs font-medium text-ink-soft hover:bg-paper-deep"
                  >
                    <HugeiconsIcon icon={SparklesIcon} size={15} />
                    Ask AI agent
                  </button>
                </div>
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-[var(--radius-lg)] border border-line bg-surface p-6 text-center sm:col-span-2 xl:col-span-3">
                <HugeiconsIcon icon={Search01Icon} size={22} className="text-muted" />
                <p className="text-sm font-semibold text-ink">No notebooks match</p>
                <p lang="bn" className="text-xs text-muted">
                  সার্চ বা ক্যাটাগরি ফিল্টার পরিবর্তন করে দেখুন।
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setCategory("all");
                  }}
                  className="mt-1 rounded-[var(--radius-md)] border border-line px-3 py-1.5 text-xs font-medium text-ink-soft hover:bg-paper-deep"
                >
                  Clear filters
                </button>
              </div>
            ) : null}

            {filtered.map((notebook) => (
              <NotebookCard
                key={notebook.id}
                notebook={notebook}
                onRename={handleRename}
                onDuplicate={handleDuplicate}
                onRequestDelete={setDeleteTarget}
                onShare={(id) => router.push(`/notebook/${id}?share=1`)}
              />
            ))}
          </div>
        ) : null}

        {activeTab === "schedules" ? (
          <div className="mt-6 space-y-3">
            {tasks.length === 0 ? (
              <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-8 text-center">
                <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-ai-tint text-ai">
                  <HugeiconsIcon icon={Calendar03Icon} size={20} />
                </span>
                <p className="mt-2 text-base font-semibold text-ink">No scheduled tasks yet</p>
                <p lang="bn" className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-ink-soft">
                  AI এজেন্টকে বলুন কী রিসার্চ করতে হবে — যেমন প্রতিদিন সকাল ৮টায় AI নিউজ ডাইজেস্ট।
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAgentOpen(true)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] bg-ai px-3 text-xs font-medium text-white"
                  >
                    <HugeiconsIcon icon={SparklesIcon} size={15} />
                    Ask AI agent
                  </button>
                  <Link
                    href="/dashboard/schedules"
                    className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-line px-3 text-xs font-medium text-ink-soft hover:bg-paper-deep"
                  >
                    Open schedules page
                  </Link>
                </div>
              </div>
            ) : (
              tasks.map((task) => (
                <div
                  key={task.id}
                  className="flex flex-col justify-between gap-3 rounded-[var(--radius-md)] border border-line bg-surface p-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-sm font-semibold text-ink">{task.title}</h3>
                      <StatusPill status={task.status} />
                      {task.lastStatus ? <StatusPill status={task.lastStatus} /> : null}
                    </div>
                    <p className="mt-1 line-clamp-1 text-xs text-muted">{task.prompt}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft">
                      <span className="inline-flex items-center gap-1">
                        <HugeiconsIcon icon={Time04Icon} size={12} />
                        {describeCron(task.cron, task.timezone)}
                      </span>
                      <span>Next: {formatDateTime(task.nextRunAt)}</span>
                      <span>Last: {formatDateTime(task.lastRunAt)}</span>
                    </p>
                    {task.lastError ? (
                      <p className="mt-1 text-xs text-danger">Last error: {task.lastError}</p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleTaskAction(task, "run_now")}
                      disabled={taskActionId !== null}
                      className="inline-flex h-10 items-center gap-1 rounded-[var(--radius-sm)] bg-ai-tint px-3 text-xs font-medium text-ai disabled:opacity-60 sm:h-8 sm:px-2.5"
                    >
                      <HugeiconsIcon
                        icon={taskActionId === `${task.id}:run_now` ? RefreshIcon : PlayIcon}
                        size={13}
                        className={taskActionId === `${task.id}:run_now` ? "animate-spin" : ""}
                      />
                      {taskActionId === `${task.id}:run_now` ? "Running…" : "Run now"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleTaskAction(task, task.status === "active" ? "pause" : "resume")
                      }
                      disabled={taskActionId !== null}
                      className="inline-flex h-10 items-center gap-1 rounded-[var(--radius-sm)] border border-line px-3 text-xs font-medium text-ink-soft hover:bg-paper-deep disabled:opacity-60 sm:h-8 sm:px-2.5"
                    >
                      <HugeiconsIcon
                        icon={task.status === "active" ? PauseIcon : PlayIcon}
                        size={13}
                      />
                      {task.status === "active" ? "Pause" : "Resume"}
                    </button>
                    <Link
                      href="/dashboard/schedules"
                      className="inline-flex h-10 items-center gap-1 rounded-[var(--radius-sm)] border border-line px-3 text-xs font-medium text-ink-soft hover:bg-paper-deep sm:h-8 sm:px-2.5"
                    >
                      <HugeiconsIcon icon={Edit02Icon} size={13} />
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeleteTaskTarget(task)}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-sm)] text-danger hover:bg-danger/10 sm:h-8 sm:w-8"
                      aria-label={`Delete schedule ${task.title}`}
                    >
                      <HugeiconsIcon icon={Delete02Icon} size={15} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : null}

        {activeTab === "history" ? (
          <div className="mt-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-muted">
                Recent scheduled task runs and generated notebooks
              </p>
              <button
                type="button"
                onClick={() => void refreshSchedules()}
                className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-sm)] border border-line bg-surface px-2.5 text-xs font-medium text-ink-soft hover:bg-paper-deep sm:h-8"
              >
                <HugeiconsIcon icon={RefreshIcon} size={13} />
                Refresh
              </button>
            </div>
            {runs.length === 0 ? (
              <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-8 text-center">
                <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-ai-tint text-ai">
                  <HugeiconsIcon icon={HistoryIcon} size={20} />
                </span>
                <p className="mt-2 text-base font-semibold text-ink">No run history yet</p>
                <p lang="bn" className="mt-1 text-sm text-ink-soft">
                  শিডিউল করা AI টাস্ক রান হলে এখানে ফলাফল দেখা যাবে।
                </p>
              </div>
            ) : (
              runs.map((run) => {
                const taskTitle = taskTitles.get(run.taskId) ?? "Scheduled task";
                return (
                  <div
                    key={run.id}
                    className="flex flex-col justify-between gap-3 rounded-[var(--radius-md)] border border-line bg-surface p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-semibold text-ink">{taskTitle}</span>
                        <StatusPill status={run.status} />
                        <span className="text-xs text-muted">
                          {formatDateTime(run.startedAt)} · {durationLabel(run)}
                        </span>
                      </div>
                      <p className={`mt-1 line-clamp-2 text-xs ${run.error ? "text-danger" : "text-ink-soft"}`}>
                        {run.error ?? run.summary ?? (run.status === "running" ? "Running…" : "No summary")}
                      </p>
                    </div>
                    {run.generatedNotebookId ? (
                      <Link
                        href={`/notebook/${run.generatedNotebookId}`}
                        className="inline-flex h-10 shrink-0 items-center justify-center gap-1 self-start rounded-[var(--radius-sm)] bg-accent px-3 text-xs font-medium text-white sm:h-8 sm:self-auto"
                      >
                        Open notebook
                        <HugeiconsIcon icon={ArrowRight01Icon} size={13} />
                      </Link>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        ) : null}
      </main>

      <DashboardAgentDrawer
        open={agentOpen}
        onClose={() => setAgentOpen(false)}
        notebooks={notebookOptions}
        onNotebooksChanged={() => {
          void refreshNotebooks();
          router.refresh();
        }}
        onScheduleCreated={(task) => {
          setTasks((previous) => [task, ...previous]);
          setActiveTab("schedules");
          router.refresh();
        }}
        onLimitReached={(code) => openUpgrade(code)}
      />

      <CreateNotebookModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        quota={{
          used: notebooks.length,
          limit: notebookQuota.limit,
        }}
        onLimitReached={(code) => openUpgrade(code)}
        onCreated={(created) => {
          setNotebooks((previous) => [created, ...previous]);
          setCreateOpen(false);
          router.push(`/notebook/${created.id}`);
        }}
      />

      <UpgradeDialog
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        reason={upgradeReason}
        plans={plans}
        currentPlan={usage.plan}
        bkashNumber={bkashNumber}
      />

      <WhatsNewDialog
        open={whatsNewOpen}
        onClose={() => setWhatsNewOpen(false)}
        seenAt={seenAt}
        onSeen={(value) => setSeenAt(value)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title={deleteTarget ? `Delete “${deleteTarget.title}”?` : "Delete notebook?"}
        description="The notebook, its pages and drawings will be permanently deleted."
        descriptionBn="নোটবুক, এর সব পেজ ও ড্রয়িং স্থায়ীভাবে মুছে যাবে।"
        confirmLabel="Delete notebook"
        busy={deleteBusy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDeleteNotebook()}
      />

      <ConfirmDialog
        open={deleteTaskTarget !== null}
        title={deleteTaskTarget ? `Delete “${deleteTaskTarget.title}”?` : "Delete schedule?"}
        description="The schedule stops running and its run history is removed."
        descriptionBn="শিডিউল বন্ধ হবে এবং এর রান হিস্টোরি মুছে যাবে।"
        confirmLabel="Delete schedule"
        onCancel={() => setDeleteTaskTarget(null)}
        onConfirm={() => void confirmDeleteTask()}
      />

      {/* Phone-only primary action, clear of the tab bar and home indicator. */}
      <button
        type="button"
        onClick={() => setCreateOpen(true)}
        aria-label={STRINGS.nav.createNotebook}
        className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-30 inline-flex h-14 w-14 items-center justify-center rounded-full bg-accent text-white shadow-lift transition-transform duration-150 active:scale-95 sm:hidden"
      >
        <HugeiconsIcon icon={Add01Icon} size={24} strokeWidth={2} />
      </button>

      <MobileAppNav />
    </div>
  );
}

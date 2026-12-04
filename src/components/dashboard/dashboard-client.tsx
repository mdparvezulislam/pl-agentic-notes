"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  Logout01Icon,
  Search01Icon,
  Settings02Icon,
  SparklesIcon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { STRINGS } from "@/lib/i18n/strings";
import { ThemeToggle } from "@/components/common/theme-toggle";
import {
  CreateNotebookModal,
  type NotebookSummary,
} from "@/components/dashboard/create-notebook-modal";
import { NotebookCard } from "@/components/dashboard/notebook-card";
import {
  DashboardAgentDrawer,
  type ScheduledTaskItem,
} from "@/components/dashboard/dashboard-agent-drawer";

interface TaskRunItem {
  id: string;
  taskId: string;
  status: string;
  generatedNotebookId: string | null;
  summary: string | null;
  error: string | null;
  startedAt: string | Date;
}

interface DashboardClientProps {
  user: {
    id: string;
    name: string;
    email: string;
    image: string | null;
    role: string;
    plan: string;
    aiUsed: number;
    aiLimit: number;
  };
  initialNotebooks: NotebookSummary[];
  initialTasks: ScheduledTaskItem[];
  initialRuns: TaskRunItem[];
}

export function DashboardClient({
  user,
  initialNotebooks,
  initialTasks,
  initialRuns,
}: DashboardClientProps) {
  const router = useRouter();
  const [notebooks, setNotebooks] = useState<NotebookSummary[]>(initialNotebooks);
  const [tasks, setTasks] = useState<ScheduledTaskItem[]>(initialTasks);
  const [runs, setRuns] = useState<TaskRunItem[]>(initialRuns);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [activeTab, setActiveTab] = useState<"notebooks" | "schedules" | "history">("notebooks");
  const [createOpen, setCreateOpen] = useState(false);
  const [agentOpen, setAgentOpen] = useState(false);
  const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);

  const filtered = notebooks.filter((nb) => {
    const matchesCat = category === "all" || nb.category === category;
    const matchesSearch =
      !search.trim() || nb.title.toLowerCase().includes(search.trim().toLowerCase());
    return matchesCat && matchesSearch;
  });

  async function handleRename(id: string, title: string) {
    const res = await fetch(`/api/notebooks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    if (!res.ok) {
      toast.error("নাম পরিবর্তন করা যায়নি।");
      return;
    }
    setNotebooks((prev) => prev.map((n) => (n.id === id ? { ...n, title } : n)));
    toast.success("নোটবুকের নাম আপডেট হয়েছে।");
  }

  async function handleDuplicate(id: string) {
    const res = await fetch(`/api/notebooks/${id}/duplicate`, { method: "POST" });
    const data = (await res.json()) as { notebook?: NotebookSummary };
    if (!res.ok || !data.notebook) {
      toast.error("নোটবুক ডুপ্লিকেট করা যায়নি।");
      return;
    }
    setNotebooks((prev) => [data.notebook!, ...prev]);
    toast.success("নোটবুক ডুপ্লিকেট হয়েছে।");
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/notebooks/${id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("নোটবুক ডিলিট করা যায়নি।");
      return;
    }
    setNotebooks((prev) => prev.filter((n) => n.id !== id));
    toast.success("নোটবুক ডিলিট করা হয়েছে।");
  }

  async function handleSignOut() {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  const initials = user.name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-paper text-ink">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/dashboard" className="flex shrink-0 items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] bg-accent text-sm font-semibold text-white">
              PL
            </span>
            <span className="hidden text-base font-semibold tracking-tight sm:inline">
              {STRINGS.brandName}
            </span>
          </Link>

          <div className="flex flex-1 items-center justify-end gap-2 sm:gap-3">
            <div className="relative w-full max-w-xs">
              <HugeiconsIcon
                icon={Search01Icon}
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={STRINGS.nav.searchPlaceholder}
                aria-label="Search notebooks"
                className="h-10 w-full rounded-[var(--radius-md)] border border-line bg-paper pl-9 pr-3 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setAgentOpen(true)}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[var(--radius-md)] bg-ai px-3 text-sm font-medium text-white hover:opacity-95"
            >
              <HugeiconsIcon icon={SparklesIcon} size={16} />
              <span className="hidden md:inline">AI Scheduler</span>
            </button>

            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[var(--radius-md)] bg-accent px-3.5 text-sm font-medium text-white hover:opacity-95"
            >
              <HugeiconsIcon icon={Add01Icon} size={18} />
              <span className="hidden sm:inline">{STRINGS.nav.createNotebook}</span>
            </button>

            <ThemeToggle />

            <div className="relative">
              <button
                type="button"
                onClick={() => setAvatarMenuOpen((prev) => !prev)}
                aria-label="User menu"
                aria-expanded={avatarMenuOpen}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-line-strong bg-accent-tint text-xs font-semibold text-accent-ink"
              >
                {initials}
              </button>

              {avatarMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-12 z-40 w-52 rounded-[var(--radius-md)] border border-line bg-surface p-1.5 shadow-lift"
                >
                  <div className="border-b border-line px-2.5 py-2">
                    <p className="truncate text-xs font-semibold text-ink">{user.name}</p>
                    <p className="truncate text-[11px] text-muted">{user.email}</p>
                  </div>
                  <Link
                    href="/dashboard/settings"
                    role="menuitem"
                    onClick={() => setAvatarMenuOpen(false)}
                    className="mt-1 flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-xs font-medium text-ink hover:bg-paper-deep"
                  >
                    <HugeiconsIcon icon={Settings02Icon} size={15} />
                    <span>Settings</span>
                  </Link>
                  <Link
                    href="/dashboard/billing"
                    role="menuitem"
                    onClick={() => setAvatarMenuOpen(false)}
                    className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-xs font-medium text-ink hover:bg-paper-deep"
                  >
                    <HugeiconsIcon icon={SparklesIcon} size={15} />
                    <span>Pricing &amp; Billing</span>
                  </Link>
                  {user.role === "admin" && (
                    <Link
                      href="/admin/payments"
                      role="menuitem"
                      onClick={() => setAvatarMenuOpen(false)}
                      className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-xs font-medium text-ai hover:bg-ai-tint"
                    >
                      <span>Admin Payments</span>
                    </Link>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleSignOut}
                    className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-xs font-medium text-danger hover:bg-danger/10"
                  >
                    <HugeiconsIcon icon={Logout01Icon} size={15} />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {/* Greeting + Usage Pill */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Welcome back, {user.name}
            </h1>
            <p lang="bn" className="mt-1 text-sm text-ink-soft">
              আপনার {notebooks.length}টি নোটবুক · {user.plan === "free" ? "Freemium Plan" : "Pro Plan"} ·{" "}
              {user.aiUsed}/{user.aiLimit} AI ব্যবহার (এই মাসে)
            </p>
          </div>
        </div>

        {/* Dashboard Tabs */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
          <div className="flex gap-2">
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
                onClick={() => setActiveTab(key)}
                className={`rounded-[var(--radius-md)] px-3.5 py-2 text-sm font-medium transition-colors ${
                  activeTab === key
                    ? "bg-accent-tint text-accent-ink"
                    : "text-ink-soft hover:bg-paper-deep"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {activeTab === "notebooks" && (
            <div className="flex flex-wrap gap-1.5">
              {["all", "study", "project", "idea", "personal"].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-full px-3 py-1 text-xs font-medium capitalize transition-colors ${
                    category === cat
                      ? "bg-ink text-paper"
                      : "border border-line bg-surface text-ink-soft hover:bg-paper-deep"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Tab Body */}
        {activeTab === "notebooks" && (
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {/* Add New Notebook Placeholder Card */}
            <button
              type="button"
              onClick={() => setAgentOpen(true)}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[var(--radius-md)] bg-ai px-3 text-sm font-medium text-white hover:opacity-95"
            >
              <HugeiconsIcon icon={SparklesIcon} size={16} />
              <span className="hidden md:inline">AI Scheduler</span>
            </button>

            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-[var(--radius-lg)] border-2 border-dashed border-line-strong bg-paper-deep/50 p-6 text-center transition-colors hover:border-accent hover:bg-accent-tint/30"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-tint text-accent">
                <HugeiconsIcon icon={Add01Icon} size={22} />
              </span>
              <span className="text-sm font-semibold text-ink">Add New Notebook</span>
              <span lang="bn" className="text-xs text-muted">
                {STRINGS.nav.createNotebookBn}
              </span>
            </button>

            {filtered.map((nb) => (
              <NotebookCard
                key={nb.id}
                notebook={nb}
                onRename={handleRename}
                onDuplicate={handleDuplicate}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}

        {activeTab === "schedules" && (
          <div className="mt-6 space-y-3">
            {tasks.length === 0 ? (
              <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-8 text-center">
                <p className="text-base font-semibold text-ink">No Scheduled Tasks Yet</p>
                <p lang="bn" className="mt-1 text-sm text-ink-soft">
                  উপরের AI Scheduler বাটনে ক্লিক করে অটোমেটেড ডেইলি রিসার্চ সেট করুন।
                </p>
              </div>
            ) : (
              tasks.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-col justify-between gap-3 rounded-[var(--radius-md)] border border-line bg-surface p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-ink">{t.title}</h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${
                          t.status === "active"
                            ? "bg-success/15 text-success"
                            : "bg-paper-deep text-muted"
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-1 text-xs text-muted">{t.prompt}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await fetch("/api/schedules", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ id: t.id, action: "run_now" }),
                        });
                        if (res.ok) {
                          toast.success("টাস্ক সম্পন্ন হয়েছে!");
                          const list = await fetch("/api/schedules").then((r) => r.json());
                          setRuns(list.runs ?? runs);
                        } else {
                          toast.error("টাস্ক রান করা যায়নি।");
                        }
                      }}
                      className="rounded-[var(--radius-sm)] bg-ai-tint px-2.5 py-1 text-xs font-medium text-ai"
                    >
                      Run Now
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const action = t.status === "active" ? "pause" : "resume";
                        const res = await fetch("/api/schedules", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ id: t.id, action }),
                        });
                        if (res.ok) {
                          setTasks((prev) =>
                            prev.map((x) =>
                              x.id === t.id
                                ? { ...x, status: action === "pause" ? "paused" : "active" }
                                : x,
                            ),
                          );
                        }
                      }}
                      className="rounded-[var(--radius-sm)] border border-line px-2.5 py-1 text-xs font-medium text-ink"
                    >
                      {t.status === "active" ? "Pause" : "Resume"}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await fetch(`/api/schedules?id=${t.id}`, { method: "DELETE" });
                        if (res.ok) setTasks((prev) => prev.filter((x) => x.id !== t.id));
                      }}
                      className="rounded-[var(--radius-sm)] px-2.5 py-1 text-xs font-medium text-danger hover:bg-danger/10"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === "history" && (
          <div className="mt-6 space-y-3">
            {runs.length === 0 ? (
              <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-8 text-center">
                <p className="text-base font-semibold text-ink">No Run History Yet</p>
                <p lang="bn" className="mt-1 text-sm text-ink-soft">
                  শিডিউল করা AI টাস্কগুলো রান হলে এখানে ফলাফল দেখা যাবে।
                </p>
              </div>
            ) : (
              runs.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-line bg-surface p-4"
                >
                  <div className="min-w-0 flex-1">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${
                        r.status === "success"
                          ? "bg-success/15 text-success"
                          : r.status === "failed"
                            ? "bg-danger/15 text-danger"
                            : "bg-ai-tint text-ai"
                      }`}
                    >
                      {r.status}
                    </span>
                    <p className="mt-1 truncate text-xs text-ink-soft">
                      {r.summary ?? r.error ?? "Running..."}
                    </p>
                  </div>
                  {r.generatedNotebookId && (
                    <Link
                      href={`/notebook/${r.generatedNotebookId}`}
                      className="shrink-0 rounded-[var(--radius-sm)] bg-accent px-3 py-1.5 text-xs font-medium text-white"
                    >
                      Open Notebook
                    </Link>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </main>

      <DashboardAgentDrawer
        open={agentOpen}
        onClose={() => setAgentOpen(false)}
        onTaskCreated={(t) => {
          setTasks((prev) => [t, ...prev]);
          setActiveTab("schedules");
        }}
      />

      <CreateNotebookModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(created) => {
          setNotebooks((prev) => [created, ...prev]);
          setCreateOpen(false);
          router.push(`/notebook/${created.id}`);
        }}
      />
    </div>
  );
}

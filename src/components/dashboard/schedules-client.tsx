"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  Calendar03Icon,
  Clock01Icon,
  Delete02Icon,
  Edit02Icon,
  HistoryIcon,
  PauseIcon,
  PlayIcon,
  RefreshIcon,
  SparklesIcon,
  Ticket01Icon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { ModalShell, ModalHeader } from "@/components/dashboard/modal-shell";
import type {
  NotebookOption,
  ScheduledTaskSummary,
} from "@/components/dashboard/schedule-form-card";
import { describeCron, describeCronBn } from "@/lib/cron/cron-expr";
import type { PlanCard, PlanId } from "@/lib/billing/plans";

const ScheduleFormCard = dynamic(
  () => import("@/components/dashboard/schedule-form-card").then((m) => m.ScheduleFormCard),
  { ssr: false },
);
const ConfirmDialog = dynamic(
  () => import("@/components/dashboard/confirm-dialog").then((m) => m.ConfirmDialog),
  { ssr: false },
);
const UpgradeDialog = dynamic(
  () => import("@/components/dashboard/upgrade-dialog").then((m) => m.UpgradeDialog),
  { ssr: false },
);

interface RunItem {
  id: string;
  taskId: string;
  status: string;
  generatedNotebookId: string | null;
  summary: string | null;
  error: string | null;
  startedAt: string | Date;
  finishedAt: string | Date | null;
}

interface SchedulesClientProps {
  initialTasks: ScheduledTaskSummary[];
  initialRuns: RunItem[];
  notebooks: NotebookOption[];
  canSchedule: boolean;
  maxSchedules: number | null;
  plan: PlanId;
  plans: PlanCard[];
  bkashNumber: string;
}

function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function durationLabel(run: RunItem): string {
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

async function parseError(response: Response): Promise<string> {
  try {
    const data: unknown = await response.json();
    if (typeof data === "object" && data !== null && "error" in data) {
      const error = (data as { error?: unknown }).error;
      if (typeof error === "object" && error !== null) {
        const record = error as Record<string, unknown>;
        if (typeof record.messageBn === "string") return record.messageBn;
        if (typeof record.message === "string") return record.message;
      }
    }
  } catch {
    // fall through
  }
  return "অনুরোধটি ব্যর্থ হয়েছে।";
}

/** Schedules management page body: list, edit dialog, run now, history. */
export function SchedulesClient({
  initialTasks,
  initialRuns,
  notebooks,
  canSchedule,
  maxSchedules,
  plan,
  plans,
  bkashNumber,
}: SchedulesClientProps) {
  const router = useRouter();
  const [tasks, setTasks] = useState<ScheduledTaskSummary[]>(initialTasks);
  const [runs, setRuns] = useState<RunItem[]>(initialRuns);
  const [tab, setTab] = useState<"schedules" | "history">("schedules");
  const [createOpen, setCreateOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<ScheduledTaskSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ScheduledTaskSummary | null>(null);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<string | null>(null);

  const activeCount = tasks.filter((task) => task.status === "active").length;
  const taskTitles = useMemo(() => {
    const map = new Map<string, string>();
    for (const task of tasks) map.set(task.id, task.title);
    return map;
  }, [tasks]);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/schedules");
      if (!response.ok) return;
      const data: unknown = await response.json();
      if (typeof data !== "object" || data === null) return;
      const nextTasks = (data as { tasks?: ScheduledTaskSummary[] }).tasks;
      const nextRuns = (data as { runs?: RunItem[] }).runs;
      if (nextTasks) setTasks(nextTasks);
      if (nextRuns) setRuns(nextRuns);
    } catch {
      // keep current data
    }
  }, []);

  useEffect(() => {
    // Deep-link to history from the dashboard "Run history" tab.
    const params = new URLSearchParams(window.location.search);
    if (params.get("tab") === "history") setTab("history");
  }, []);

  function openCreate() {
    if (!canSchedule) {
      setUpgradeReason("SCHEDULE_LIMIT");
      setUpgradeOpen(true);
      return;
    }
    setCreateOpen(true);
  }

  async function handleAction(task: ScheduledTaskSummary, action: "pause" | "resume" | "run_now") {
    setBusyTaskId(`${task.id}:${action}`);
    try {
      const response = await fetch("/api/schedules", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: task.id, action }),
      });
      if (!response.ok) {
        const message = await parseError(response);
        toast.error(message);
        return;
      }
      if (action === "run_now") {
        const data: unknown = await response.json();
        const run =
          typeof data === "object" && data !== null && "run" in data
            ? (data as { run?: { status?: string; error?: string | null } }).run
            : undefined;
        if (run?.status === "success") toast.success("শিডিউল এখনই রান হয়েছে!");
        else if (run?.status === "skipped") toast.warning(run.error ?? "রান স্কিপ হয়েছে (কোটা)।");
        else toast.error(run?.error ?? "শিডিউল রান করা যায়নি।");
      } else {
        toast.success(action === "pause" ? "শিডিউল বিরত হয়েছে।" : "শিডিউল চালু হয়েছে।");
      }
      await refresh();
      router.refresh();
    } finally {
      setBusyTaskId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const response = await fetch(`/api/schedules?id=${deleteTarget.id}`, { method: "DELETE" });
    if (!response.ok) {
      toast.error(await parseError(response));
      return;
    }
    setTasks((previous) => previous.filter((task) => task.id !== deleteTarget.id));
    setRuns((previous) => previous.filter((run) => run.taskId !== deleteTarget.id));
    setDeleteTarget(null);
    toast.success("শিডিউল ডিলিট হয়েছে।");
    router.refresh();
  }

  const editingDraft = editingTask
    ? {
        title: editingTask.title,
        prompt: editingTask.prompt,
        cron: editingTask.cron,
        timezone: editingTask.timezone,
        createNewNotebook: editingTask.createNewNotebook,
        targetNotebookId: editingTask.targetNotebookId,
        browserEnabled: editingTask.browserEnabled,
        language:
          editingTask.language === "bn" || editingTask.language === "en"
            ? (editingTask.language as "bn" | "en")
            : ("mixed" as const),
      }
    : undefined;

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-xs text-ink-soft">
            <HugeiconsIcon icon={Calendar03Icon} size={14} className="text-ai" />
            {activeCount} active
            {maxSchedules !== null ? ` / ${maxSchedules}` : " / unlimited"}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-xs text-ink-soft">
            <HugeiconsIcon icon={Clock01Icon} size={14} className="text-muted" />
            Next:{" "}
            {formatDateTime(
              tasks
                .filter((task) => task.status === "active" && task.nextRunAt)
                .sort(
                  (a, b) =>
                    new Date(a.nextRunAt ?? 0).getTime() - new Date(b.nextRunAt ?? 0).getTime(),
                )[0]?.nextRunAt ?? null,
            )}
          </span>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[var(--radius-md)] bg-ai px-4 text-sm font-medium text-white transition-opacity hover:opacity-95"
        >
          <HugeiconsIcon icon={Add01Icon} size={17} />
          Create schedule
        </button>
      </div>

      <div className="flex items-center gap-1.5 border-b border-line pb-2" role="tablist" aria-label="Schedule views">
        {(
          [
            ["schedules", "Schedules", Calendar03Icon],
            ["history", "Run history", HistoryIcon],
          ] as const
        ).map(([key, label, icon]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-[var(--radius-md)] px-3 py-1.5 text-sm font-medium transition-colors sm:min-h-0 ${
              tab === key ? "bg-accent-tint text-accent-ink" : "text-ink-soft hover:bg-paper-deep"
            }`}
          >
            <HugeiconsIcon icon={icon} size={15} />
            {label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => void refresh()}
          className="ml-auto inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-md)] border border-line px-3 text-xs font-medium text-ink-soft hover:bg-paper-deep sm:h-8 sm:px-2.5"
          aria-label="Refresh schedules"
        >
          <HugeiconsIcon icon={RefreshIcon} size={13} />
          Refresh
        </button>
      </div>

      {tab === "schedules" ? (
        tasks.length === 0 ? (
          <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-8 text-center">
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-ai-tint text-ai">
              <HugeiconsIcon icon={SparklesIcon} size={20} />
            </span>
            <p className="mt-2 text-base font-semibold text-ink">No schedules yet</p>
            <p lang="bn" className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-ink-soft">
              প্রতিদিন বা সাপ্তাহিক AI রিসার্চ শিডিউল করুন — এজেন্ট নিজেই রিসার্চ করে নোটবুকে লিখবে।
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="mt-3 inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-md)] bg-ai px-4 text-sm font-medium text-white"
            >
              <HugeiconsIcon icon={Add01Icon} size={16} />
              Create your first schedule
            </button>
          </div>
        ) : (
          <ul className="space-y-3">
            {tasks.map((task) => (
              <li
                key={task.id}
                className="flex flex-col justify-between gap-3 rounded-[var(--radius-lg)] border border-line bg-surface p-4 shadow-paper sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-sm font-semibold text-ink">{task.title}</h3>
                    <StatusPill status={task.status} />
                    {task.lastStatus ? <StatusPill status={task.lastStatus} /> : null}
                  </div>
                  <p className="mt-1 line-clamp-1 text-xs text-muted">{task.prompt}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft">
                    <span className="inline-flex items-center gap-1">
                      <HugeiconsIcon icon={Clock01Icon} size={12} />
                      {describeCron(task.cron, task.timezone)}
                    </span>
                    <span>Next: {formatDateTime(task.nextRunAt)}</span>
                    <span>Last: {formatDateTime(task.lastRunAt)}</span>
                    <span className="capitalize">{task.language} output</span>
                  </p>
                  <p lang="bn" className="text-xs leading-relaxed text-muted">
                    {describeCronBn(task.cron, task.timezone)}
                  </p>
                  {task.lastError ? (
                    <p className="mt-1 text-xs text-danger">Last error: {task.lastError}</p>
                  ) : null}
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleAction(task, "run_now")}
                    disabled={busyTaskId !== null}
                    className="inline-flex h-10 items-center gap-1 rounded-[var(--radius-sm)] bg-ai-tint px-3 text-xs font-medium text-ai disabled:opacity-60 sm:h-8 sm:px-2.5"
                  >
                    <HugeiconsIcon
                      icon={busyTaskId === `${task.id}:run_now` ? RefreshIcon : PlayIcon}
                      size={13}
                      className={busyTaskId === `${task.id}:run_now` ? "animate-spin" : ""}
                    />
                    {busyTaskId === `${task.id}:run_now` ? "Running…" : "Run now"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleAction(task, task.status === "active" ? "pause" : "resume")}
                    disabled={busyTaskId !== null}
                    className="inline-flex h-10 items-center gap-1 rounded-[var(--radius-sm)] border border-line px-3 text-xs font-medium text-ink-soft hover:bg-paper-deep disabled:opacity-60 sm:h-8 sm:px-2.5"
                  >
                    <HugeiconsIcon icon={task.status === "active" ? PauseIcon : PlayIcon} size={13} />
                    {task.status === "active" ? "Pause" : "Resume"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingTask(task)}
                    className="inline-flex h-10 items-center gap-1 rounded-[var(--radius-sm)] border border-line px-3 text-xs font-medium text-ink-soft hover:bg-paper-deep sm:h-8 sm:px-2.5"
                  >
                    <HugeiconsIcon icon={Edit02Icon} size={13} />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(task)}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-sm)] text-danger hover:bg-danger/10 sm:h-8 sm:w-8"
                    aria-label={`Delete schedule ${task.title}`}
                  >
                    <HugeiconsIcon icon={Delete02Icon} size={15} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )
      ) : runs.length === 0 ? (
        <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-8 text-center">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-ai-tint text-ai">
            <HugeiconsIcon icon={HistoryIcon} size={20} />
          </span>
          <p className="mt-2 text-base font-semibold text-ink">No runs yet</p>
          <p lang="bn" className="mt-1 text-sm text-ink-soft">
            শিডিউল রান হলে এখানে স্ট্যাটাস, সারাংশ ও তৈরি হওয়া নোটবুকের লিংক দেখা যাবে।
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {runs.map((run) => (
              <div
                key={run.id}
                className="space-y-2 rounded-[var(--radius-lg)] border border-line bg-surface p-4 shadow-paper"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-ink">
                    {taskTitles.get(run.taskId) ?? "Deleted schedule"}
                  </span>
                  <StatusPill status={run.status} />
                </div>
                <p className="text-xs text-muted">
                  {formatDateTime(run.startedAt)} · {durationLabel(run)}
                </p>
                <p className={`text-xs leading-relaxed ${run.error ? "text-danger" : "text-ink-soft"}`}>
                  {run.error ?? run.summary ?? (run.status === "running" ? "Running…" : "No summary")}
                </p>
                {run.generatedNotebookId ? (
                  <Link
                    href={`/notebook/${run.generatedNotebookId}`}
                    className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-[var(--radius-sm)] bg-accent px-3 text-xs font-medium text-white"
                  >
                    Open notebook
                    <HugeiconsIcon icon={Ticket01Icon} size={13} />
                  </Link>
                ) : null}
              </div>
            ))}
          </div>
          <div className="hidden overflow-x-auto rounded-[var(--radius-lg)] border border-line bg-surface md:block">
            <table className="w-full text-left text-xs">
              <caption className="sr-only">Scheduled task execution history</caption>
              <thead>
                <tr className="border-b border-line text-muted">
                  <th scope="col" className="px-4 py-3">Task</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3">Started</th>
                  <th scope="col" className="px-4 py-3">Duration</th>
                  <th scope="col" className="px-4 py-3">Summary / error</th>
                  <th scope="col" className="px-4 py-3">Notebook</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr key={run.id} className="border-b border-line/60 align-top">
                    <td className="max-w-[160px] truncate px-4 py-3 font-medium text-ink">
                      {taskTitles.get(run.taskId) ?? "Deleted schedule"}
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill status={run.status} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink-soft">
                      {formatDateTime(run.startedAt)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink-soft">
                      {durationLabel(run)}
                    </td>
                    <td className="max-w-[280px] px-4 py-3">
                      <p className={run.error ? "text-danger" : "text-ink-soft"}>
                        {run.error ?? run.summary ?? (run.status === "running" ? "Running…" : "—")}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      {run.generatedNotebookId ? (
                        <Link
                          href={`/notebook/${run.generatedNotebookId}`}
                          className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                        >
                          Open
                          <HugeiconsIcon icon={Ticket01Icon} size={12} />
                        </Link>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <ModalShell
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        labelledBy="create-schedule-title"
        widthClass="max-w-xl"
      >
        <ModalHeader
          id="create-schedule-title"
          title="Create schedule"
          titleBn="কী রিসার্চ, কতবার — ঠিক করে Confirm করুন"
        />
        <div className="flex-1 overflow-y-auto px-5 py-4">
          <ScheduleFormCard
            compact
            autoFocusTitle
            notebooks={notebooks}
            submitLabel="Create schedule"
            onCreated={(task) => {
              setTasks((previous) => [task, ...previous]);
              setCreateOpen(false);
              router.refresh();
            }}
            onCancel={() => setCreateOpen(false)}
            onLimit={(code) => {
              setCreateOpen(false);
              setUpgradeReason(code);
              setUpgradeOpen(true);
            }}
          />
        </div>
      </ModalShell>

      <ModalShell
        open={editingTask !== null}
        onClose={() => setEditingTask(null)}
        labelledBy="edit-schedule-title"
        widthClass="max-w-xl"
      >
        <ModalHeader
          id="edit-schedule-title"
          title="Edit schedule"
          titleBn="শিডিউলের সময়, প্রম্পট ও টার্গেট পরিবর্তন করুন"
        />
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {editingTask ? (
            <ScheduleFormCard
              key={editingTask.id}
              compact
              autoFocusTitle
              editingTaskId={editingTask.id}
              initial={editingDraft}
              notebooks={notebooks}
              submitLabel="Save changes"
              onCreated={(task) => {
                setTasks((previous) =>
                  previous.map((item) => (item.id === task.id ? task : item)),
                );
                setEditingTask(null);
                void refresh();
                router.refresh();
              }}
              onCancel={() => setEditingTask(null)}
            />
          ) : null}
        </div>
      </ModalShell>

      <ConfirmDialog
        open={deleteTarget !== null}
        title={deleteTarget ? `Delete “${deleteTarget.title}”?` : "Delete schedule?"}
        description="The schedule stops running, the CloudHike job is removed and its run history is deleted."
        descriptionBn="শিডিউল বন্ধ হবে, CloudHike জব রিমুভ হবে এবং এর রান হিস্টোরি মুছে যাবে।"
        confirmLabel="Delete schedule"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />

      <UpgradeDialog
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        reason={upgradeReason}
        plans={plans}
        currentPlan={plan}
        bkashNumber={bkashNumber}
      />
    </div>
  );
}

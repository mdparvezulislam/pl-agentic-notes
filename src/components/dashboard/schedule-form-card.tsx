"use client";

import { useMemo, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Calendar03Icon,
  Loading03Icon,
  SparklesIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import {
  CRON_PRESETS,
  SCHEDULE_TIMEZONES,
  describeCron,
  describeCronBn,
  isValidCron,
  isValidTimeZone,
  nextRunAt,
} from "@/lib/cron/cron-expr";

export type ScheduleLanguage = "bn" | "en" | "mixed";

export interface NotebookOption {
  id: string;
  title: string;
}

export interface ScheduleDraft {
  title: string;
  prompt: string;
  cron: string;
  timezone: string;
  createNewNotebook: boolean;
  targetNotebookId: string | null;
  browserEnabled: boolean;
  language: ScheduleLanguage;
}

export interface ScheduledTaskSummary {
  id: string;
  title: string;
  prompt: string;
  cron: string;
  timezone: string;
  language: string;
  status: string;
  createNewNotebook: boolean;
  targetNotebookId: string | null;
  browserEnabled: boolean;
  nextRunAt: string | Date | null;
  lastRunAt: string | Date | null;
  lastStatus?: string | null;
  lastError?: string | null;
  createdAt?: string | Date;
}

export const EMPTY_SCHEDULE_DRAFT: ScheduleDraft = {
  title: "",
  prompt: "",
  cron: "0 8 * * *",
  timezone: "Asia/Dhaka",
  createNewNotebook: true,
  targetNotebookId: null,
  browserEnabled: true,
  language: "mixed",
};

function formatRunDate(value: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(value);
}

interface ScheduleFormCardProps {
  initial?: Partial<ScheduleDraft>;
  notebooks: NotebookOption[];
  submitLabel?: string;
  onCreated: (task: ScheduledTaskSummary) => void;
  onCancel?: () => void;
  onLimit?: (code: string) => void;
  compact?: boolean;
  /** When set, the form updates this schedule via PATCH instead of creating. */
  editingTaskId?: string;
  /** Focus the title field on mount (used inside dialogs). */
  autoFocusTitle?: boolean;
}

/** Editable schedule form used inline by the AI drawer and as a modal on /dashboard/schedules. */
export function ScheduleFormCard({
  initial,
  notebooks,
  submitLabel = "Confirm schedule",
  onCreated,
  onCancel,
  onLimit,
  compact = false,
  editingTaskId,
  autoFocusTitle = false,
}: ScheduleFormCardProps) {
  const [draft, setDraft] = useState<ScheduleDraft>({
    ...EMPTY_SCHEDULE_DRAFT,
    ...initial,
    targetNotebookId:
      initial?.targetNotebookId ??
      (!initial?.createNewNotebook ? notebooks[0]?.id ?? null : null),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [useCustomCron, setUseCustomCron] = useState(
    !CRON_PRESETS.some((preset) => preset.cron === (initial?.cron ?? EMPTY_SCHEDULE_DRAFT.cron)),
  );

  const cronValid = isValidCron(draft.cron);
  const timezoneValid = isValidTimeZone(draft.timezone);
  const preview = useMemo(() => {
    if (!cronValid || !timezoneValid) return null;
    const next = nextRunAt(draft.cron, draft.timezone);
    return next ? formatRunDate(next, draft.timezone) : null;
  }, [cronValid, timezoneValid, draft.cron, draft.timezone]);

  function update<K extends keyof ScheduleDraft>(key: K, value: ScheduleDraft[K]) {
    setDraft((previous) => ({ ...previous, [key]: value }));
    setError(null);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    if (!draft.title.trim()) {
      setError("টাস্কের একটি নাম দিন।");
      return;
    }
    if (draft.prompt.trim().length < 3) {
      setError("কী রিসার্চ করতে হবে তা অন্তত এক বাক্যে লিখুন।");
      return;
    }
    if (!cronValid) {
      setError("Cron এক্সপ্রেশন সঠিক নয় (যেমন: 0 8 * * *).");
      return;
    }
    if (!draft.createNewNotebook && !draft.targetNotebookId) {
      setError("কোন নোটবুকে লিখবে তা বেছে নিন।");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const payload = {
        title: draft.title.trim(),
        prompt: draft.prompt.trim(),
        cron: draft.cron.trim(),
        timezone: draft.timezone,
        createNewNotebook: draft.createNewNotebook,
        targetNotebookId: draft.createNewNotebook ? null : draft.targetNotebookId,
        browserEnabled: draft.browserEnabled,
        language: draft.language,
      };
      const response = await fetch("/api/schedules", {
        method: editingTaskId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editingTaskId ? { id: editingTaskId, action: "update", data: payload } : payload,
        ),
      });

      const data: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const errorRecord =
          typeof data === "object" && data !== null && "error" in data
            ? (data as { error?: unknown }).error
            : null;
        const record =
          typeof errorRecord === "object" && errorRecord !== null
            ? (errorRecord as Record<string, unknown>)
            : {};
        const code = typeof record.code === "string" ? record.code : null;
        const message =
          typeof record.messageBn === "string"
            ? record.messageBn
            : typeof record.message === "string"
              ? record.message
              : "শিডিউল তৈরি করা যায়নি।";

        if (response.status === 402 && onLimit && code) {
          onLimit(code);
        }
        setError(message);
        return;
      }

      const task =
        typeof data === "object" && data !== null && "task" in data
          ? (data as { task?: ScheduledTaskSummary }).task
          : undefined;
      if (!task) {
        setError("সার্ভার থেকে অপ্রত্যাশিত উত্তর এসেছে।");
        return;
      }

      toast.success(editingTaskId ? "শিডিউল আপডেট হয়েছে!" : "অটোমেটেড AI টাস্ক শিডিউল হয়েছে!");
      onCreated(task);
    } catch {
      setError("নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করুন।");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`space-y-3 ${compact ? "" : "rounded-[var(--radius-lg)] border border-line bg-surface p-4"}`}
      aria-label="Schedule an automated research task"
    >
      <div className="flex items-center gap-2">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-ai-tint text-ai">
          <HugeiconsIcon icon={SparklesIcon} size={16} />
        </span>
        <div>
          <h3 className="text-sm font-semibold text-ink">Scheduled research task</h3>
          <p lang="bn" className="text-[11px] leading-relaxed text-muted">
            নির্ধারিত সময়ে এজেন্ট নিজে রিসার্চ করে নোটবুকে লিখবে।
          </p>
        </div>
      </div>

      <div>
        <label htmlFor="schedule-title" className="block text-xs font-medium text-ink">
          Task title
        </label>
        <input
          id="schedule-title"
          type="text"
          {...(autoFocusTitle ? { "data-autofocus": true } : {})}
          value={draft.title}
          onChange={(event) => update("title", event.target.value)}
          placeholder="Daily AI & study digest"
          maxLength={120}
          className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-line-strong bg-paper px-3 text-sm text-ink placeholder:text-muted focus:border-ai focus:outline-none"
        />
      </div>

      <div>
        <label htmlFor="schedule-prompt" className="block text-xs font-medium text-ink">
          Research prompt
        </label>
        <textarea
          id="schedule-prompt"
          rows={compact ? 3 : 4}
          value={draft.prompt}
          onChange={(event) => update("prompt", event.target.value)}
          placeholder="Find today's top AI news and write a concise Bangla-English study note with sources."
          maxLength={2000}
          className="mt-1 w-full rounded-[var(--radius-md)] border border-line-strong bg-paper p-3 text-sm text-ink placeholder:text-muted focus:border-ai focus:outline-none"
        />
      </div>

      <div>
        <span className="block text-xs font-medium text-ink">Cadence</span>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {CRON_PRESETS.map((preset) => {
            const active = !useCustomCron && draft.cron === preset.cron;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setUseCustomCron(false);
                  update("cron", preset.cron);
                }}
                aria-pressed={active}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? "bg-ai text-white"
                    : "border border-line bg-paper text-ink-soft hover:bg-paper-deep"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setUseCustomCron(true)}
            aria-pressed={useCustomCron}
            className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
              useCustomCron
                ? "bg-ai text-white"
                : "border border-line bg-paper text-ink-soft hover:bg-paper-deep"
            }`}
          >
            Custom cron
          </button>
        </div>

        {useCustomCron ? (
          <div className="mt-2">
            <label htmlFor="schedule-cron" className="block text-[11px] text-muted">
              Cron (minute hour day month weekday)
            </label>
            <input
              id="schedule-cron"
              type="text"
              value={draft.cron}
              onChange={(event) => update("cron", event.target.value)}
              placeholder="0 8 * * *"
              aria-invalid={!cronValid}
              className={`mt-1 h-9 w-full max-w-xs rounded-[var(--radius-md)] border bg-paper px-3 font-mono text-xs text-ink focus:outline-none ${
                cronValid ? "border-line-strong focus:border-ai" : "border-danger"
              }`}
            />
          </div>
        ) : null}

        <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-ink-soft">
          <HugeiconsIcon icon={Calendar03Icon} size={13} className="text-ai" />
          <span>
            {cronValid ? describeCron(draft.cron, draft.timezone) : "Invalid cron expression"}
          </span>
        </p>
        <p lang="bn" className="text-[11px] leading-relaxed text-muted">
          {cronValid ? describeCronBn(draft.cron, draft.timezone) : "Cron এক্সপ্রেশন যাচাই করুন।"}
          {preview ? ` · Next: ${preview}` : ""}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div>
          <label htmlFor="schedule-timezone" className="block text-xs font-medium text-ink">
            Timezone
          </label>
          <select
            id="schedule-timezone"
            value={draft.timezone}
            onChange={(event) => update("timezone", event.target.value)}
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-line-strong bg-paper px-2.5 text-xs text-ink focus:border-ai focus:outline-none"
          >
            {SCHEDULE_TIMEZONES.map((zone) => (
              <option key={zone} value={zone}>
                {zone}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="schedule-language" className="block text-xs font-medium text-ink">
            Output language
          </label>
          <select
            id="schedule-language"
            value={draft.language}
            onChange={(event) => update("language", event.target.value as ScheduleLanguage)}
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-line-strong bg-paper px-2.5 text-xs text-ink focus:border-ai focus:outline-none"
          >
            <option value="mixed">Bangla + English</option>
            <option value="bn">Bangla only</option>
            <option value="en">English only</option>
          </select>
        </div>
      </div>

      <div className="space-y-2 rounded-[var(--radius-md)] border border-line bg-paper p-3">
        <label className="flex items-start gap-2 text-xs text-ink">
          <input
            type="checkbox"
            checked={draft.createNewNotebook}
            onChange={(event) => update("createNewNotebook", event.target.checked)}
            className="mt-0.5 accent-[var(--ai)]"
          />
          <span>
            Create a new notebook for each run
            <span lang="bn" className="block text-[11px] text-muted">
              প্রতিবার নতুন নোটবুক তৈরি হবে
            </span>
          </span>
        </label>

        {!draft.createNewNotebook ? (
          <div>
            <label htmlFor="schedule-target" className="block text-[11px] font-medium text-ink">
              Target notebook
            </label>
            <select
              id="schedule-target"
              value={draft.targetNotebookId ?? ""}
              onChange={(event) => update("targetNotebookId", event.target.value || null)}
              className="mt-1 h-9 w-full rounded-[var(--radius-md)] border border-line-strong bg-surface px-2.5 text-xs text-ink focus:border-ai focus:outline-none"
            >
              <option value="">Select a notebook…</option>
              {notebooks.map((notebook) => (
                <option key={notebook.id} value={notebook.id}>
                  {notebook.title}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <label className="flex items-start gap-2 text-xs text-ink">
          <input
            type="checkbox"
            checked={draft.browserEnabled}
            onChange={(event) => update("browserEnabled", event.target.checked)}
            className="mt-0.5 accent-[var(--ai)]"
          />
          <span>
            Allow live web research
            <span lang="bn" className="block text-[11px] text-muted">
              সর্বশেষ তথ্যের জন্য ওয়েব রিসার্চ ব্যবহার করবে
            </span>
          </span>
        </label>
      </div>

      {error ? (
        <p role="alert" className="rounded-[var(--radius-md)] border border-danger/30 bg-danger/10 p-2.5 text-xs text-danger">
          {error}
        </p>
      ) : null}

      <div className="flex items-center justify-end gap-2">
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="h-10 rounded-[var(--radius-md)] border border-line px-4 text-sm font-medium text-ink-soft hover:bg-paper-deep"
          >
            Cancel
          </button>
        ) : null}
        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-md)] bg-ai px-4 text-sm font-medium text-white transition-opacity hover:opacity-95 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ai"
        >
          {saving ? (
            <HugeiconsIcon icon={Loading03Icon} size={16} className="animate-spin" />
          ) : (
            <HugeiconsIcon icon={Tick02Icon} size={16} />
          )}
          <span>{saving ? "Scheduling…" : submitLabel}</span>
        </button>
      </div>
    </form>
  );
}

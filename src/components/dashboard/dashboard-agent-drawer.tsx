"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, Calendar03Icon, SparklesIcon } from "@hugeicons/core-free-icons";
import { toast } from "sonner";

export interface ScheduledTaskItem {
  id: string;
  title: string;
  prompt: string;
  cron: string;
  language: string;
  status: string;
  lastRunAt: string | Date | null;
}

interface DashboardAgentDrawerProps {
  open: boolean;
  onClose: () => void;
  onTaskCreated: (task: ScheduledTaskItem) => void;
}

export function DashboardAgentDrawer({
  open,
  onClose,
  onTaskCreated,
}: DashboardAgentDrawerProps) {
  const [title, setTitle] = useState("Daily Tech & Study Digest");
  const [prompt, setPrompt] = useState(
    "Find today's top AI & software engineering trends and write a concise Bangla-English study note.",
  );
  const [cron, setCron] = useState("0 2 * * *"); // 8:00 AM Asia/Dhaka
  const [language, setLanguage] = useState<"mixed" | "bn" | "en">("mixed");
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  async function handleConfirmSchedule(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/schedules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, prompt, cron, language, browserEnabled: true }),
      });
      const data = (await res.json()) as {
        task?: ScheduledTaskItem;
        error?: { messageBn?: string };
      };
      if (!res.ok || !data.task) {
        toast.error(data.error?.messageBn ?? "শিডিউল তৈরি করা যায়নি।");
        return;
      }
      toast.success("অটোমেটেড AI টাস্ক শিডিউল হয়েছে!");
      onTaskCreated(data.task);
      onClose();
    } catch {
      toast.error("নেটওয়ার্ক সমস্যা হয়েছে।");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-line bg-surface shadow-lift"
      role="dialog"
      aria-modal="true"
      aria-label="Dashboard AI Scheduler"
    >
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] bg-ai-tint text-ai">
            <HugeiconsIcon icon={SparklesIcon} size={17} />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-ink">AI Task Scheduler</h2>
            <p lang="bn" className="text-[11px] text-muted">
              প্রতিদিন অটোমেটিক রিসার্চ ও নোট তৈরি করুন
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close scheduler drawer"
          className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep"
        >
          <HugeiconsIcon icon={Cancel01Icon} size={18} />
        </button>
      </div>

      {/* Generative UI Schedule Confirmation Card */}
      <form onSubmit={handleConfirmSchedule} className="flex-1 space-y-4 overflow-y-auto p-4">
        <div className="rounded-[var(--radius-md)] border border-ai/30 bg-ai-tint/30 p-3 text-xs text-ink">
          <div className="flex items-center gap-1.5 font-semibold text-ai">
            <HugeiconsIcon icon={Calendar03Icon} size={15} />
            <span>Schedule Configuration</span>
          </div>
          <p lang="bn" className="mt-1 text-ink-soft">
            নিচের তথ্যগুলো যাচাই করে Confirm করুন — নির্ধারিত সময়ে নতুন নোটবুক তৈরি হবে।
          </p>
        </div>

        <div>
          <label htmlFor="sched-title" className="block text-xs font-medium text-ink">
            Task Title
          </label>
          <input
            id="sched-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-line-strong bg-paper px-3 text-sm text-ink focus:border-ai focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="sched-prompt" className="block text-xs font-medium text-ink">
            Research / Note Prompt
          </label>
          <textarea
            id="sched-prompt"
            rows={4}
            required
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            className="mt-1 w-full rounded-[var(--radius-md)] border border-line-strong bg-paper p-3 text-sm text-ink focus:border-ai focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="sched-cron" className="block text-xs font-medium text-ink">
              Frequency (BST)
            </label>
            <select
              id="sched-cron"
              value={cron}
              onChange={(e) => setCron(e.target.value)}
              className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-line-strong bg-paper px-2.5 text-xs text-ink"
            >
              <option value="0 2 * * *">Daily 8:00 AM</option>
              <option value="0 14 * * *">Daily 8:00 PM</option>
              <option value="0 2 * * 1">Weekly Monday 8:00 AM</option>
              <option value="0 * * * *">Every Hour</option>
            </select>
          </div>
          <div>
            <label htmlFor="sched-lang" className="block text-xs font-medium text-ink">
              Output Language
            </label>
            <select
              id="sched-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value as "mixed" | "bn" | "en")}
              className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-line-strong bg-paper px-2.5 text-xs text-ink"
            >
              <option value="mixed">Bangla + English</option>
              <option value="bn">Bangla Only</option>
              <option value="en">English Only</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="h-10 w-full rounded-[var(--radius-md)] bg-ai text-sm font-medium text-white hover:opacity-95 disabled:opacity-60"
        >
          {saving ? "Scheduling..." : "Confirm Schedule"}
        </button>
      </form>
    </div>
  );
}

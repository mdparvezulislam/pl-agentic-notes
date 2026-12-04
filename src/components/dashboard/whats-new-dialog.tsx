"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  CheckmarkCircle02Icon,
  SparklesIcon,
  TickDouble02Icon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { ModalShell, ModalHeader } from "@/components/dashboard/modal-shell";

export interface ChangelogEntry {
  date: string;
  title: string;
  titleBn: string;
  items: string[];
  itemsBn: string[];
}

/** Bump `version` when adding entries; the dot shows until the user opens this. */
export const CHANGELOG_VERSION = "2026-12-05";

export const WHATS_NEW: ChangelogEntry[] = [
  {
    date: "5 Dec 2026",
    title: "Pricing & Stripe, scheduled agent, CloudHike Connect",
    titleBn: "প্রাইসিং ও Stripe, শিডিউলড এজেন্ট, CloudHike Connect",
    items: [
      "New Free / Monthly / Yearly plans with clear fair-use limits on the dashboard.",
      "Scheduled agent tasks page: create, pause, run now and review full run history.",
      "Connect your own CloudHike backend to bypass platform limits.",
      "Dashboard AI agent can create notebooks and propose schedules for you.",
    ],
    itemsBn: [
      "ড্যাশবোর্ডে ফ্রি / মাসিক / বাৎসরিক প্ল্যানের স্পষ্ট লিমিট দেখা যাবে।",
      "শিডিউলড এজেন্ট পেজ: তৈরি, বিরতি, এখনই চালানো ও সম্পূর্ণ রান হিস্টোরি।",
      "নিজের CloudHike ব্যাকএন্ড যুক্ত করলে প্ল্যাটফর্মের লিমিট প্রযোজ্য হবে না।",
      "ড্যাশবোর্ড AI এজেন্ট নোটবুক তৈরি ও শিডিউল প্রস্তাব করতে পারে।",
    ],
  },
];

interface WhatsNewDialogProps {
  open: boolean;
  onClose: () => void;
  seenAt: string | null;
  onSeen: (seenAt: string) => void;
}

/** Changelog dialog; "Got it" persists `settings.whatsNewSeenAt` via /api/settings. */
export function WhatsNewDialog({ open, onClose, seenAt, onSeen }: WhatsNewDialogProps) {
  const [saving, setSaving] = useState(false);
  const hasSeen = Boolean(seenAt && seenAt >= CHANGELOG_VERSION);

  async function markSeen() {
    setSaving(true);
    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ whatsNewSeenAt: new Date().toISOString() }),
      });
      if (!response.ok) {
        toast.error("What's New স্ট্যাটাস সেভ করা যায়নি।");
        return;
      }
      onSeen(new Date().toISOString());
      onClose();
    } catch {
      toast.error("নেটওয়ার্ক সমস্যা হয়েছে।");
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalShell open={open} onClose={onClose} labelledBy="whats-new-title" widthClass="max-w-lg">
      <ModalHeader
        id="whats-new-title"
        title="What's New"
        titleBn="নতুন কী এসেছে"
        description="Recent improvements to your notebook workspace."
      />

      <div className="flex-1 overflow-y-auto px-5 py-4">
        {WHATS_NEW.map((entry) => (
          <section key={entry.date} className="mb-4 last:mb-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-ai-tint text-ai">
                <HugeiconsIcon icon={SparklesIcon} size={16} />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-ink">{entry.title}</h3>
                <p className="text-[11px] text-muted">{entry.date}</p>
              </div>
            </div>
            <ul className="mt-2 space-y-1.5 pl-9">
              {entry.items.map((item, index) => (
                <li key={item} className="flex items-start gap-2 text-sm text-ink-soft">
                  <HugeiconsIcon
                    icon={TickDouble02Icon}
                    size={15}
                    className="mt-0.5 shrink-0 text-success"
                  />
                  <span>
                    {item}
                    {entry.itemsBn[index] ? (
                      <span lang="bn" className="block text-[11px] leading-relaxed text-muted">
                        {entry.itemsBn[index]}
                      </span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <footer className="flex items-center justify-between gap-3 border-t border-line px-5 py-3">
        <p className="flex items-center gap-1.5 text-[11px] text-muted">
          {hasSeen ? (
            <>
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={14} className="text-success" />
              <span>You&apos;re up to date.</span>
            </>
          ) : (
            <span>New updates since your last visit.</span>
          )}
        </p>
        <button
          type="button"
          onClick={markSeen}
          disabled={saving}
          className="h-10 rounded-[var(--radius-md)] bg-accent px-4 text-sm font-medium text-white transition-opacity hover:opacity-95 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {saving ? "Saving…" : hasSeen ? "Close" : "Got it"}
        </button>
      </footer>
    </ModalShell>
  );
}

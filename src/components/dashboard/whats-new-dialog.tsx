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
import { CHANGELOG_VERSION } from "@/lib/changelog";

export interface ChangelogEntry {
  date: string;
  title: string;
  titleBn: string;
  items: string[];
  itemsBn: string[];
}

export { CHANGELOG_VERSION };

export const WHATS_NEW: ChangelogEntry[] = [
  {
    date: "6 Dec 2026",
    title: "Instant pages, mobile studio bar & smarter research",
    titleBn: "তাৎক্ষণিক পেজ, মোবাইল অ্যাপ বার ও স্মার্ট রিসার্চ",
    items: [
      "Zero-wait optimistic + Page creation, smooth multi-page switching & pinch-to-zoom canvas.",
      "Mobile quick-tool bar with 1-tap Select, Hand, Text, Voice, Insert & pinned Undo / Redo.",
      "Smarter AI writing & web research with de-duplicated blocks, tables, diagrams & auto-overflow pages.",
      "Upgraded Scheduled Tasks, live Run History, bKash Pro plans & CloudHike BYO connect.",
    ],
    itemsBn: [
      "অপেক্ষা ছাড়াই সাথে সাথে নতুন পেজ তৈরি, স্মুথ পেজ সুইচ ও পিঞ্চ-টু-জুম পেপার ক্যানভাস।",
      "মোবাইলের জন্য এক ট্যাপে Select, Hand, Text, Voice, Insert ও পিন করা Undo / Redo ডক।",
      "ডুপ্লিকেশন ছাড়া উন্নত AI লেখা ও ওয়েব রিসার্চ: সাজানো হেডিং, টেবিল, ডায়াগ্রাম ও অটো নতুন পেজ।",
      "আপগ্রেডেড শিডিউলড টাস্ক ও লাইভ রান হিস্টোরি, bKash Pro প্ল্যান এবং CloudHike সংযোগ।",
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

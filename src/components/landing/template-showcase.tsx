"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import {
  INSERT_LAYOUT_PRESETS,
  type InsertLayoutPreset,
} from "@/lib/notebooks/insert-layouts";

type ShowcaseTab = "career" | "office" | "study" | "plan" | "all";

const SHOWCASE_TABS: Array<{
  key: ShowcaseTab;
  label: string;
  categories?: InsertLayoutPreset["category"][];
}> = [
  { key: "career", label: "Career & Letters", categories: ["Career"] },
  { key: "office", label: "Office & Biz", categories: ["Office", "Business"] },
  { key: "study", label: "Study & Teacher", categories: ["Study", "Teacher"] },
  { key: "plan", label: "Plan & Dev", categories: ["Planning", "Analysis", "Tech", "Daily"] },
  { key: "all", label: "All 42" },
];

export function LandingTemplateShowcase({ isSignedIn }: { isSignedIn: boolean }) {
  const [activeTab, setActiveTab] = useState<ShowcaseTab>("career");

  const visiblePresets = useMemo(() => {
    const tab = SHOWCASE_TABS.find((item) => item.key === activeTab);
    if (!tab?.categories) return INSERT_LAYOUT_PRESETS;
    const allowed = new Set(tab.categories);
    return INSERT_LAYOUT_PRESETS.filter((preset) => allowed.has(preset.category));
  }, [activeTab]);

  const targetHref = isSignedIn ? "/dashboard" : "/register";

  return (
    <div className="mt-10 border-t border-line pt-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-ink sm:text-lg">
            {INSERT_LAYOUT_PRESETS.length} Ready A4 Templates
          </h3>
          <p lang="bn" className="mt-0.5 text-sm text-ink-soft">
            যেকোনো টেমপ্লেট ক্লিক করে প্রশ্ন বা ভয়েসে সাজিয়ে নিন।
          </p>
        </div>

        <div
          role="tablist"
          aria-label="A4 template categories"
          className="rail no-scrollbar flex items-center gap-1.5 pb-1 sm:pb-0"
        >
          {SHOWCASE_TABS.map((tab) => {
            const selected = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex shrink-0 items-center rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ai/50 ${
                  selected
                    ? "border-ai bg-ai text-white"
                    : "border-line bg-surface text-ink-soft hover:border-ai/40 hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visiblePresets.map((preset) => (
          <Link
            key={preset.id}
            href={targetHref}
            className="group flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-line bg-surface px-4 py-3 shadow-paper transition-all duration-150 hover:-translate-y-0.5 hover:border-ai/50 hover:shadow-lift motion-reduce:transform-none"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-semibold text-ink">
                  {preset.name}
                </span>
                <span className="shrink-0 rounded bg-paper-deep px-1.5 py-0.5 text-[11px] font-medium text-muted">
                  {preset.badge}
                </span>
              </div>
              <p lang="bn" className="mt-0.5 truncate text-xs font-medium text-ai">
                {preset.nameBn}
              </p>
            </div>

            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-ink-soft transition-colors group-hover:border-accent group-hover:bg-accent group-hover:text-white">
              <HugeiconsIcon icon={ArrowRight01Icon} size={14} strokeWidth={2} />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}

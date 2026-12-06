"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  CheckListIcon,
  CodeIcon,
  FlowConnectionIcon,
  Layout01Icon,
  Link01Icon,
  ListIcon,
  ListViewIcon,
  MathIcon,
  Note01Icon,
  Table01Icon,
  TextIcon,
} from "@hugeicons/core-free-icons";
import { MenuPanel } from "@/components/workspace/menu-panel";
import {
  INSERT_LAYOUT_PRESETS,
  type LayoutCategory,
} from "@/lib/notebooks/insert-layouts";
import {
  PAGE_TEMPLATES,
  TEMPLATE_CATEGORIES,
  type TemplateCategory,
} from "@/lib/notebooks/templates";

export type InsertKind =
  | "text"
  | "sticky"
  | "table"
  | "link"
  | "code"
  | "equation"
  | "diagram"
  | "bullet"
  | "ordered"
  | "checklist";

type InsertTab = "layouts" | "blocks" | "pages";

interface InsertMenuProps {
  open: boolean;
  onClose: () => void;
  onInsert: (kind: InsertKind, url?: string) => void;
  onInsertLayout?: (layoutId: string) => void;
  onChangePageTemplate?: (templateId: string) => void;
  activeTemplateId?: string;
  align?: "left" | "right";
}

const INSERT_ITEMS: {
  kind: InsertKind;
  label: string;
  labelBn: string;
  icon: typeof Table01Icon;
}[] = [
  { kind: "text", label: "Text Box", labelBn: "টেক্সট বা হেডিং", icon: TextIcon },
  { kind: "sticky", label: "Sticky Note", labelBn: "স্টিকি নোট", icon: Note01Icon },
  { kind: "table", label: "Table", labelBn: "সারি ও কলামের টেবিল", icon: Table01Icon },
  { kind: "diagram", label: "Diagram", labelBn: "ডায়াগ্রাম ও ফ্লোচার্ট", icon: FlowConnectionIcon },
  { kind: "equation", label: "Equation", labelBn: "গণিতের সমীকরণ", icon: MathIcon },
  { kind: "code", label: "Code Block", labelBn: "কোড ব্লক", icon: CodeIcon },
  { kind: "bullet", label: "Bullet List", labelBn: "বুলেট তালিকা", icon: ListViewIcon },
  { kind: "ordered", label: "Ordered List", labelBn: "ক্রমিক তালিকা", icon: ListIcon },
  { kind: "checklist", label: "Checklist", labelBn: "চেকলিস্ট", icon: CheckListIcon },
  { kind: "link", label: "Link / Video", labelBn: "লিংক বা ইউটিউব", icon: Link01Icon },
];

const LAYOUT_CATEGORIES: ("All" | LayoutCategory)[] = [
  "All",
  "Career",
  "Office",
  "Study",
  "Teacher",
  "Business",
  "Planning",
  "Analysis",
  "Tech",
  "Daily",
];

export function InsertMenu({
  open,
  onClose,
  onInsert,
  onInsertLayout,
  onChangePageTemplate,
  activeTemplateId,
  align = "right",
}: InsertMenuProps) {
  const [activeTab, setActiveTab] = useState<InsertTab>("layouts");
  const [layoutCategory, setLayoutCategory] = useState<"All" | LayoutCategory>("All");
  const [layoutQuery, setLayoutQuery] = useState("");
  const [templateCategory, setTemplateCategory] = useState<TemplateCategory>("Basic");
  const [linkMode, setLinkMode] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setLinkMode(false);
    setLinkUrl("");
    setLayoutQuery("");
    setError(null);
  }

  function handleClose() {
    reset();
    onClose();
  }

  function submitLink() {
    const value = linkUrl.trim();
    if (!value) {
      setError("একটি লিংক দিন।");
      return;
    }
    try {
      new URL(value);
    } catch {
      setError("লিংকটি সঠিক নয় (https:// দিয়ে শুরু করুন)।");
      return;
    }
    onInsert("link", value);
    handleClose();
  }

  const trimmedQuery = layoutQuery.trim().toLowerCase();
  const visibleLayouts = INSERT_LAYOUT_PRESETS.filter((item) => {
    const matchesCat = layoutCategory === "All" || item.category === layoutCategory;
    if (!matchesCat) return false;
    if (!trimmedQuery) return true;
    return (
      item.name.toLowerCase().includes(trimmedQuery) ||
      item.nameBn.toLowerCase().includes(trimmedQuery) ||
      item.description.toLowerCase().includes(trimmedQuery) ||
      item.category.toLowerCase().includes(trimmedQuery)
    );
  });

  const visiblePageTemplates = PAGE_TEMPLATES.filter(
    (tpl) => tpl.category === templateCategory,
  );

  return (
    <MenuPanel
      open={open}
      onClose={handleClose}
      align={align}
      label="Insert layout, block, or page template"
      className="w-[min(94vw,440px)] overflow-hidden p-0"
    >
      {linkMode ? (
        <form
          className="space-y-2 p-1"
          onSubmit={(event) => {
            event.preventDefault();
            submitLink();
          }}
        >
          <label htmlFor="insert-link-url" className="block text-xs font-medium text-ink">
            Link / YouTube / Vimeo
          </label>
          <input
            id="insert-link-url"
            type="url"
            autoFocus
            value={linkUrl}
            onChange={(event) => {
              setLinkUrl(event.target.value);
              setError(null);
            }}
            placeholder="https://youtube.com/watch?v=..."
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "insert-link-error" : undefined}
            className="h-9 w-full rounded-[var(--radius-sm)] border border-line-strong bg-paper px-2 text-xs text-ink focus:border-accent focus:outline-none"
          />
          <p className="text-[11px] leading-relaxed text-muted" lang="bn">
            লিংক সেভ হবে এবং সাথে সাথেই প্রিভিউ কার্ড তৈরি হবে।
          </p>
          {error && (
            <p id="insert-link-error" className="text-[11px] text-danger" role="alert">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => {
                setLinkMode(false);
                setError(null);
              }}
              className="h-8 rounded-[var(--radius-sm)] border border-line px-2.5 text-xs font-medium text-ink-soft hover:bg-paper-deep"
            >
              Back
            </button>
            <button
              type="submit"
              className="h-8 rounded-[var(--radius-sm)] bg-accent px-3 text-xs font-medium text-white hover:opacity-95"
            >
              Add card
            </button>
          </div>
        </form>
      ) : (
        <div className="flex max-h-[min(76vh,540px)] flex-col">
          {/* Pinned top segmented tabs so scrolling templates never hides tabs */}
          <div className="shrink-0 border-b border-line bg-surface px-2.5 pb-2 pt-2.5">
          <div
            role="tablist"
            aria-label="Insert categories"
            className="grid grid-cols-3 gap-1 rounded-[var(--radius-sm)] border border-line bg-paper p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "layouts"}
              onClick={() => setActiveTab("layouts")}
              className={`rounded-[calc(var(--radius-sm)-2px)] px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                activeTab === "layouts"
                  ? "bg-accent text-white shadow-xs"
                  : "text-ink-soft hover:bg-paper-deep hover:text-ink"
              }`}
            >
              Ready Layouts
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "blocks"}
              onClick={() => setActiveTab("blocks")}
              className={`rounded-[calc(var(--radius-sm)-2px)] px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                activeTab === "blocks"
                  ? "bg-accent text-white shadow-xs"
                  : "text-ink-soft hover:bg-paper-deep hover:text-ink"
              }`}
            >
              Blocks
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "pages"}
              onClick={() => setActiveTab("pages")}
              className={`rounded-[calc(var(--radius-sm)-2px)] px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                activeTab === "pages"
                  ? "bg-accent text-white shadow-xs"
                  : "text-ink-soft hover:bg-paper-deep hover:text-ink"
              }`}
            >
              Page Style
            </button>
          </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-2.5">
          {activeTab === "layouts" && (
            <div className="space-y-2">
              <input
                type="search"
                value={layoutQuery}
                onChange={(event) => setLayoutQuery(event.target.value)}
                placeholder="Search 24 unique templates… (ads, invoice, lesson, bug, budget)"
                aria-label="Search insert layouts"
                className="h-9 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-2.5 text-xs text-ink placeholder:text-muted focus:border-accent focus:outline-none sm:h-8"
              />
              <div className="flex flex-wrap gap-1">
                {LAYOUT_CATEGORIES.map((category) => (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setLayoutCategory(category)}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                      layoutCategory === category
                        ? "border-accent bg-accent/15 text-accent"
                        : "border-line bg-paper text-ink-soft hover:bg-paper-deep"
                    }`}
                  >
                    {category}
                  </button>
                ))}
              </div>

              {visibleLayouts.length === 0 ? (
                <p lang="bn" className="rounded-[var(--radius-sm)] border border-dashed border-line p-4 text-center text-xs text-muted">
                  কোনো লেআউট পাওয়া যায়নি। অন্য কিছু লিখে খুঁজুন।
                </p>
              ) : (
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {visibleLayouts.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onInsertLayout?.(preset.id);
                      handleClose();
                    }}
                    className="group flex flex-col items-start gap-0.5 rounded-[var(--radius-sm)] border border-line bg-paper p-2 text-left transition-colors hover:border-accent hover:bg-paper-deep focus-visible:border-accent focus-visible:outline-none"
                  >
                    <div className="flex w-full items-center justify-between gap-1.5">
                      <span className="truncate text-xs font-semibold text-ink group-hover:text-accent">
                        {preset.name}
                      </span>
                      <span className="shrink-0 rounded bg-surface px-1.5 py-0.5 text-[11px] font-medium text-muted">
                        {preset.badge}
                      </span>
                    </div>
                    <span lang="bn" className="text-[11px] font-medium text-ink-soft">
                      {preset.nameBn}
                    </span>
                    <span className="line-clamp-1 text-[11px] text-muted">
                      {preset.structure}
                    </span>
                  </button>
                ))}
              </div>
              )}
              <p lang="bn" className="px-0.5 text-[11px] leading-relaxed text-muted">
                শুধু টেক্সট রিপ্লেস করে কাজ করুন, অথবা ভয়েস / AI এজেন্টকে আপনার রিকোয়ারমেন্ট বললেই টেমপ্লেটটি পূরণ করে দেবে।
              </p>
            </div>
          )}

          {activeTab === "blocks" && (
            <div className="grid grid-cols-2 gap-1.5">
              {INSERT_ITEMS.map((item) => (
                <button
                  key={item.kind}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    if (item.kind === "link") {
                      setLinkMode(true);
                      return;
                    }
                    onInsert(item.kind);
                    handleClose();
                  }}
                  className="flex items-start gap-2 rounded-[var(--radius-sm)] border border-line bg-paper p-2 text-left transition-colors hover:border-accent hover:bg-paper-deep focus-visible:border-accent focus-visible:outline-none"
                >
                  <HugeiconsIcon
                    icon={item.icon}
                    size={16}
                    className="mt-0.5 shrink-0 text-ink-soft"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium text-ink">
                      {item.label}
                    </span>
                    <span lang="bn" className="block truncate text-[11px] leading-snug text-muted">
                      {item.labelBn}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}

          {activeTab === "pages" && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1">
                {TEMPLATE_CATEGORIES.map((category) => (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setTemplateCategory(category)}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                      templateCategory === category
                        ? "border-accent bg-accent/15 text-accent"
                        : "border-line bg-paper text-ink-soft hover:bg-paper-deep"
                    }`}
                  >
                    {category}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {visiblePageTemplates.map((tpl) => {
                  const isActive = activeTemplateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onChangePageTemplate?.(tpl.id);
                        handleClose();
                      }}
                      className={`flex items-center gap-2 rounded-[var(--radius-sm)] border p-2 text-left transition-colors focus-visible:outline-none ${
                        isActive
                          ? "border-accent bg-accent/10"
                          : "border-line bg-paper hover:border-accent hover:bg-paper-deep"
                      }`}
                    >
                      <span
                        className="flex h-7 w-6 shrink-0 items-center justify-center rounded-[3px] border border-line-strong"
                        style={{ backgroundColor: tpl.paperTint }}
                      >
                        <HugeiconsIcon icon={Layout01Icon} size={12} className="text-ink-soft" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-medium text-ink">
                          {tpl.name}
                        </span>
                        <span lang="bn" className="block truncate text-[11px] text-muted">
                          {tpl.nameBn}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <p lang="bn" className="px-0.5 text-[11px] leading-relaxed text-muted">
                বর্তমান পেজের কাগজের ধরন ও ব্যাকগ্রাউন্ড পরিবর্তন করতে ক্লিক করুন।
              </p>
            </div>
          )}
          </div>
        </div>
      )}
    </MenuPanel>
  );
}

"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  Copy01Icon,
  Delete02Icon,
  MoreVerticalIcon,
} from "@hugeicons/core-free-icons";
import { PAGE_TEMPLATES } from "@/lib/notebooks/templates";
import { useNotebookDoc } from "@/store/use-notebook-doc";

interface PageSidebarProps {
  open: boolean;
  onAddPage: (duplicateFromPageId?: string) => Promise<void>;
  onDeletePage: (pageId: string) => Promise<void>;
  onChangeTemplate: (pageId: string, template: string) => Promise<void>;
}

export function PageSidebar({
  open,
  onAddPage,
  onDeletePage,
  onChangeTemplate,
}: PageSidebarProps) {
  const { pages, activePageId, setActivePage, elementsByPage } = useNotebookDoc();
  const [menuPageId, setMenuPageId] = useState<string | null>(null);

  if (!open) return null;

  return (
    <aside className="flex w-52 shrink-0 flex-col border-r border-line bg-paper-deep/60 p-3">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted">
          Pages ({pages.length})
        </span>
        <button
          type="button"
          onClick={() => onAddPage()}
          aria-label="Add new page"
          className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] border border-line bg-surface text-ink hover:bg-paper-deep"
        >
          <HugeiconsIcon icon={Add01Icon} size={14} />
        </button>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
        {pages.map((p) => {
          const active = p.id === activePageId;
          const elCount = elementsByPage[p.id]?.length ?? 0;
          return (
            <div
              key={p.id}
              className={`relative rounded-[var(--radius-md)] border p-2 transition-colors ${
                active
                  ? "border-accent bg-accent-tint/40"
                  : "border-line bg-surface hover:border-line-strong"
              }`}
            >
              <button
                type="button"
                onClick={() => setActivePage(p.id)}
                className="block w-full text-left"
              >
                <div className="flex h-24 w-full flex-col justify-between rounded-[var(--radius-sm)] border border-line bg-surface p-2">
                  <span className="text-[10px] font-medium capitalize text-muted">
                    {p.template.replace("_", " ")}
                  </span>
                  <span className="text-[10px] text-muted">{elCount} items</span>
                </div>
              </button>

              <div className="mt-1.5 flex items-center justify-between px-0.5">
                <span className="text-xs font-medium text-ink">Page {p.pageNumber}</span>
                <button
                  type="button"
                  aria-label={`Page ${p.pageNumber} options`}
                  onClick={() => setMenuPageId((prev) => (prev === p.id ? null : p.id))}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep"
                >
                  <HugeiconsIcon icon={MoreVerticalIcon} size={14} />
                </button>
              </div>

              {menuPageId === p.id && (
                <div className="absolute right-2 top-28 z-30 w-44 rounded-[var(--radius-md)] border border-line bg-surface p-1.5 shadow-lift">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuPageId(null);
                      onAddPage();
                    }}
                    className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-xs text-ink hover:bg-paper-deep"
                  >
                    <HugeiconsIcon icon={Add01Icon} size={14} />
                    <span>Add Page</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuPageId(null);
                      onAddPage(p.id);
                    }}
                    className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-xs text-ink hover:bg-paper-deep"
                  >
                    <HugeiconsIcon icon={Copy01Icon} size={14} />
                    <span>Duplicate</span>
                  </button>
                  <div className="my-1 border-t border-line pt-1">
                    <label className="block px-2 text-[10px] font-medium text-muted">
                      Template
                    </label>
                    <select
                      value={p.template}
                      onChange={(e) => {
                        setMenuPageId(null);
                        onChangeTemplate(p.id, e.target.value);
                      }}
                      className="mt-0.5 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-1.5 py-1 text-xs text-ink"
                    >
                      {PAGE_TEMPLATES.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  {pages.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuPageId(null);
                        onDeletePage(p.id);
                      }}
                      className="mt-1 flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-xs text-danger hover:bg-danger/10"
                    >
                      <HugeiconsIcon icon={Delete02Icon} size={14} />
                      <span>Delete Page</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}

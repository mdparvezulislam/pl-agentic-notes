"use client";

import { useEffect, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  ArrowLeft01Icon,
  Copy01Icon,
  Delete02Icon,
  Layout01Icon,
  MoreVerticalIcon,
} from "@hugeicons/core-free-icons";
import { PAGE_TEMPLATES } from "@/lib/notebooks/templates";
import { useNotebookDoc } from "@/store/use-notebook-doc";
import { PageThumbnail } from "@/components/workspace/page-thumbnail";
import { useIsDesktop } from "@/components/workspace/use-workspace-preferences";

interface PageSidebarProps {
  open: boolean;
  onClose: () => void;
  onAddPage: (duplicateFromPageId?: string) => Promise<unknown>;
  onDeletePage: (pageId: string) => Promise<void>;
  onChangeTemplate: (pageId: string, template: string) => Promise<void>;
}

/**
 * Collapsible pages list. On <md it is an overlay drawer (never squeezes the
 * canvas); on md+ it is a static panel with real CSS thumbnails.
 */
export function PageSidebar({
  open,
  onClose,
  onAddPage,
  onDeletePage,
  onChangeTemplate,
}: PageSidebarProps) {
  const { pages, activePageId, setActivePage, elementsByPage } = useNotebookDoc();
  const isDesktop = useIsDesktop();
  const [menuPageId, setMenuPageId] = useState<string | null>(null);

  useEffect(() => {
    if (!menuPageId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setMenuPageId(null);
      }
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [menuPageId]);

  if (!open) return null;

  return (
    <>
      {/* Mobile backdrop */}
      <button
        type="button"
        aria-label="Close pages sidebar"
        onClick={onClose}
        className="fixed inset-0 z-40 cursor-default bg-black/40 md:hidden"
      />

      <aside
        aria-label="Pages"
        className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-line bg-paper-deep/95 pt-safe pb-safe shadow-lift backdrop-blur-sm md:static md:z-auto md:h-full md:w-60 md:shrink-0 md:bg-paper-deep/60 md:pt-0 md:pb-0 md:shadow-none"
      >
        <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold uppercase tracking-wider text-muted">
              Pages ({pages.length})
            </p>
            <p lang="bn" className="truncate text-xs text-muted">
              পেজ তালিকা ও প্রিভিউ
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => void onAddPage()}
              aria-label="Add new page"
              title="Add page"
              className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-sm)] border border-line bg-surface text-ink hover:bg-paper-deep md:h-8 md:w-8"
            >
              <HugeiconsIcon icon={Add01Icon} size={15} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Collapse pages sidebar"
              title="Collapse sidebar"
              className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep md:h-8 md:w-8"
            >
              <HugeiconsIcon icon={ArrowLeft01Icon} size={15} />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-2.5">
          {pages.map((page) => {
            const active = page.id === activePageId;
            const pageElements = elementsByPage[page.id] ?? [];
            return (
              <div
                key={page.id}
                className={`relative rounded-[var(--radius-md)] border p-1.5 transition-colors ${
                  active
                    ? "border-accent bg-accent-tint/40"
                    : "border-line bg-surface hover:border-line-strong"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setMenuPageId(null);
                    setActivePage(page.id);
                    if (!isDesktop) onClose();
                  }}
                  aria-current={active ? "page" : undefined}
                  aria-label={`Open page ${page.pageNumber}`}
                  className="block w-full rounded-[var(--radius-sm)] focus-visible:outline-offset-2"
                >
                  <PageThumbnail
                    templateId={page.template}
                    elements={pageElements}
                    className="mx-auto aspect-[794/1123] h-36 w-auto max-w-full"
                  />
                </button>

                <div className="mt-1 flex items-center justify-between gap-1 px-0.5">
                  <span className={`truncate text-xs ${active ? "font-semibold text-ink" : "font-medium text-ink-soft"}`}>
                    Page {page.pageNumber}
                  </span>
                  <div className="flex shrink-0 items-center gap-1">
                    <span className="tnum text-xs text-muted">{pageElements.length}</span>
                    <button
                      type="button"
                      aria-label={`Page ${page.pageNumber} options`}
                      aria-haspopup="menu"
                      aria-expanded={menuPageId === page.id}
                      onClick={() =>
                        setMenuPageId((prev) => (prev === page.id ? null : page.id))
                      }
                      className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep md:h-7 md:w-7"
                    >
                      <HugeiconsIcon icon={MoreVerticalIcon} size={15} />
                    </button>
                  </div>
                </div>

                {menuPageId === page.id && (
                  <div
                    role="menu"
                    aria-label={`Page ${page.pageNumber} actions`}
                    className="mt-1.5 rounded-[var(--radius-sm)] border border-line bg-surface p-1 shadow-sm"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuPageId(null);
                        void onAddPage();
                      }}
                      className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-xs text-ink hover:bg-paper-deep"
                    >
                      <HugeiconsIcon icon={Add01Icon} size={13} />
                      Add page
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuPageId(null);
                        void onAddPage(page.id);
                      }}
                      className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-xs text-ink hover:bg-paper-deep"
                    >
                      <HugeiconsIcon icon={Copy01Icon} size={13} />
                      Duplicate page
                    </button>
                    <div className="my-1 border-t border-line" />
                    <label className="flex items-center gap-1.5 px-2 text-[11px] font-medium uppercase tracking-wide text-muted">
                      <HugeiconsIcon icon={Layout01Icon} size={12} />
                      Template
                    </label>
                    <select
                      value={page.template}
                      onChange={(event) => {
                        setMenuPageId(null);
                        void onChangeTemplate(page.id, event.target.value);
                      }}
                      aria-label={`Template for page ${page.pageNumber}`}
                      className="mt-1 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-1.5 py-1 text-xs text-ink focus:border-accent focus:outline-none"
                    >
                      {PAGE_TEMPLATES.map((template) => (
                        <option key={template.id} value={template.id}>
                          {template.name}
                        </option>
                      ))}
                    </select>
                    {pages.length > 1 && (
                      <>
                        <div className="my-1 border-t border-line" />
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMenuPageId(null);
                            void onDeletePage(page.id);
                          }}
                          className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-xs text-danger hover:bg-danger/10"
                        >
                          <HugeiconsIcon icon={Delete02Icon} size={13} />
                          Delete page
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="border-t border-line p-2.5">
          <button
            type="button"
            onClick={() => void onAddPage()}
            className="flex w-full items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-dashed border-line-strong py-2 text-xs font-medium text-ink-soft hover:bg-surface"
          >
            <HugeiconsIcon icon={Add01Icon} size={14} />
            New page / নতুন পেজ
          </button>
        </div>
      </aside>
    </>
  );
}

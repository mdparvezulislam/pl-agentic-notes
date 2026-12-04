"use client";

import { useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Copy01Icon,
  Delete02Icon,
  Edit02Icon,
  MoreVerticalIcon,
} from "@hugeicons/core-free-icons";
import type { NotebookSummary } from "@/components/dashboard/create-notebook-modal";

interface NotebookCardProps {
  notebook: NotebookSummary;
  onRename: (id: string, title: string) => Promise<void>;
  onDuplicate: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function NotebookCard({
  notebook,
  onRename,
  onDuplicate,
  onDelete,
}: NotebookCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [draftTitle, setDraftTitle] = useState(notebook.title);

  const isImageCover =
    notebook.coverUrl?.startsWith("http") || notebook.coverUrl?.startsWith("data:");

  const formattedDate = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "numeric",
    month: "short",
  }).format(new Date(notebook.updatedAt));

  async function submitRename(e: React.FormEvent) {
    e.preventDefault();
    if (!draftTitle.trim() || draftTitle.trim() === notebook.title) {
      setRenaming(false);
      return;
    }
    await onRename(notebook.id, draftTitle.trim());
    setRenaming(false);
  }

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-[var(--radius-lg)] border border-line bg-surface shadow-paper transition-transform hover:-translate-y-0.5">
      <Link href={`/notebook/${notebook.id}`} className="block">
        <div
          className="relative h-36 w-full overflow-hidden border-b border-line"
          style={
            !isImageCover
              ? { background: notebook.coverUrl ?? "linear-gradient(135deg, #D98324, #9E540F)" }
              : undefined
          }
        >
          {isImageCover && notebook.coverUrl && (
            <img
              src={notebook.coverUrl}
              alt={notebook.title}
              className="h-full w-full object-cover"
            />
          )}
          <span className="absolute left-3 top-3 rounded-full bg-black/45 px-2.5 py-0.5 text-[11px] font-medium capitalize text-white backdrop-blur-xs">
            {notebook.category}
          </span>
        </div>
      </Link>

      <div className="flex flex-1 items-start justify-between gap-2 p-3.5">
        <div className="min-w-0 flex-1">
          {renaming ? (
            <form onSubmit={submitRename} className="flex gap-1.5">
              <input
                type="text"
                autoFocus
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                onBlur={submitRename}
                aria-label="Rename notebook"
                className="h-8 w-full rounded-[var(--radius-sm)] border border-accent bg-paper px-2 text-sm text-ink focus:outline-none"
              />
            </form>
          ) : (
            <Link href={`/notebook/${notebook.id}`} className="block">
              <h3 className="truncate text-sm font-semibold text-ink">{notebook.title}</h3>
            </Link>
          )}
          <p className="mt-1 text-xs text-muted">
            {notebook.pageCount} {notebook.pageCount === 1 ? "page" : "pages"} · {formattedDate}
          </p>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={`Options for ${notebook.title}`}
            aria-expanded={menuOpen}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep"
          >
            <HugeiconsIcon icon={MoreVerticalIcon} size={18} />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 top-9 z-20 w-40 rounded-[var(--radius-md)] border border-line bg-surface p-1 shadow-lift"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  setRenaming(true);
                }}
                className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-xs font-medium text-ink hover:bg-paper-deep"
              >
                <HugeiconsIcon icon={Edit02Icon} size={15} />
                <span>Rename</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={async () => {
                  setMenuOpen(false);
                  await onDuplicate(notebook.id);
                }}
                className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-xs font-medium text-ink hover:bg-paper-deep"
              >
                <HugeiconsIcon icon={Copy01Icon} size={15} />
                <span>Duplicate</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={async () => {
                  setMenuOpen(false);
                  await onDelete(notebook.id);
                }}
                className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-xs font-medium text-danger hover:bg-danger/10"
              >
                <HugeiconsIcon icon={Delete02Icon} size={15} />
                <span>Delete</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

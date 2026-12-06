"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Copy01Icon,
  Delete02Icon,
  Edit02Icon,
  MoreVerticalIcon,
  Share08Icon,
} from "@hugeicons/core-free-icons";
import type { NotebookSummary } from "@/components/dashboard/create-notebook-modal";

interface NotebookCardProps {
  notebook: NotebookSummary;
  onRename: (id: string, title: string) => Promise<void>;
  onDuplicate: (id: string) => Promise<void>;
  onRequestDelete: (notebook: NotebookSummary) => void;
  onShare: (id: string) => void;
}

function coverStyle(notebook: NotebookSummary): {
  background?: string;
  image: string | null;
} {
  const url = notebook.coverUrl;
  const isImage = Boolean(
    url && (url.startsWith("http") || url.startsWith("data:") || url.startsWith("/api/assets/")),
  );
  if (isImage) return { image: url };
  if (url && url.startsWith("linear-gradient")) return { background: url, image: null };
  return {
    background: "linear-gradient(135deg, var(--accent) 0%, var(--accent-ink) 100%)",
    image: null,
  };
}

export function NotebookCard({
  notebook,
  onRename,
  onDuplicate,
  onRequestDelete,
  onShare,
}: NotebookCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [draftTitle, setDraftTitle] = useState(notebook.title);
  const [busy, setBusy] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);

  const cover = coverStyle(notebook);

  const formattedDate = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "numeric",
    month: "short",
  }).format(new Date(notebook.updatedAt));

  // Close the 3-dot menu on outside click / Escape.
  useEffect(() => {
    if (!menuOpen) return;

    function onPointerDown(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (menuRef.current?.contains(target) || menuButtonRef.current?.contains(target)) return;
      setMenuOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!renaming) return;
    setDraftTitle(notebook.title);
    const timer = window.setTimeout(() => {
      renameInputRef.current?.focus();
      renameInputRef.current?.select();
    }, 10);
    return () => window.clearTimeout(timer);
  }, [renaming, notebook.title]);

  async function submitRename() {
    const next = draftTitle.trim();
    if (!next || next === notebook.title) {
      setRenaming(false);
      setDraftTitle(notebook.title);
      return;
    }
    setBusy(true);
    await onRename(notebook.id, next);
    setBusy(false);
    setRenaming(false);
  }

  async function runMenuAction(action: () => Promise<void>) {
    setMenuOpen(false);
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  }

  return (
    <article
      className={`group relative flex flex-col rounded-[var(--radius-lg)] border border-line bg-surface shadow-paper transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-lift motion-reduce:transform-none ${
        menuOpen ? "z-30" : ""
      } ${busy ? "opacity-70" : ""}`}
    >
      <Link
        href={`/notebook/${notebook.id}`}
        className="block overflow-hidden rounded-t-[var(--radius-lg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        aria-label={`Open notebook ${notebook.title}`}
      >
        <div
          className="relative flex h-36 w-full items-end overflow-hidden border-b border-line p-3"
          style={cover.background ? { background: cover.background } : undefined}
        >
          {cover.image ? (
            // Uploaded covers come from the authenticated asset proxy.
            <img
              src={cover.image}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
              loading="lazy"
            />
          ) : (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-4 rounded-[var(--radius-md)] border border-white/25 bg-white/5"
            />
          )}
          <span className="absolute left-3 top-3 rounded-full bg-black/50 px-2.5 py-0.5 text-xs font-medium capitalize text-white backdrop-blur-xs">
            {notebook.category}
          </span>
          <span className="relative z-10 line-clamp-2 max-w-[75%] text-sm font-semibold text-white drop-shadow-sm">
            {notebook.title}
          </span>
        </div>
      </Link>

      <div className="flex flex-1 items-start justify-between gap-2 p-3.5">
        <div className="min-w-0 flex-1">
          {renaming ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void submitRename();
              }}
            >
              <input
                ref={renameInputRef}
                type="text"
                value={draftTitle}
                onChange={(event) => setDraftTitle(event.target.value)}
                onBlur={() => void submitRename()}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.preventDefault();
                    setDraftTitle(notebook.title);
                    setRenaming(false);
                  }
                }}
                maxLength={120}
                aria-label={`Rename ${notebook.title}`}
                className="h-10 w-full rounded-[var(--radius-sm)] border border-accent bg-paper px-2.5 text-base text-ink focus:outline-none sm:h-8 sm:px-2 sm:text-sm"
              />
            </form>
          ) : (
            <Link href={`/notebook/${notebook.id}`} className="block py-0.5">
              <h3 className="truncate text-sm font-semibold text-ink">{notebook.title}</h3>
            </Link>
          )}
          <p className="mt-1 text-xs text-muted">
            {notebook.pageCount} {notebook.pageCount === 1 ? "page" : "pages"} · {formattedDate}
          </p>
        </div>

        <div className="relative">
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMenuOpen((previous) => !previous)}
            aria-label={`Options for ${notebook.title}`}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft transition-colors hover:bg-paper-deep focus-visible:outline-2 focus-visible:outline-accent sm:h-8 sm:w-8"
          >
            <HugeiconsIcon icon={MoreVerticalIcon} size={18} />
          </button>

          {menuOpen ? (
            <div
              ref={menuRef}
              role="menu"
              aria-label={`Actions for ${notebook.title}`}
              className="absolute right-0 top-11 z-40 w-44 rounded-[var(--radius-md)] border border-line bg-surface p-1 shadow-lift sm:top-9"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  setRenaming(true);
                }}
                className="flex min-h-10 w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-xs font-medium text-ink hover:bg-paper-deep sm:min-h-0"
              >
                <HugeiconsIcon icon={Edit02Icon} size={15} />
                <span>Rename</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => void runMenuAction(() => onDuplicate(notebook.id))}
                className="flex min-h-10 w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-xs font-medium text-ink hover:bg-paper-deep sm:min-h-0"
              >
                <HugeiconsIcon icon={Copy01Icon} size={15} />
                <span>Duplicate</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onShare(notebook.id);
                }}
                className="flex min-h-10 w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-xs font-medium text-ink hover:bg-paper-deep sm:min-h-0"
              >
                <HugeiconsIcon icon={Share08Icon} size={15} />
                <span>Share</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onRequestDelete(notebook);
                }}
                className="flex min-h-10 w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-xs font-medium text-danger hover:bg-danger/10 sm:min-h-0"
              >
                <HugeiconsIcon icon={Delete02Icon} size={15} />
                <span>Delete</span>
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}

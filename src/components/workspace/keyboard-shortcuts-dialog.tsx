"use client";

import { useEffect, useRef } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, KeyboardIcon } from "@hugeicons/core-free-icons";

interface KeyboardShortcutsDialogProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUT_GROUPS: { title: string; titleBn: string; items: [string, string][] }[] = [
  {
    title: "Tools",
    titleBn: "টুল বাছাই",
    items: [
      ["V", "Select / Cursor"],
      ["G", "Hand (pan), or hold Space + drag"],
      ["R", "Rectangle / Box"],
      ["D", "Diamond"],
      ["O", "Ellipse"],
      ["A", "Arrow / Connector"],
      ["P", "Pen"],
      ["H", "Highlighter"],
      ["E", "Eraser"],
      ["T", "Text box"],
      ["N", "Sticky note"],
      ["Esc", "Back to Select / close dialog"],
    ],
  },
  {
    title: "Edit",
    titleBn: "এডিট",
    items: [
      ["⌘/Ctrl + Z", "Undo"],
      ["⌘/Ctrl + Shift + Z", "Redo"],
      ["⌘/Ctrl + D", "Duplicate selection"],
      ["⌘/Ctrl + C", "Copy selection"],
      ["⌘/Ctrl + V", "Paste"],
      ["⌘/Ctrl + A", "Select all on page"],
      ["Delete / Backspace", "Delete selection"],
    ],
  },
  {
    title: "View & Navigation",
    titleBn: "ভিউ ও নেভিগেশন",
    items: [
      ["⌘/Ctrl + K", "Quick Find across all pages"],
      ["Alt + G", "Toggle Grid Snap"],
      ["Alt + Z", "Toggle Zen Mode"],
      ["⌘/Ctrl + S", "Save now"],
      ["⌘/Ctrl + scroll", "Zoom at cursor (25–400%)"],
      ["Space + drag", "Temporary pan with any tool"],
    ],
  },
];

/** Read-only shortcut reference dialog. Esc closes; focus starts on the close button. */
export function KeyboardShortcutsDialog({ open, onClose }: KeyboardShortcutsDialogProps) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/45 p-4"
      role="presentation"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-title"
        className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-[var(--radius-lg)] border border-line bg-surface p-5 shadow-lift"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-accent-tint text-accent-ink">
              <HugeiconsIcon icon={KeyboardIcon} size={17} />
            </span>
            <div>
              <h2 id="shortcuts-title" className="text-sm font-semibold text-ink">
                Keyboard shortcuts
              </h2>
              <p lang="bn" className="text-[11px] text-muted">
                কিবোর্ড শর্টকাট তালিকা
              </p>
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close keyboard shortcuts"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={16} />
          </button>
        </div>

        <div className="space-y-4">
          {SHORTCUT_GROUPS.map((group) => (
            <section key={group.title}>
              <h3 className="mb-1.5 flex items-baseline gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                {group.title}
                <span lang="bn" className="normal-case tracking-normal text-[11px] font-normal">
                  {group.titleBn}
                </span>
              </h3>
              <dl className="divide-y divide-line rounded-[var(--radius-md)] border border-line">
                {group.items.map(([keys, description]) => (
                  <div key={keys} className="flex items-center justify-between gap-3 px-3 py-1.5">
                    <dt className="text-xs text-ink">{description}</dt>
                    <dd>
                      <kbd className="rounded border border-line-strong bg-paper px-1.5 py-0.5 font-mono text-[11px] text-ink-soft">
                        {keys}
                      </kbd>
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

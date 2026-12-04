"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { useDialog } from "@/components/dashboard/use-dialog";

interface ModalShellProps {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  children: React.ReactNode;
  /** Tailwind max-width class for the panel, e.g. "max-w-2xl". */
  widthClass?: string;
  /** Optional extra classes for positions like mobile bottom sheets. */
  className?: string;
}

/** Accessible modal wrapper: backdrop, dialog semantics, close button, focus trap. */
export function ModalShell({
  open,
  onClose,
  labelledBy,
  children,
  widthClass = "max-w-lg",
  className = "",
}: ModalShellProps) {
  const panelRef = useDialog(open, onClose);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center sm:p-6">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={`relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-[var(--radius-lg)] border border-line bg-surface text-ink shadow-lift ${widthClass} ${className}`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute right-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] bg-surface/80 text-ink-soft backdrop-blur-xs transition-colors hover:bg-paper-deep focus-visible:outline-2 focus-visible:outline-accent"
        >
          <HugeiconsIcon icon={Cancel01Icon} size={20} />
        </button>
        {children}
      </div>
    </div>
  );
}

export function ModalHeader({
  id,
  title,
  titleBn,
  description,
}: {
  id: string;
  title: string;
  titleBn?: string;
  description?: string;
}) {
  return (
    <header className="border-b border-line px-5 py-4 pr-12">
      <h2 id={id} className="text-lg font-semibold tracking-tight text-ink">
        {title}
      </h2>
      {titleBn ? (
        <p lang="bn" className="mt-0.5 text-xs leading-relaxed text-muted">
          {titleBn}
        </p>
      ) : null}
      {description ? <p className="mt-1 text-sm text-ink-soft">{description}</p> : null}
    </header>
  );
}

"use client";

import { useId, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Alert02Icon } from "@hugeicons/core-free-icons";
import { ModalShell } from "@/components/dashboard/modal-shell";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  descriptionBn?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Small accessible confirmation dialog (used for notebook/schedule deletes). */
export function ConfirmDialog({
  open,
  title,
  description,
  descriptionBn,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  danger = true,
  busy = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const headingId = useId();
  const descriptionId = useId();
  const [acknowledged, setAcknowledged] = useState(false);

  if (!open) return null;

  return (
    <ModalShell open={open} onClose={onCancel} labelledBy={headingId} widthClass="max-w-md">
      <div className="px-5 pb-5 pt-6">
        <div className="flex items-start gap-3">
          <span
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
              danger ? "bg-danger/10 text-danger" : "bg-accent-tint text-accent-ink"
            }`}
          >
            <HugeiconsIcon icon={Alert02Icon} size={20} />
          </span>
          <div className="min-w-0">
            <h2 id={headingId} className="text-base font-semibold text-ink">
              {title}
            </h2>
            <p id={descriptionId} className="mt-1 text-sm text-ink-soft">
              {description}
            </p>
            {descriptionBn ? (
              <p lang="bn" className="mt-1 text-xs leading-relaxed text-muted">
                {descriptionBn}
              </p>
            ) : null}
          </div>
        </div>

        {danger ? (
          <label className="mt-4 flex items-start gap-2 rounded-[var(--radius-md)] border border-line bg-paper p-3 text-xs text-ink-soft">
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(event) => setAcknowledged(event.target.checked)}
              className="mt-0.5 accent-[var(--danger)]"
            />
            <span>
              I understand this action cannot be undone.
              <span lang="bn" className="block text-muted">
                এই কাজটি ফিরিয়ে আনা যাবে না।
              </span>
            </span>
          </label>
        ) : null}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-10 rounded-[var(--radius-md)] border border-line px-4 text-sm font-medium text-ink-soft transition-colors hover:bg-paper-deep focus-visible:outline-2 focus-visible:outline-accent"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy || (danger && !acknowledged)}
            className={`h-10 rounded-[var(--radius-md)] px-4 text-sm font-medium text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 ${
              danger ? "bg-danger focus-visible:outline-danger" : "bg-accent focus-visible:outline-accent"
            }`}
          >
            {busy ? "Working…" : confirmLabel}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

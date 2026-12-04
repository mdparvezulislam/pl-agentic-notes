"use client";

import { useEffect, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Cancel01Icon,
  Globe02Icon,
  MaximizeScreenIcon,
} from "@hugeicons/core-free-icons";

export interface BrowserSessionView {
  sessionId: string;
  liveViewUrl: string;
  targetUrl?: string;
  needsTakeControl?: boolean;
}

interface CloudBrowserViewerProps {
  session: BrowserSessionView;
  onClose: () => void;
}

export function CloudBrowserViewer({ session, onClose }: CloudBrowserViewerProps) {
  const [expanded, setExpanded] = useState(false);
  const [controlling, setControlling] = useState(Boolean(session.needsTakeControl));

  // Auto-close idle session after 2 minutes
  useEffect(() => {
    const timer = setTimeout(() => {
      void fetch(`/api/browser/session?sessionId=${encodeURIComponent(session.sessionId)}`, {
        method: "DELETE",
      }).finally(onClose);
    }, 120_000);

    return () => clearTimeout(timer);
  }, [session.sessionId, onClose]);

  async function handleClose() {
    await fetch(`/api/browser/session?sessionId=${encodeURIComponent(session.sessionId)}`, {
      method: "DELETE",
    }).catch(() => null);
    onClose();
  }

  return (
    <>
      <div className="overflow-hidden rounded-[var(--radius-md)] border border-ai/40 bg-surface shadow-sm">
        <div className="flex items-center justify-between border-b border-line bg-ai-tint/40 px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <HugeiconsIcon icon={Globe02Icon} size={15} className="shrink-0 text-ai" />
            <span className="truncate text-xs font-semibold text-ink">
              Cloud Browser {session.targetUrl ? `· ${session.targetUrl}` : ""}
            </span>
          </div>
          <span className="rounded-full bg-ai px-2 py-0.5 text-[10px] font-medium text-white">
            {controlling ? "Interactive" : "Live"}
          </span>
        </div>

        <div className="relative h-44 w-full bg-paper-deep">
          <iframe
            src={session.liveViewUrl}
            title="Cloud Browser Live Preview"
            className={`h-full w-full border-0 ${controlling ? "pointer-events-auto" : "pointer-events-none"}`}
          />
        </div>

        {session.needsTakeControl && (
          <p lang="bn" className="border-t border-warning/30 bg-warning/10 px-3 py-1.5 text-[11px] text-warning">
            এই ওয়েবসাইটে লগইন বা CAPTCHA প্রয়োজন। অনুগ্রহ করে Take Control চাপুন।
          </p>
        )}

        <div className="flex items-center justify-between gap-2 border-t border-line px-3 py-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setControlling((p) => !p)}
              className={`rounded-[var(--radius-sm)] px-2.5 py-1 text-xs font-medium ${
                controlling
                  ? "bg-accent text-white"
                  : "border border-line bg-paper text-ink hover:bg-paper-deep"
              }`}
            >
              {controlling ? "Controlling" : "Take Control"}
            </button>
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-line bg-paper px-2.5 py-1 text-xs font-medium text-ink hover:bg-paper-deep"
            >
              <HugeiconsIcon icon={MaximizeScreenIcon} size={13} />
              <span>Expand</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => void handleClose()}
            className="text-xs font-medium text-danger hover:underline"
          >
            Close
          </button>
        </div>
      </div>

      {expanded && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Expanded Cloud Browser"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-[var(--radius-lg)] border border-line bg-surface shadow-lift">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <span className="text-sm font-semibold text-ink">
                Cloud Browser — Interactive View
              </span>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                aria-label="Close expanded browser"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep"
              >
                <HugeiconsIcon icon={Cancel01Icon} size={18} />
              </button>
            </div>
            <iframe
              src={session.liveViewUrl}
              title="Expanded Cloud Browser"
              className="h-full w-full flex-1 border-0"
            />
          </div>
        </div>
      )}
    </>
  );
}

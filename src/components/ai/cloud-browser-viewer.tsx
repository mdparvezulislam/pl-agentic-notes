"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowUpRight01Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Globe02Icon,
  Loading03Icon,
  MaximizeScreenIcon,
  RefreshIcon,
  SquareLock02Icon,
} from "@hugeicons/core-free-icons";

export type BrowserViewerStatus =
  | "loading"
  | "running"
  | "awaiting_user"
  | "closed"
  | "error";

export interface BrowserSessionView {
  sessionId: string;
  liveViewUrl: string;
  targetUrl?: string;
  needsTakeControl?: boolean;
  status?: BrowserViewerStatus;
  runId?: string;
  goal?: string;
  faviconUrl?: string;
}

interface CloudBrowserViewerProps {
  session: BrowserSessionView;
  onClose: () => void;
  /** Called with any agent text produced after the user resumes a paused run. */
  onResumeResult?: (result: string) => void;
  onStatusChange?: (status: BrowserViewerStatus) => void;
}

const IDLE_CLOSE_MS = 2 * 60 * 1000;
const IDLE_CHECK_MS = 5000;

function hostnameOf(url: string | undefined): string {
  if (!url) return "";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url.slice(0, 48);
  }
}

function formatElapsed(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function statusCopy(status: BrowserViewerStatus): {
  label: string;
  className: string;
  dot: string;
} {
  switch (status) {
    case "closed":
      return {
        label: "Closed",
        className: "bg-paper-deep text-ink-soft",
        dot: "bg-ink-soft",
      };
    case "awaiting_user":
      return {
        label: "Waiting for you",
        className: "bg-warning/15 text-warning",
        dot: "bg-warning",
      };
    case "error":
      return {
        label: "Stopped",
        className: "bg-danger/10 text-danger",
        dot: "bg-danger",
      };
    case "loading":
    case "running":
    default:
      return {
        label: "Live",
        className: "bg-ai text-white",
        dot: "bg-white",
      };
  }
}

/**
 * Generative-UI cloud browser card: compact live preview in the chat, expand to
 * a full-view dialog, Take Control in a real tab, and a handoff card when the
 * site needs a login / CAPTCHA / 2FA.
 *
 * The idle auto-close timer is deliberately ref-based: the parent re-renders
 * streaming text dozens of times per second and a naive effect dependency would
 * reset the timer on every render (the old bug).
 */
export function CloudBrowserViewer({
  session,
  onClose,
  onResumeResult,
  onStatusChange,
}: CloudBrowserViewerProps) {
  const [expanded, setExpanded] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [frameKey, setFrameKey] = useState(0);
  const [status, setStatus] = useState<BrowserViewerStatus>(
    session.status ?? (session.needsTakeControl ? "awaiting_user" : "loading"),
  );
  const [elapsedMs, setElapsedMs] = useState(0);
  const [reply, setReply] = useState("");
  const [resuming, setResuming] = useState(false);
  const [resumeError, setResumeError] = useState<string | null>(null);

  const startedAtRef = useRef(Date.now());
  const lastInteractionRef = useRef(Date.now());
  const closedRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const onStatusChangeRef = useRef(onStatusChange);
  const onResumeResultRef = useRef(onResumeResult);

  onCloseRef.current = onClose;
  onStatusChangeRef.current = onStatusChange;
  onResumeResultRef.current = onResumeResult;

  useEffect(() => {
    startedAtRef.current = Date.now();
    lastInteractionRef.current = Date.now();
    closedRef.current = false;
    setLoaded(false);
    setFrameKey((key) => key + 1);
  }, [session.sessionId]);

  useEffect(() => {
    onStatusChangeRef.current?.(status);
  }, [status]);

  useEffect(() => {
    if (session.needsTakeControl) setStatus("awaiting_user");
  }, [session.needsTakeControl]);

  // Elapsed timer.
  useEffect(() => {
    const interval = setInterval(() => {
      setElapsedMs(Date.now() - startedAtRef.current);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const closeSession = useCallback(async () => {
    if (closedRef.current) return;
    closedRef.current = true;
    setStatus("closed");
    await fetch(`/api/browser/session?sessionId=${encodeURIComponent(session.sessionId)}`, {
      method: "DELETE",
    }).catch(() => null);
    onCloseRef.current();
  }, [session.sessionId]);

  // Idle reaper: close after two minutes without user interaction.
  useEffect(() => {
    const interval = setInterval(() => {
      if (closedRef.current) return;
      if (Date.now() - lastInteractionRef.current > IDLE_CLOSE_MS) {
        void closeSession();
      }
    }, IDLE_CHECK_MS);
    return () => clearInterval(interval);
  }, [closeSession]);

  // Never leak a live session when the drawer unmounts.
  useEffect(() => {
    return () => {
      if (closedRef.current) return;
      void fetch(`/api/browser/session?sessionId=${encodeURIComponent(session.sessionId)}`, {
        method: "DELETE",
        keepalive: true,
      }).catch(() => null);
    };
  }, [session.sessionId]);

  const noteInteraction = useCallback(() => {
    lastInteractionRef.current = Date.now();
  }, []);

  const handleTakeControl = useCallback(() => {
    noteInteraction();
    if (!session.liveViewUrl) return;
    window.open(session.liveViewUrl, "_blank", "noopener,noreferrer");
    setStatus("awaiting_user");
  }, [noteInteraction, session.liveViewUrl]);

  const handleContinue = useCallback(async () => {
    noteInteraction();
    if (resuming) return;
    setResuming(true);
    setResumeError(null);
    try {
      const response = await fetch("/api/browser/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "resume",
          sessionId: session.sessionId,
          runId: session.runId,
          reply: reply.trim() || "I have finished signing in / solving the verification. Please continue.",
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        status?: string;
        result?: string;
        needsTakeControl?: boolean;
        liveViewUrl?: string;
        error?: { message?: string; messageBn?: string };
      };
      if (!response.ok) {
        throw new Error(data.error?.messageBn ?? data.error?.message ?? "Resume failed");
      }
      if (data.status === "PAUSED") {
        setStatus("awaiting_user");
      } else if (data.status === "COMPLETED") {
        setStatus("closed");
      } else {
        setStatus("running");
      }
      if (data.result) onResumeResultRef.current?.(data.result);
      setReply("");
    } catch (err) {
      setResumeError(err instanceof Error ? err.message : "Could not resume the agent.");
    } finally {
      setResuming(false);
    }
  }, [noteInteraction, reply, resuming, session.runId, session.sessionId]);

  const copy = statusCopy(status);
  const isClosed = status === "closed";
  const needsHuman = status === "awaiting_user" || Boolean(session.needsTakeControl);
  const targetHost = hostnameOf(session.targetUrl ?? session.liveViewUrl);
  const liveOrigin = (() => {
    try {
      return new URL(session.liveViewUrl).origin;
    } catch {
      return "";
    }
  })();

  const frame = (
    <div className="relative aspect-video w-full overflow-hidden bg-paper-deep">
      {!loaded && !isClosed && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-paper-deep">
          <HugeiconsIcon icon={Loading03Icon} size={22} className="animate-spin text-ai" />
          <span className="text-[11px] font-medium text-muted">Connecting to cloud browser…</span>
        </div>
      )}
      {isClosed ? (
        <div className="flex h-full flex-col items-center justify-center gap-1.5 px-4 text-center">
          <HugeiconsIcon icon={CheckmarkCircle02Icon} size={22} className="text-ink-soft" />
          <p className="text-xs font-medium text-ink-soft">Session closed</p>
          <a
            href={`https://www.browserbase.com/sessions/${session.sessionId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] font-medium text-ai hover:underline"
          >
            View replay / screenshot
          </a>
        </div>
      ) : (
        <iframe
          key={frameKey}
          src={session.liveViewUrl}
          title="Cloud Browser Live Preview"
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(true)}
          sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-downloads"
          referrerPolicy="no-referrer"
          className="h-full w-full border-0"
        />
      )}
    </div>
  );

  return (
    <>
      <div
        onPointerDown={noteInteraction}
        onKeyDown={noteInteraction}
        className="overflow-hidden rounded-[var(--radius-md)] border border-ai/35 bg-surface shadow-sm"
      >
        {/* URL bar / title */}
        <div className="flex items-center justify-between gap-2 border-b border-line bg-ai-tint/35 px-2.5 py-2">
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <HugeiconsIcon icon={Globe02Icon} size={14} className="shrink-0 text-ai" />
            <div className="flex min-w-0 flex-1 items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5">
              <HugeiconsIcon icon={SquareLock02Icon} size={11} className="shrink-0 text-ink-soft" />
              <span className="truncate text-[11px] text-ink-soft">
                {targetHost || "cloud browser"}
                {session.goal ? ` · ${session.goal.slice(0, 40)}` : ""}
              </span>
            </div>
          </div>
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${copy.className}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${copy.dot} ${status === "running" ? "animate-pulse" : ""}`} />
            {copy.label}
          </span>
        </div>

        {frame}

        {/* Handoff card */}
        {needsHuman && !isClosed && (
          <div className="space-y-2 border-t border-warning/30 bg-warning/10 px-2.5 py-2">
            <p className="text-[11px] leading-relaxed text-ink">
              <span lang="bn">এই ওয়েবসাইটে সাইন-ইন বা CAPTCHA দরকার। Take Control চাপুন, তারপর Continue করুন।</span>
              <span className="block text-ink-soft">
                This site needs you to sign in / solve a CAPTCHA. Take control, then click Continue.
              </span>
            </p>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void handleContinue();
              }}
              className="flex items-center gap-1.5"
            >
              <input
                value={reply}
                onChange={(event) => setReply(event.target.value)}
                placeholder="Reply to the agent (optional)…"
                className="h-7 min-w-0 flex-1 rounded-[var(--radius-sm)] border border-line bg-surface px-2 text-[11px] text-ink placeholder:text-muted focus:border-ai focus:outline-none"
              />
              <button
                type="button"
                onClick={handleTakeControl}
                className="inline-flex h-7 shrink-0 items-center gap-1 rounded-[var(--radius-sm)] bg-accent px-2 text-[11px] font-medium text-white hover:opacity-95"
              >
                <HugeiconsIcon icon={ArrowUpRight01Icon} size={12} />
                Take Control
              </button>
              <button
                type="submit"
                disabled={resuming}
                className="inline-flex h-7 shrink-0 items-center gap-1 rounded-[var(--radius-sm)] bg-ai px-2 text-[11px] font-medium text-white hover:opacity-95 disabled:opacity-60"
              >
                {resuming ? (
                  <HugeiconsIcon icon={Loading03Icon} size={12} className="animate-spin" />
                ) : (
                  <HugeiconsIcon icon={CheckmarkCircle02Icon} size={12} />
                )}
                Continue
              </button>
            </form>
            {resumeError && <p className="text-[10px] text-danger">{resumeError}</p>}
          </div>
        )}

        {/* Toolbar */}
        <div className="flex items-center justify-between gap-2 border-t border-line px-2.5 py-1.5">
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-muted">
              <HugeiconsIcon icon={Clock01Icon} size={11} />
              {formatElapsed(elapsedMs)}
            </span>
            <button
              type="button"
              onClick={() => {
                noteInteraction();
                setFrameKey((key) => key + 1);
                setLoaded(false);
              }}
              aria-label="Reload cloud browser view"
              className="inline-flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] border border-line bg-paper text-ink-soft hover:bg-paper-deep"
            >
              <HugeiconsIcon icon={RefreshIcon} size={12} />
            </button>
            <button
              type="button"
              onClick={handleTakeControl}
              className="inline-flex h-6 items-center gap-1 rounded-[var(--radius-sm)] border border-line bg-paper px-2 text-[10px] font-medium text-ink hover:bg-paper-deep"
            >
              <HugeiconsIcon icon={ArrowUpRight01Icon} size={11} />
              Take Control
            </button>
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="inline-flex h-6 items-center gap-1 rounded-[var(--radius-sm)] border border-line bg-paper px-2 text-[10px] font-medium text-ink hover:bg-paper-deep"
            >
              <HugeiconsIcon icon={MaximizeScreenIcon} size={11} />
              Expand
            </button>
          </div>
          <button
            type="button"
            onClick={() => void closeSession()}
            className="text-[10px] font-medium text-danger hover:underline"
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
          onKeyDown={(event) => {
            if (event.key === "Escape") setExpanded(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-[var(--radius-lg)] border border-line bg-surface shadow-lift">
            <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <HugeiconsIcon icon={Globe02Icon} size={16} className="text-ai" />
                <span className="truncate text-sm font-semibold text-ink">
                  Cloud Browser — Interactive View
                </span>
                {liveOrigin && (
                  <span className="hidden truncate text-[11px] text-muted sm:block">{liveOrigin}</span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleTakeControl}
                  className="inline-flex h-7 items-center gap-1 rounded-[var(--radius-sm)] bg-accent px-2.5 text-[11px] font-medium text-white hover:opacity-95"
                >
                  <HugeiconsIcon icon={ArrowUpRight01Icon} size={12} />
                  Take Control
                </button>
                <button
                  type="button"
                  onClick={() => setExpanded(false)}
                  aria-label="Close expanded browser"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep"
                >
                  <HugeiconsIcon icon={Cancel01Icon} size={18} />
                </button>
              </div>
            </div>
            <iframe
              src={session.liveViewUrl}
              title="Expanded Cloud Browser"
              sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-downloads"
              referrerPolicy="no-referrer"
              className="h-full w-full flex-1 border-0"
            />
          </div>
        </div>
      )}
    </>
  );
}

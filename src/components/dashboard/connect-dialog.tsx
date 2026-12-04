"use client";

import { useCallback, useEffect, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  AlertCircleIcon,
  ArrowRight01Icon,
  CheckmarkCircle02Icon,
  CloudServerIcon,
  DatabaseIcon,
  Link01Icon,
  Loading03Icon,
  LockIcon,
  RefreshIcon,
  Shield01Icon,
  SparklesIcon,
  Unlink02Icon,
  Wifi01Icon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { ModalShell, ModalHeader } from "@/components/dashboard/modal-shell";
import type { ServiceRow, ServiceStatus } from "@/lib/connect/service-status";
import { SERVICE_STATUS_LABEL } from "@/lib/connect/service-status";

interface ConnectStatus {
  configured: boolean;
  connected: boolean;
  projectName: string | null;
  projectId: string | null;
  accountEmail: string | null;
  connectedAt: string | null;
  lastCheckedAt: string | null;
  services: ServiceRow[];
  overall: ServiceStatus;
  byoUnlocked: boolean;
  message?: string;
}

const BENEFITS = [
  {
    icon: DatabaseIcon,
    title: "Your own database, storage & AI",
    titleBn: "নিজের ডেটাবেস, স্টোরেজ ও AI",
    body: "Run notebooks on your CloudHike Postgres, S3 storage and AI gateway.",
  },
  {
    icon: Shield01Icon,
    title: "No platform pricing",
    titleBn: "প্ল্যাটফর্মের প্রাইসিং নেই",
    body: "Your CloudHike usage is billed to your own workspace, not to us.",
  },
  {
    icon: LockIcon,
    title: "Data stays in your backend",
    titleBn: "ডেটা আপনার ব্যাকএন্ডেই থাকে",
    body: "Notes, uploads and schedules are written to your own project.",
  },
  {
    icon: SparklesIcon,
    title: "Full limits bypassed",
    titleBn: "প্ল্যাটফর্মের লিমিট বাইপাস",
    body: "Notebook, AI, schedule and storage caps no longer apply.",
  },
];

const STEPS = [
  {
    title: "Sign in to CloudHike",
    titleBn: "CloudHike-এ সাইন ইন করুন",
    body: "You will see a consent screen with this app's name and permissions.",
  },
  {
    title: "Allow access",
    titleBn: "অ্যাক্সেস দিন",
    body: "We receive a scoped token that can read projects and .env for you.",
  },
  {
    title: "We scan your services",
    titleBn: "আমরা সার্ভিস স্ক্যান করি",
    body: "Postgres, storage, AI and jobs are detected and unlocked automatically.",
  },
];

const STATUS_STYLES: Record<ServiceStatus, string> = {
  ready: "bg-success/15 text-success",
  deploying: "bg-warning/15 text-warning",
  missing: "bg-paper-deep text-muted",
  error: "bg-danger/15 text-danger",
};

interface ConnectDialogProps {
  open: boolean;
  onClose: () => void;
  onStatusChange?: (status: ConnectStatus) => void;
}

/** CloudHike Connect modal: benefits, 3-step flow, service matrix and actions. */
export function ConnectDialog({ open, onClose, onStatusChange }: ConnectDialogProps) {
  const [status, setStatus] = useState<ConnectStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  const loadStatus = useCallback(
    async (refresh: boolean) => {
      const response = await fetch(`/api/connect/status${refresh ? "?refresh=1" : ""}`);
      if (!response.ok) {
        toast.error("CloudHike স্ট্যাটাস লোড করা যায়নি।");
        return;
      }
      const data: unknown = await response.json();
      const next = data as ConnectStatus;
      setStatus(next);
      onStatusChange?.(next);
    },
    [onStatusChange],
  );

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    loadStatus(false)
      .catch(() => toast.error("CloudHike স্ট্যাটাস লোড করা যায়নি।"))
      .finally(() => setLoading(false));
  }, [open, loadStatus]);

  async function handleConnect() {
    setConnecting(true);
    try {
      const response = await fetch("/api/connect/start?format=json");
      if (!response.ok) {
        const data: unknown = await response.json().catch(() => null);
        const message =
          typeof data === "object" && data !== null && "error" in data
            ? (() => {
                const error = (data as { error?: unknown }).error;
                if (typeof error === "object" && error !== null) {
                  const record = error as Record<string, unknown>;
                  return typeof record.messageBn === "string"
                    ? record.messageBn
                    : "CloudHike Connect কনফিগার করা নেই।";
                }
                return "CloudHike Connect কনফিগার করা নেই।";
              })()
            : "CloudHike Connect কনফিগার করা নেই।";
        toast.error(message);
        return;
      }
      const data: unknown = await response.json();
      const url =
        typeof data === "object" && data !== null && "url" in data
          ? (data as { url?: unknown }).url
          : null;
      if (typeof url !== "string") {
        toast.error("CloudHike সংযোগ লিংক পাওয়া যায়নি।");
        return;
      }
      window.location.assign(url);
    } catch {
      toast.error("নেটওয়ার্ক সমস্যা হয়েছে।");
    } finally {
      setConnecting(false);
    }
  }

  async function handleTest() {
    setTesting(true);
    try {
      await loadStatus(true);
    } finally {
      setTesting(false);
    }
  }

  async function handleDisconnect() {
    setDisconnecting(true);
    try {
      const response = await fetch("/api/connect/disconnect", { method: "POST" });
      if (!response.ok) {
        toast.error("সংযোগ বিচ্ছিন্ন করা যায়নি।");
        return;
      }
      const data = (await response.json()) as { status?: ConnectStatus };
      if (data.status) {
        setStatus(data.status);
        onStatusChange?.(data.status);
      }
      setConfirmDisconnect(false);
      toast.success("CloudHike সংযোগ বিচ্ছিন্ন হয়েছে।");
    } catch {
      toast.error("নেটওয়ার্ক সমস্যা হয়েছে।");
    } finally {
      setDisconnecting(false);
    }
  }

  return (
    <ModalShell open={open} onClose={onClose} labelledBy="connect-dialog-title" widthClass="max-w-2xl">
      <ModalHeader
        id="connect-dialog-title"
        title="Connect to CloudHike"
        titleBn="আপনার নিজের CloudHike ব্যাকএন্ড যুক্ত করুন"
        description="Bring your own backend: your database, storage, AI and jobs — billed to your workspace."
      />

      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {BENEFITS.map((benefit) => (
            <div
              key={benefit.title}
              className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-line bg-paper p-3"
            >
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ai-tint text-ai">
                <HugeiconsIcon icon={benefit.icon} size={17} />
              </span>
              <span>
                <span className="block text-xs font-semibold text-ink">{benefit.title}</span>
                <span lang="bn" className="block text-[11px] leading-relaxed text-muted">
                  {benefit.titleBn}
                </span>
              </span>
            </div>
          ))}
        </div>

        <div>
          <h3 className="text-sm font-semibold text-ink">How it works</h3>
          <ol className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title} className="rounded-[var(--radius-md)] border border-line p-3">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-accent-tint text-[11px] font-semibold text-accent-ink">
                  {index + 1}
                </span>
                <p className="mt-1.5 text-xs font-semibold text-ink">{step.title}</p>
                <p lang="bn" className="text-[11px] leading-relaxed text-muted">
                  {step.titleBn}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-ink">Service status</h3>
            {status?.connected ? (
              <button
                type="button"
                onClick={handleTest}
                disabled={testing}
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-line px-2.5 py-1 text-[11px] font-medium text-ink-soft hover:bg-paper-deep disabled:opacity-60"
              >
                <HugeiconsIcon
                  icon={RefreshIcon}
                  size={13}
                  className={testing ? "animate-spin" : undefined}
                />
                Test connection
              </button>
            ) : null}
          </div>

          {loading ? (
            <div className="mt-2 flex items-center gap-2 rounded-[var(--radius-md)] border border-line p-4 text-xs text-muted">
              <HugeiconsIcon icon={Loading03Icon} size={15} className="animate-spin" />
              Scanning services…
            </div>
          ) : status ? (
            <>
              {status.connected ? (
                <div className="mt-2 flex flex-wrap items-center gap-2 rounded-[var(--radius-md)] border border-success/30 bg-success/10 px-3 py-2 text-xs text-ink">
                  <HugeiconsIcon icon={Wifi01Icon} size={15} className="text-success" />
                  <span className="font-semibold">
                    {status.projectName ?? "CloudHike project"}
                  </span>
                  {status.accountEmail ? <span className="text-muted">{status.accountEmail}</span> : null}
                  <span className="rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-medium text-success">
                    BYO unlocked
                  </span>
                </div>
              ) : null}
              {!status.configured && status.message ? (
                <p className="mt-2 flex items-start gap-1.5 rounded-[var(--radius-md)] border border-warning/40 bg-warning/10 p-2.5 text-[11px] leading-relaxed text-ink-soft">
                  <HugeiconsIcon icon={AlertCircleIcon} size={14} className="mt-0.5 shrink-0 text-warning" />
                  {status.message}
                </p>
              ) : null}
              <ul className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {status.services.map((service) => (
                  <li
                    key={service.id}
                    className="rounded-[var(--radius-md)] border border-line bg-surface p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-ink">{service.label}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLES[service.status]}`}
                      >
                        {SERVICE_STATUS_LABEL[service.status].en}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-muted">
                      {service.requirement === "required" ? "Required" : "Optional"}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-ink-soft">{service.note}</p>
                    <p lang="bn" className="text-[11px] leading-relaxed text-muted">
                      {service.noteBn}
                    </p>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3">
        <p className="flex items-center gap-1.5 text-[11px] text-muted">
          <HugeiconsIcon icon={LockIcon} size={13} />
          Token stored encrypted; revoke any time.
        </p>
        <div className="flex items-center gap-2">
          {status?.connected ? (
            confirmDisconnect ? (
              <span className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleDisconnect}
                  disabled={disconnecting}
                  className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] bg-danger px-3 text-xs font-medium text-white disabled:opacity-60"
                >
                  <HugeiconsIcon icon={Unlink02Icon} size={14} />
                  {disconnecting ? "Disconnecting…" : "Confirm disconnect"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDisconnect(false)}
                  className="h-9 rounded-[var(--radius-md)] border border-line px-3 text-xs font-medium text-ink-soft hover:bg-paper-deep"
                >
                  Cancel
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDisconnect(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-line px-3 text-xs font-medium text-danger hover:bg-danger/10"
              >
                <HugeiconsIcon icon={Unlink02Icon} size={14} />
                Disconnect
              </button>
            )
          ) : null}
          <button
            type="button"
            onClick={handleConnect}
            disabled={!status?.configured || connecting}
            title={status && !status.configured ? "CloudHike Connect is not configured" : undefined}
            className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-md)] bg-ai px-4 text-sm font-medium text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {connecting ? (
              <HugeiconsIcon icon={Loading03Icon} size={16} className="animate-spin" />
            ) : status?.connected ? (
              <HugeiconsIcon icon={Link01Icon} size={16} />
            ) : (
              <HugeiconsIcon icon={CloudServerIcon} size={16} />
            )}
            <span>
              {status?.connected ? "Reconnect" : "Connect CloudHike"}
              <HugeiconsIcon icon={ArrowRight01Icon} size={14} className="ml-1 inline" />
            </span>
          </button>
        </div>
      </footer>
    </ModalShell>
  );
}

export function FloatingConnectBadge({ connected }: { connected: boolean }) {
  if (!connected) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-success/30 bg-success/10 px-2 py-0.5 text-[10px] font-medium text-success">
      <HugeiconsIcon icon={CheckmarkCircle02Icon} size={12} />
      BYO backend
    </span>
  );
}

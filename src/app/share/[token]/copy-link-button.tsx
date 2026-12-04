"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Copy01Icon, Tick02Icon } from "@hugeicons/core-free-icons";

interface CopyLinkButtonProps {
  url: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
}

/**
 * Clipboard access can fail on insecure origins or when permission is denied;
 * fall back to a temporary selection of the URL instead of silently failing.
 */
async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // fall through to the legacy path
  }

  try {
    const input = document.createElement("textarea");
    input.value = value;
    input.setAttribute("readonly", "");
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.appendChild(input);
    input.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(input);
    return ok;
  } catch {
    return false;
  }
}

export function CopyLinkButton({
  url,
  label = "Copy link",
  copiedLabel = "Copied",
  className,
}: CopyLinkButtonProps) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  async function handleCopy() {
    const ok = await copyText(url);
    setCopied(ok);
    setFailed(!ok);
    if (ok) {
      window.setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-label={copied ? copiedLabel : label}
      className={
        className ??
        "inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-line bg-surface px-3 text-xs font-medium text-ink transition-colors hover:bg-paper-deep"
      }
    >
      <HugeiconsIcon icon={copied ? Tick02Icon : Copy01Icon} size={16} strokeWidth={1.8} />
      <span>{copied ? copiedLabel : label}</span>
      <span role="status" aria-live="polite" className="sr-only">
        {copied ? "Link copied to clipboard" : failed ? "Copy failed, select the link manually" : ""}
      </span>
    </button>
  );
}

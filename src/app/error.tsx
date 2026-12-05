"use client";

import { useEffect } from "react";
import Link from "next/link";

const RELOAD_KEY = "pl_chunk_auto_reload_ts";

function isRecoverableClientLoadError(error: Error): boolean {
  const msg = `${error.name} ${error.message}`.toLowerCase();
  return (
    msg.includes("chunkloaderror") ||
    msg.includes("loading chunk") ||
    msg.includes("dynamically imported module") ||
    msg.includes("importing a module script failed") ||
    msg.includes("failed to fetch") ||
    msg.includes("load failed")
  );
}

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!isRecoverableClientLoadError(error)) return;
    try {
      const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? "0");
      const now = Date.now();
      if (now - last > 10_000) {
        sessionStorage.setItem(RELOAD_KEY, String(now));
        window.location.reload();
      }
    } catch {
      // Ignore sessionStorage errors in restricted contexts
    }
  }, [error]);

  return (
    <main className="flex min-h-app flex-col items-center justify-center bg-paper px-4 text-center text-ink">
      <div className="max-w-md space-y-4 rounded-[var(--radius-lg)] border border-line bg-surface p-6 shadow-paper">
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p lang="bn" className="text-sm text-ink-soft">
          দুঃখিত, একটি অপ্রত্যাশিত সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-center">
          <button
            type="button"
            onClick={() => {
              reset();
              window.location.reload();
            }}
            className="inline-flex h-11 items-center justify-center rounded-[var(--radius-md)] bg-accent px-5 text-sm font-medium text-white transition-opacity hover:opacity-90 sm:h-10"
          >
            Try again
          </button>
          <Link
            href="/dashboard"
            className="inline-flex h-11 items-center justify-center rounded-[var(--radius-md)] border border-line px-5 text-sm font-medium text-ink-soft hover:bg-paper-deep sm:h-10"
          >
            Dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}

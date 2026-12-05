"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Intentionally minimal client boundary; server errors are logged via lib/log.ts
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-paper px-4 text-center text-ink">
      <div className="max-w-md space-y-4 rounded-[var(--radius-lg)] border border-line bg-surface p-6 shadow-paper">
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p lang="bn" className="text-sm text-ink-soft">
          দুঃখিত, একটি অপ্রত্যাশিত সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।
        </p>
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              reset();
              window.location.reload();
            }}
            className="inline-flex h-10 items-center justify-center rounded-[var(--radius-md)] bg-accent px-4 text-sm font-medium text-white transition-opacity hover:opacity-90"
          >
            Try again
          </button>
          <a
            href="/dashboard"
            className="inline-flex h-10 items-center justify-center rounded-[var(--radius-md)] border border-line px-4 text-sm font-medium text-ink-soft hover:bg-paper-deep"
          >
            Dashboard
          </a>
        </div>
      </div>
    </main>
  );
}

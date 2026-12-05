import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon, Search01Icon } from "@hugeicons/core-free-icons";

export default function NotFound() {
  return (
    <main className="flex min-h-app flex-col items-center justify-center bg-paper px-4 text-center text-ink">
      <div className="w-full max-w-md">
        {/* An empty ruled sheet — the notebook has no page here. */}
        <div
          aria-hidden="true"
          className="relative mx-auto mb-6 aspect-[3/2] w-full overflow-hidden rounded-[var(--radius-lg)] border border-line bg-surface shadow-paper"
          style={{
            backgroundImage:
              "repeating-linear-gradient(to bottom, transparent 0 23px, var(--line) 23px 24px)",
            backgroundPosition: "0 12px",
          }}
        >
          <span className="absolute left-1/2 top-1/2 inline-flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-surface text-muted shadow-lift">
            <HugeiconsIcon icon={Search01Icon} size={24} strokeWidth={1.8} />
          </span>
        </div>

        <p className="text-app-xs font-semibold uppercase tracking-[0.16em] text-accent">Error 404</p>
        <h1 className="mt-2 text-app-2xl font-semibold tracking-tight">This page isn&apos;t in the notebook</h1>
        <p lang="bn" className="mt-2 text-app-base leading-[1.7] text-ink-soft">
          আপনি যে পেজটি খুঁজছেন তা পাওয়া যায়নি অথবা সরিয়ে ফেলা হয়েছে।
        </p>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Link
            href="/dashboard"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] bg-accent px-5 text-app-base font-semibold text-white transition-opacity hover:opacity-95"
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} size={17} strokeWidth={1.8} />
            Back to your notebooks
          </Link>
          <Link
            href="/"
            className="inline-flex h-11 items-center justify-center rounded-[var(--radius-md)] border border-line-strong bg-surface px-5 text-app-base font-medium text-ink transition-colors hover:bg-paper-deep"
          >
            Go home
          </Link>
        </div>
      </div>
    </main>
  );
}

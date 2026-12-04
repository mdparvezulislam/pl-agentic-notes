import Link from "next/link";
import { ThemeToggle } from "@/components/common/theme-toggle";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <header className="border-b border-line bg-surface/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] bg-accent text-sm font-semibold text-white">
              PL
            </span>
            <span className="text-base font-semibold tracking-tight">PL Agentic Notebook</span>
          </div>
          <div className="flex items-center gap-2.5 sm:gap-3">
            <Link
              href="/login"
              className="rounded-[var(--radius-md)] border border-line bg-surface px-3.5 py-2 text-sm font-medium text-ink-soft transition-colors hover:bg-paper-deep"
            >
              Sign In
            </Link>
            <Link
              href="/dashboard"
              className="rounded-[var(--radius-md)] bg-accent px-3.5 py-2 text-sm font-medium text-white transition-opacity hover:opacity-95"
            >
              Dashboard
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-16 sm:px-6">
        <div className="max-w-2xl space-y-6">
          <p className="inline-flex items-center gap-2 rounded-full border border-line bg-ai-tint px-3 py-1 text-xs font-medium text-ai">
            Projukti Labs · Paper &amp; Ink Workspace
          </p>
          <h1 className="text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
            Write, sketch, and research in one Bangla-English AI notebook.
          </h1>
          <p lang="bn" className="text-base text-ink-soft sm:text-lg">
            লেকচার নোট, প্রজেক্ট প্ল্যান, বাংলা ভয়েস-টু-টেক্সট এবং লাইভ ওয়েব রিসার্চ—সবকিছু একটি
            স্মার্ট ডিজিটাল নোটবুকে।
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/register"
              className="inline-flex h-11 items-center rounded-[var(--radius-md)] bg-accent px-5 text-sm font-medium text-white shadow-sm transition-opacity hover:opacity-95"
            >
              Start Free
            </Link>
            <Link
              href="/login"
              className="inline-flex h-11 items-center rounded-[var(--radius-md)] border border-line-strong bg-surface px-5 text-sm font-medium text-ink transition-colors hover:bg-paper-deep"
            >
              Sign In
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

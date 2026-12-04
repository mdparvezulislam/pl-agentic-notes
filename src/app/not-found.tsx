import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-paper px-4 text-center text-ink">
      <div className="max-w-md space-y-4 rounded-[var(--radius-lg)] border border-line bg-surface p-6 shadow-paper">
        <p className="text-sm font-semibold text-accent">404</p>
        <h1 className="text-xl font-semibold">Page not found</h1>
        <p lang="bn" className="text-sm text-ink-soft">
          আপনি যে পেজটি খুঁজছেন তা পাওয়া যায়নি।
        </p>
        <Link
          href="/"
          className="inline-flex h-10 items-center justify-center rounded-[var(--radius-md)] bg-accent px-4 text-sm font-medium text-white transition-opacity hover:opacity-90"
        >
          Back to home
        </Link>
      </div>
    </main>
  );
}

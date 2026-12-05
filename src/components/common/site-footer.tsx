import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { Books01Icon, CloudIcon, Note01Icon } from "@hugeicons/core-free-icons";

const YEAR = new Date().getUTCFullYear();

/**
 * Shared marketing footer (landing + pricing). Server component: zero client
 * JS added to the public routes.
 */
export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 md:flex-row md:items-start md:justify-between">
        <div className="max-w-sm">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] bg-accent text-sm font-semibold text-white">
              PL
            </span>
            <span className="text-app-base font-semibold tracking-tight sm:text-app-lg">
              PL Agentic Notebook
            </span>
          </div>
          <p lang="bn" className="mt-3 text-app-base leading-[1.75] text-ink-soft">
            প্রযুক্তি ল্যাবসের এজেন্টিক নোটবুক — বাংলা ও ইংরেজিতে স্মার্ট নোট, ড্রয়িং ও AI রিসার্চ।
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted">
            <span className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-1">
              <HugeiconsIcon icon={CloudIcon} size={13} strokeWidth={1.8} />
              Cloud-first
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-1">
              <HugeiconsIcon icon={Books01Icon} size={13} strokeWidth={1.8} />
              Paper templates
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-1">
              <HugeiconsIcon icon={Note01Icon} size={13} strokeWidth={1.8} />
              Agent notes
            </span>
          </div>
        </div>

        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-10 gap-y-6 text-app-base sm:grid-cols-3">
          <div>
            <p className="text-app-xs font-semibold uppercase tracking-wide text-muted">Product</p>
            <ul className="mt-2 space-y-0.5 sm:space-y-1.5">
              <li>
                <a href="/#features" className="inline-flex min-h-[44px] items-center text-ink-soft hover:text-ink hover:underline sm:min-h-0 sm:py-1.5">
                  Features
                </a>
              </li>
              <li>
                <a href="/#templates" className="inline-flex min-h-[44px] items-center text-ink-soft hover:text-ink hover:underline sm:min-h-0 sm:py-1.5">
                  Templates
                </a>
              </li>
              <li>
                <Link href="/pricing" className="inline-flex min-h-[44px] items-center text-ink-soft hover:text-ink hover:underline sm:min-h-0 sm:py-1.5">
                  Pricing
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-app-xs font-semibold uppercase tracking-wide text-muted">Account</p>
            <ul className="mt-2 space-y-0.5 sm:space-y-1.5">
              <li>
                <Link href="/login" className="inline-flex min-h-[44px] items-center text-ink-soft hover:text-ink hover:underline sm:min-h-0 sm:py-1.5">
                  Sign in
                </Link>
              </li>
              <li>
                <Link href="/register" className="inline-flex min-h-[44px] items-center text-ink-soft hover:text-ink hover:underline sm:min-h-0 sm:py-1.5">
                  Create account
                </Link>
              </li>
              <li>
                <Link href="/forgot-password" className="inline-flex min-h-[44px] items-center text-ink-soft hover:text-ink hover:underline sm:min-h-0 sm:py-1.5">
                  Forgot password
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-app-xs font-semibold uppercase tracking-wide text-muted">Help</p>
            <ul className="mt-2 space-y-0.5 sm:space-y-1.5">
              <li>
                <a href="/#faq" className="inline-flex min-h-[44px] min-w-[44px] items-center text-ink-soft hover:text-ink hover:underline sm:min-h-0 sm:min-w-0 sm:py-1.5">
                  FAQ
                </a>
              </li>
              <li>
                <a href="mailto:support@projuktilabs.com" className="inline-flex min-h-[44px] items-center text-ink-soft hover:text-ink hover:underline sm:min-h-0 sm:py-1.5">
                  Support
                </a>
              </li>
            </ul>
          </div>
        </nav>
      </div>

      <div className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-1.5 px-4 py-5 pb-safe text-app-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>© {YEAR} PL Agentic Notebook · by Projukti Labs</p>
          <p lang="bn">বাংলাদেশের শিক্ষার্থী, শিক্ষক ও ক্রিয়েটরদের জন্য তৈরি।</p>
        </div>
      </div>
    </footer>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { MobileAppNav } from "@/components/common/mobile-app-nav";

export interface PageShellProps {
  /** Page title. English tool label per the Bangla-first rule. */
  title: string;
  /** Bangla helper line under the large title. */
  subtitleBn?: string;
  /** Where the back control goes. Omit to hide it. */
  backHref?: string;
  /** Back control label for screen readers. */
  backLabel?: string;
  /** Right-hand header controls (theme toggle, primary action …). */
  actions?: React.ReactNode;
  /** Extra content rendered under the large title (chips, meters …). */
  intro?: React.ReactNode;
  /** Rendered only on desktop, next to the title in the header bar. */
  headerAside?: React.ReactNode;
  /** Content max width. Defaults to the standard app column. */
  maxWidth?: string;
  /** Bottom tab bar for mobile. Defaults to on. */
  showTabBar?: boolean;
  children: React.ReactNode;
}

/**
 * The one shell every signed-in screen shares.
 *
 * Desktop: a compact toolbar (back · title · controls) like a native app.
 * Mobile: the same toolbar plus an iOS-style large title that scrolls with
 * the content, and a bottom tab bar that clears the home indicator.
 */
export function PageShell({
  title,
  subtitleBn,
  backHref,
  backLabel = "Go back",
  actions,
  intro,
  headerAside,
  maxWidth = "max-w-5xl",
  showTabBar = true,
  children,
}: PageShellProps) {
  // Native pattern: the compact nav-bar title only appears once the large
  // title has scrolled away, so the two never compete at rest.
  const [condensed, setCondensed] = useState(false);

  useEffect(() => {
    const onScroll = () => setCondensed(window.scrollY > 28);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="flex min-h-app flex-col bg-paper text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 pt-safe backdrop-blur-md supports-[backdrop-filter]:bg-surface/80">
        <div className={`mx-auto flex h-12 max-w-full items-center gap-2 px-3 sm:h-14 sm:px-6 ${maxWidth}`}>
          {backHref ? (
            <Link
              href={backHref}
              aria-label={backLabel}
              className="-ml-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] text-ink-soft transition-colors hover:bg-paper-deep hover:text-ink"
            >
              <HugeiconsIcon icon={ArrowLeft01Icon} size={20} strokeWidth={1.8} />
            </Link>
          ) : null}

          <div className="min-w-0 flex-1">
            {/* Compact title: mobile only, fades in as the H1 scrolls away. */}
            <p
              className={`truncate text-app-base font-semibold tracking-tight transition-opacity duration-150 sm:hidden ${
                condensed ? "opacity-100" : "opacity-0"
              }`}
            >
              {title}
            </p>
          </div>

          {headerAside ? <div className="hidden lg:block">{headerAside}</div> : null}

          {actions ? (
            <div className="flex shrink-0 items-center gap-1.5">{actions}</div>
          ) : null}
        </div>
      </header>

      <main className={`mx-auto w-full max-w-full flex-1 px-4 pb-28 pt-4 sm:px-6 sm:pb-12 sm:pt-6 ${maxWidth}`}>
        {/* The one H1 for the screen. On phones it reads as an iOS large
            title; on desktop it is the page heading of a desktop app. */}
        <h1 className="text-app-3xl font-semibold tracking-tight text-ink sm:text-app-2xl">
          {title}
        </h1>
        {subtitleBn ? (
          <p lang="bn" className="mt-1 max-w-2xl text-app-base leading-[1.7] text-ink-soft">
            {subtitleBn}
          </p>
        ) : null}
        {intro ? <div className="mt-4">{intro}</div> : null}

        <div className="mt-5 sm:mt-6">{children}</div>
      </main>

      {showTabBar ? <MobileAppNav /> : null}
    </div>
  );
}

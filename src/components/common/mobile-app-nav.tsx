"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Calendar03Icon,
  Note01Icon,
  Settings02Icon,
  SparklesIcon,
} from "@hugeicons/core-free-icons";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Notes", icon: Note01Icon, exact: true },
  { href: "/dashboard/schedules", label: "Schedules", icon: Calendar03Icon, exact: false },
  { href: "/dashboard/billing", label: "Pro", icon: SparklesIcon, exact: false },
  { href: "/dashboard/settings", label: "Settings", icon: Settings02Icon, exact: false },
] as const;

/**
 * Bottom tab bar. On phones this is the primary navigation, so it follows the
 * native pattern: fixed to the bottom, clears the home indicator, and marks the
 * active tab with a tinted pill plus a weight change (no colour-only signal).
 */
export function MobileAppNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="App navigation"
      className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-2 pt-1.5 backdrop-blur-lg supports-[backdrop-filter]:bg-surface/85 md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
        {NAV_ITEMS.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-[var(--radius-md)] px-1 py-1.5 text-app-2xs font-medium transition-all duration-150 active:scale-95 ${
                active
                  ? "bg-accent-tint text-accent-ink"
                  : "text-muted hover:bg-paper-deep hover:text-ink-soft"
              }`}
            >
              {active ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-5 top-0 h-0.5 rounded-full bg-accent"
                />
              ) : null}
              <HugeiconsIcon
                icon={item.icon}
                size={20}
                strokeWidth={active ? 2.1 : 1.7}
                aria-hidden="true"
              />
              <span className={active ? "font-semibold" : ""}>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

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

export function MobileAppNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Mobile app navigation"
      className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-2 pt-1.5 backdrop-blur-md md:hidden"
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
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-[var(--radius-md)] px-2 py-1 text-[11px] font-medium transition-colors ${
                active
                  ? "bg-accent-tint/80 text-accent-ink"
                  : "text-ink-soft hover:bg-paper-deep hover:text-ink"
              }`}
            >
              <HugeiconsIcon icon={item.icon} size={18} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

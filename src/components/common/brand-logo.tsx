import Link from "next/link";

export interface BrandLogoProps {
  href?: string;
  compactLabel?: string;
  fullLabel?: string;
  showByline?: boolean;
}

/** Minimal folded-paper + marigold corner + teal ink emblem for Porjukti Agentic Notes. */
export function BrandMarkSvg({ className = "h-8 w-8 shrink-0" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="36" height="36" rx="9" fill="#FBF7EE" stroke="#E6DDCE" strokeWidth="1.2" />
      <path
        d="M9 6.5H21.2L27 12.3V28.5C27 29.328 26.328 30 25.5 30H9C8.172 30 7.5 29.328 7.5 28.5V8C7.5 7.172 8.172 6.5 9 6.5Z"
        fill="#FFFFFF"
        stroke="#1B1712"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M21 6.5V12.5H27L21 6.5Z"
        fill="#D98324"
        stroke="#1B1712"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M20.2 13.4C20.5 15 21.1 15.6 22.7 15.9C21.1 16.2 20.5 16.8 20.2 18.4C19.9 16.8 19.3 16.2 17.7 15.9C19.3 15.6 19.9 15 20.2 13.4Z"
        fill="#0F766E"
      />
      <path
        d="M12.5 25L14 19.5L18.2 17.2L16 21.5L12.5 25Z"
        fill="#0F766E"
        stroke="#0F766E"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BrandLogo({
  href = "/",
  compactLabel = "Porjukti Notes",
  fullLabel = "Porjukti Agentic Notes",
  showByline = false,
}: BrandLogoProps) {
  return (
    <Link
      href={href}
      aria-label={`${fullLabel} home`}
      className="group flex min-h-[44px] min-w-0 shrink-0 items-center gap-2.5 sm:min-h-0"
    >
      <BrandMarkSvg className="h-8 w-8 shrink-0 transition-transform duration-150 group-hover:scale-105 motion-reduce:transform-none" />
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-sm font-semibold tracking-tight text-ink sm:hidden">
          {compactLabel}
        </span>
        <span className="hidden truncate text-base font-semibold tracking-tight text-ink sm:block">
          {fullLabel}
        </span>
        {showByline ? (
          <span className="hidden text-[10px] font-medium text-muted sm:block">
            by Projukti Labs
          </span>
        ) : null}
      </span>
    </Link>
  );
}

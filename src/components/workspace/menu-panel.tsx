"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import type { IconSvgElement } from "@hugeicons/react";

type MenuAlign = "left" | "right";

interface MenuPanelProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  align?: MenuAlign;
  label: string;
  className?: string;
}

/**
 * Accessible dropdown surface: roving-free menu, Escape closes, outside click
 * closes, focus is moved to the first item on open (no focus trap).
 */
export function MenuPanel({
  open,
  onClose,
  children,
  align = "right",
  label,
  className = "",
}: MenuPanelProps) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const node = ref.current;
    const firstItem = node?.querySelector<HTMLElement>('[role="menuitem"]:not([disabled])');
    firstItem?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!node || !(event.target instanceof Node) || node.contains(event.target)) return;
      // Let the trigger's own toggle handler manage open/close — otherwise the
      // menu closes on pointerdown and the click re-opens it ("stuck open" bug).
      if (
        event.target instanceof Element &&
        event.target.closest("[aria-haspopup='menu']")
      ) {
        return;
      }
      onClose();
    };
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      ref={ref}
      role="menu"
      aria-label={label}
      className={`absolute top-full z-50 mt-1.5 max-h-[min(78vh,560px)] min-w-[11rem] max-w-[calc(100vw-16px)] overflow-y-auto rounded-[var(--radius-md)] border border-line bg-surface p-1.5 shadow-lift ${
        align === "right" ? "right-0" : "left-0"
      } ${className}`}
    >
      {children}
    </div>
  );
}

interface MenuItemProps {
  children: ReactNode;
  icon?: IconSvgElement;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
  shortcut?: string;
}

export function MenuItem({
  children,
  icon,
  onSelect,
  danger = false,
  disabled = false,
  shortcut,
}: MenuItemProps) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onSelect}
      className={`flex min-h-10 w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-xs outline-none focus-visible:bg-paper-deep sm:min-h-0 sm:py-1.5 ${
        danger ? "text-danger hover:bg-danger/10" : "text-ink hover:bg-paper-deep"
      } disabled:cursor-not-allowed disabled:opacity-40`}
    >
      {icon && <HugeiconsIcon icon={icon} size={15} className="shrink-0" />}
      <span className="flex-1 truncate">{children}</span>
      {shortcut && <span className="shrink-0 text-[11px] text-muted">{shortcut}</span>}
    </button>
  );
}

export function MenuSeparator() {
  return <div role="separator" className="my-1 border-t border-line" />;
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return (
    <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
      {children}
    </p>
  );
}

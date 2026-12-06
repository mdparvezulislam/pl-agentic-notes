import { memo, type CSSProperties } from "react";
import { PAGE_HEIGHT, PAGE_WIDTH } from "@/lib/notebooks/geometry";
import { PAGE_TEMPLATES } from "@/lib/notebooks/templates";
import type { CanvasElement } from "@/store/use-notebook-doc";

interface PageThumbnailProps {
  templateId: string;
  elements: CanvasElement[];
  className?: string;
}

function patternStyle(pattern: string): CSSProperties | null {
  switch (pattern) {
    case "lined":
      return {
        backgroundImage: "linear-gradient(to bottom, transparent 6px, var(--canvas-line) 7px)",
        backgroundSize: "100% 7px",
      };
    case "grid":
      return {
        backgroundImage:
          "linear-gradient(to right, var(--canvas-line) 1px, transparent 1px), linear-gradient(to bottom, var(--canvas-line) 1px, transparent 1px)",
        backgroundSize: "9px 9px",
      };
    case "dotted":
      return {
        backgroundImage: "radial-gradient(var(--canvas-line) 1px, transparent 1px)",
        backgroundSize: "8px 8px",
      };
    default:
      return null;
  }
}

const TYPE_CLASS: Record<string, string> = {
  stroke: "rounded-full bg-canvas-ink/45",
  text: "rounded-[1px] bg-canvas-ink/30",
  sticky: "rounded-[1px] bg-[var(--sticky-yellow)]",
  shape: "rounded-[1px] border border-canvas-ink/50",
  image: "rounded-[1px] bg-info/30",
  file: "rounded-[1px] bg-paper-deep",
  table: "rounded-[1px] bg-line",
  list: "rounded-[1px] bg-canvas-ink/20",
  code: "rounded-[1px] bg-canvas-ink/70",
  equation: "rounded-[1px] bg-accent-tint",
  link: "rounded-[1px] bg-ai-tint",
  divider: "bg-canvas-ink/40",
  diagram: "rounded-[1px] border border-ai/50 bg-ai-tint/60",
};

/**
 * Miniature page preview rendered with CSS only: the template pattern, its
 * paper tint and a tiny footprint for every element. No html-to-image needed.
 */
export const PageThumbnail = memo(function PageThumbnail({
  templateId,
  elements,
  className = "",
}: PageThumbnailProps) {
  const template = PAGE_TEMPLATES.find((t) => t.id === templateId) ?? PAGE_TEMPLATES[0];
  const pattern = patternStyle(template.pattern);
  const visible = elements.slice(0, 60);

  return (
    <div
      className={`relative overflow-hidden rounded-[var(--radius-sm)] border border-line ${className}`}
      style={{ backgroundColor: "var(--canvas-paper)" }}
      aria-hidden="true"
    >
      <div
        className="page-tint absolute inset-0"
        style={{ "--page-tint": template.paperTint } as CSSProperties}
      >
        {pattern && <div className="absolute inset-0 opacity-70 dark:opacity-50" style={pattern} />}

        {/* Cornell / planner-ish structural guides */}
        {(template.pattern === "cornell" || template.pattern === "kanban" || template.pattern === "planner") && (
          <>
            <div className="absolute inset-x-0 top-[12%] border-t border-danger/30" />
            <div className="absolute inset-y-0 left-1/4 border-l border-danger/30" />
            <div className="absolute inset-x-0 bottom-[16%] border-t border-line-strong" />
          </>
        )}
        {template.pattern === "cq" && (
          <>
            <div className="absolute inset-x-[6%] top-[6%] h-[22%] rounded-[2px] border border-accent/40 bg-accent-tint/30" />
            <div className="absolute inset-x-[6%] top-[32%] h-[26%] rounded-[2px] border border-line" />
            <div className="absolute inset-x-[6%] top-[62%] h-[28%] rounded-[2px] border border-line" />
          </>
        )}
      </div>

      {visible.map((el) => {
        const left = `${Math.max(0, Math.min(100, (el.x / PAGE_WIDTH) * 100))}%`;
        const top = `${Math.max(0, Math.min(100, (el.y / PAGE_HEIGHT) * 100))}%`;
        const width = `${Math.max(1.5, Math.min(100, (el.width / PAGE_WIDTH) * 100))}%`;
        const height = `${Math.max(1, Math.min(100, (el.height / PAGE_HEIGHT) * 100))}%`;
        const isStroke = el.type === "stroke";
        return (
          <div
            key={el.id}
            className={`absolute ${TYPE_CLASS[el.type] ?? "bg-canvas-ink/25"}`}
            style={{
              left,
              top,
              width,
              height: isStroke ? 2 : height,
              ...(el.style.stickyColor
                ? { backgroundColor: `var(--sticky-${el.style.stickyColor})` }
                : {}),
            }}
          />
        );
      })}
    </div>
  );
});

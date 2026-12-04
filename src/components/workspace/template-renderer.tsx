import type { CSSProperties } from "react";
import { PAGE_TEMPLATES } from "@/lib/notebooks/templates";

interface TemplateRendererProps {
  templateId: string;
}

/**
 * Renders the page template pattern + paper tint.
 * The tint goes through `--page-tint` so `.page-tint` can blend it into the
 * active (light/dark) canvas paper — a coloured template never falls back to
 * a blank white page in dark mode.
 */
export function TemplateRenderer({ templateId }: TemplateRendererProps) {
  const tpl = PAGE_TEMPLATES.find((t) => t.id === templateId) ?? PAGE_TEMPLATES[1];
  const style = { "--page-tint": tpl.paperTint } as CSSProperties;

  return (
    <div
      className="page-tint pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
      style={style}
      aria-hidden="true"
    >
      {tpl.pattern === "lined" && (
        <div
          className="h-full w-full opacity-70 dark:opacity-40"
          style={{
            backgroundImage:
              "linear-gradient(to bottom, transparent 31px, var(--canvas-line) 32px)",
            backgroundSize: "100% 32px",
          }}
        />
      )}

      {tpl.pattern === "grid" && (
        <div
          className="h-full w-full opacity-75 dark:opacity-40"
          style={{
            backgroundImage:
              "linear-gradient(to right, var(--canvas-line) 1px, transparent 1px), linear-gradient(to bottom, var(--canvas-line) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />
      )}

      {tpl.pattern === "dotted" && (
        <div
          className="h-full w-full opacity-80 dark:opacity-50"
          style={{
            backgroundImage: "radial-gradient(var(--canvas-line) 1.25px, transparent 1.25px)",
            backgroundSize: "20px 20px",
          }}
        />
      )}

      {tpl.pattern === "cornell" && (
        <div className="flex h-full flex-col">
          <div className="h-20 border-b-2 border-danger/30 px-6 pt-6">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
              Topic / Date
            </span>
          </div>
          <div className="flex flex-1">
            <div className="w-1/4 border-r-2 border-danger/30 p-4">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                Cues
              </span>
            </div>
            <div
              className="flex-1 opacity-60 dark:opacity-30"
              style={{
                backgroundImage:
                  "linear-gradient(to bottom, transparent 31px, var(--canvas-line) 32px)",
                backgroundSize: "100% 32px",
              }}
            />
          </div>
          <div className="h-28 border-t-2 border-line-strong bg-paper/20 p-4">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
              Summary
            </span>
          </div>
        </div>
      )}

      {tpl.pattern === "planner" && (
        <div className="grid h-full grid-cols-2 gap-4 p-8">
          <div className="rounded-[var(--radius-md)] border border-line bg-paper/20 p-3">
            <span className="text-xs font-semibold text-accent">Top Priorities</span>
          </div>
          <div className="rounded-[var(--radius-md)] border border-line bg-paper/20 p-3">
            <span className="text-xs font-semibold text-ai">Schedule</span>
          </div>
          <div className="col-span-2 rounded-[var(--radius-md)] border border-line bg-paper/10 p-3">
            <span className="text-xs font-semibold text-muted">Notes &amp; Reflections</span>
          </div>
        </div>
      )}

      {tpl.pattern === "cq" && (
        <div className="flex h-full flex-col gap-4 p-8">
          <div className="h-28 rounded-[var(--radius-md)] border border-accent/40 bg-accent-tint/20 p-3">
            <span lang="bn" className="text-xs font-semibold text-accent-ink">
              উদ্দীপক (Stimulus)
            </span>
          </div>
          <div className="grid flex-1 grid-cols-2 gap-4">
            <div className="rounded-[var(--radius-md)] border border-line p-3">
              <span lang="bn" className="text-xs font-semibold text-muted">
                ক ও খ (জ্ঞান ও অনুধাবন)
              </span>
            </div>
            <div className="rounded-[var(--radius-md)] border border-line p-3">
              <span lang="bn" className="text-xs font-semibold text-muted">
                গ ও ঘ (প্রয়োগ ও উচ্চতর দক্ষতা)
              </span>
            </div>
          </div>
        </div>
      )}

      {tpl.pattern === "kanban" && (
        <div className="grid h-full grid-cols-3 gap-4 p-8">
          <div className="rounded-[var(--radius-md)] border border-line bg-paper/20 p-3">
            <span className="text-xs font-semibold text-muted">To Do</span>
          </div>
          <div className="rounded-[var(--radius-md)] border border-line bg-accent-tint/15 p-3">
            <span className="text-xs font-semibold text-accent-ink">In Progress</span>
          </div>
          <div className="rounded-[var(--radius-md)] border border-line bg-ai-tint/20 p-3">
            <span className="text-xs font-semibold text-ai">Done</span>
          </div>
        </div>
      )}
    </div>
  );
}

import type { PageTemplateDef } from "@/lib/notebooks/templates";

export function TemplatePreview({ template }: { template: PageTemplateDef }) {
  return (
    <div
      className="relative h-24 w-full overflow-hidden rounded-[var(--radius-sm)] border border-line"
      style={{ backgroundColor: template.paperTint }}
      aria-hidden="true"
    >
      {template.pattern === "lined" && (
        <div className="flex h-full flex-col justify-evenly px-2 py-2">
          <div className="h-px w-full bg-[#CBD5E1]" />
          <div className="h-px w-full bg-[#CBD5E1]" />
          <div className="h-px w-full bg-[#CBD5E1]" />
          <div className="h-px w-full bg-[#CBD5E1]" />
          <div className="h-px w-full bg-[#CBD5E1]" />
        </div>
      )}
      {template.pattern === "grid" && (
        <div
          className="h-full w-full"
          style={{
            backgroundImage:
              "linear-gradient(to right, #E2E8F0 1px, transparent 1px), linear-gradient(to bottom, #E2E8F0 1px, transparent 1px)",
            backgroundSize: "12px 12px",
          }}
        />
      )}
      {template.pattern === "dotted" && (
        <div
          className="h-full w-full"
          style={{
            backgroundImage: "radial-gradient(#94A3B8 1px, transparent 1px)",
            backgroundSize: "10px 10px",
          }}
        />
      )}
      {template.pattern === "cornell" && (
        <div className="flex h-full flex-col">
          <div className="h-4 border-b border-[#F87171]/60 bg-[#FEF2F2]/60" />
          <div className="flex flex-1">
            <div className="w-1/3 border-r border-[#F87171]/60" />
            <div className="flex flex-1 flex-col justify-evenly px-1.5">
              <div className="h-px bg-[#CBD5E1]" />
              <div className="h-px bg-[#CBD5E1]" />
              <div className="h-px bg-[#CBD5E1]" />
            </div>
          </div>
          <div className="h-3.5 border-t border-[#CBD5E1] bg-[#F8FAFC]" />
        </div>
      )}
      {template.pattern === "planner" && (
        <div className="grid h-full grid-cols-2 gap-1 p-1.5">
          <div className="rounded-[3px] border border-[#D98324]/30 bg-[#FEF3C7]/40" />
          <div className="rounded-[3px] border border-[#0F766E]/30 bg-[#CCFBF1]/40" />
          <div className="col-span-2 rounded-[3px] border border-[#CBD5E1] bg-white/70" />
        </div>
      )}
      {template.pattern === "cq" && (
        <div className="flex h-full flex-col gap-1 p-1.5">
          <div className="h-4 rounded-[3px] border border-[#D98324]/40 bg-[#FEF3C7]/50" />
          <div className="grid flex-1 grid-cols-2 gap-1">
            <div className="rounded-[3px] border border-[#CBD5E1]" />
            <div className="rounded-[3px] border border-[#CBD5E1]" />
          </div>
        </div>
      )}
      {template.pattern === "kanban" && (
        <div className="grid h-full grid-cols-3 gap-1 p-1.5">
          <div className="rounded-[3px] border border-[#CBD5E1] bg-[#F1F5F9]" />
          <div className="rounded-[3px] border border-[#CBD5E1] bg-[#FEF3C7]/50" />
          <div className="rounded-[3px] border border-[#CBD5E1] bg-[#DCFCE7]/50" />
        </div>
      )}
    </div>
  );
}

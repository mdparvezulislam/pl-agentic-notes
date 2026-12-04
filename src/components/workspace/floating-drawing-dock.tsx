"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  RedoIcon,
  UndoIcon,
} from "@hugeicons/core-free-icons";
import {
  useNotebookDoc,
  type ActiveTool,
  type DockPosition,
  type StickyColorName,
} from "@/store/use-notebook-doc";

const SWATCHES = ["#1B1712", "#D98324", "#0F766E", "#DC2626", "#2563EB", "#7C3AED", "#16A34A"];
const STICKY_COLORS: { name: StickyColorName; hex: string }[] = [
  { name: "yellow", hex: "#FFE79A" },
  { name: "pink", hex: "#FFD3E0" },
  { name: "blue", hex: "#CFE6FF" },
  { name: "green", hex: "#D6F3D0" },
  { name: "purple", hex: "#E5D8FF" },
  { name: "orange", hex: "#FFDCC2" },
];

function PenSvg({ color, active }: { color: string; active: boolean }) {
  return (
    <svg viewBox="0 0 32 64" className={`h-11 w-6 transition-transform ${active ? "-translate-y-2 -rotate-6" : ""}`}>
      <defs>
        <linearGradient id="penBody" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="45%" stopColor="#64748B" />
          <stop offset="100%" stopColor="#1E293B" />
        </linearGradient>
      </defs>
      <polygon points="16,2 11,16 21,16" fill="#E2E8F0" />
      <polygon points="16,2 14,8 18,8" fill={color} />
      <rect x="10" y="16" width="12" height="40" rx="2" fill="url(#penBody)" />
      <rect x="10" y="22" width="12" height="4" fill={color} />
    </svg>
  );
}

function PencilSvg({ color, active }: { color: string; active: boolean }) {
  return (
    <svg viewBox="0 0 32 64" className={`h-11 w-6 transition-transform ${active ? "-translate-y-2 -rotate-6" : ""}`}>
      <defs>
        <linearGradient id="woodGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="50%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <polygon points="16,2 11,15 21,15" fill="#FDE68A" />
      <polygon points="16,2 14,7 18,7" fill={color} />
      <rect x="11" y="15" width="10" height="36" fill="url(#woodGrad)" />
      <rect x="11" y="51" width="10" height="4" fill="#CBD5E1" />
      <rect x="11" y="55" width="10" height="5" rx="2" fill="#FDA4AF" />
    </svg>
  );
}

function HighlighterSvg({ color, active }: { color: string; active: boolean }) {
  return (
    <svg viewBox="0 0 36 64" className={`h-11 w-7 transition-transform ${active ? "-translate-y-2 -rotate-6" : ""}`}>
      <polygon points="12,5 24,2 24,14 12,14" fill={color} />
      <rect x="9" y="14" width="18" height="42" rx="4" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
      <rect x="9" y="26" width="18" height="16" fill={color} opacity="0.85" />
    </svg>
  );
}

function EraserSvg({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 34 64" className={`h-11 w-6 transition-transform ${active ? "-translate-y-2 -rotate-6" : ""}`}>
      <rect x="7" y="8" width="20" height="20" rx="4" fill="#F472B6" />
      <rect x="7" y="24" width="20" height="32" rx="4" fill="#60A5FA" />
      <rect x="9" y="26" width="4" height="28" rx="2" fill="#FFFFFF" opacity="0.3" />
    </svg>
  );
}

function LassoSvg({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 32 64" className={`h-11 w-6 transition-transform ${active ? "-translate-y-2 -rotate-6" : ""}`}>
      <ellipse
        cx="16"
        cy="26"
        rx="10"
        ry="14"
        fill="none"
        stroke="#0F766E"
        strokeWidth="2.5"
        strokeDasharray="4 3"
      />
      <path d="M16 40 L16 56" stroke="#0F766E" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function FloatingDrawingDock() {
  const {
    activeTool,
    setActiveTool,
    toolSettings,
    updateToolSetting,
    eraserMode,
    setEraserMode,
    setEraserWidth,
    stickyColor,
    setStickyColor,
    dockPosition,
    setDockPosition,
    undo,
    redo,
    past,
    future,
  } = useNotebookDoc();

  const [popoverTool, setPopoverTool] = useState<"pen" | "pencil" | "highlighter" | "eraser" | null>(
    null,
  );

  function handleSelectTool(tool: ActiveTool) {
    if (
      activeTool === tool &&
      (tool === "pen" || tool === "pencil" || tool === "highlighter" || tool === "eraser")
    ) {
      setPopoverTool((prev) => (prev === tool ? null : tool));
    } else {
      setActiveTool(tool);
      setPopoverTool(null);
    }
  }

  const isVertical = dockPosition === "left" || dockPosition === "right";
  const posClasses =
    dockPosition === "bottom"
      ? "bottom-4 left-1/2 -translate-x-1/2 flex-row"
      : dockPosition === "left"
        ? "left-4 top-1/2 -translate-y-1/2 flex-col"
        : "right-4 top-1/2 -translate-y-1/2 flex-col";

  const activeConfig =
    popoverTool && popoverTool !== "eraser" ? toolSettings[popoverTool] : null;

  return (
    <div className={`fixed z-30 flex items-center gap-2 ${posClasses}`}>
      {/* Tool Settings Popover */}
      {popoverTool && (
        <div
          className={`absolute z-40 w-64 rounded-[var(--radius-lg)] border border-line bg-surface p-3.5 shadow-lift ${
            dockPosition === "bottom"
              ? "bottom-16 left-1/2 -translate-x-1/2"
              : dockPosition === "left"
                ? "left-16 top-1/2 -translate-y-1/2"
                : "right-16 top-1/2 -translate-y-1/2"
          }`}
        >
          <div className="flex items-center justify-between border-b border-line pb-2">
            <span className="text-xs font-semibold capitalize text-ink">{popoverTool} Settings</span>
            <button
              type="button"
              onClick={() => setPopoverTool(null)}
              className="text-xs text-muted hover:text-ink"
            >
              Done
            </button>
          </div>

          {popoverTool === "eraser" ? (
            <div className="mt-3 space-y-3">
              <div className="flex gap-2">
                {(["stroke", "pixel"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setEraserMode(m)}
                    className={`flex-1 rounded-[var(--radius-sm)] py-1.5 text-xs font-medium capitalize ${
                      eraserMode === m
                        ? "bg-accent text-white"
                        : "border border-line bg-paper text-ink-soft"
                    }`}
                  >
                    {m} Erase
                  </button>
                ))}
              </div>
              <div>
                <label className="flex justify-between text-xs text-ink-soft">
                  <span>Size</span>
                  <span>{toolSettings.eraser.strokeWidth}px</span>
                </label>
                <input
                  type="range"
                  min={8}
                  max={48}
                  value={toolSettings.eraser.strokeWidth}
                  onChange={(e) => setEraserWidth(Number(e.target.value))}
                  className="mt-1 w-full accent-accent"
                />
              </div>
            </div>
          ) : (
            activeConfig && (
              <div className="mt-3 space-y-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => updateToolSetting(popoverTool, { color: hex })}
                      aria-label={`Color ${hex}`}
                      className={`h-6 w-6 rounded-full border-2 ${
                        activeConfig.color === hex ? "border-accent scale-110" : "border-line"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    aria-label="Custom color"
                    value={activeConfig.color}
                    onChange={(e) => updateToolSetting(popoverTool, { color: e.target.value })}
                    className="h-6 w-6 cursor-pointer rounded-full border border-line bg-transparent p-0"
                  />
                </div>

                <div>
                  <label className="flex justify-between text-xs text-ink-soft">
                    <span>Thickness</span>
                    <span>{activeConfig.strokeWidth}px</span>
                  </label>
                  <input
                    type="range"
                    min={1}
                    max={popoverTool === "highlighter" ? 36 : 16}
                    step={0.5}
                    value={activeConfig.strokeWidth}
                    onChange={(e) =>
                      updateToolSetting(popoverTool, { strokeWidth: Number(e.target.value) })
                    }
                    className="mt-1 w-full accent-accent"
                  />
                </div>

                {popoverTool === "highlighter" && (
                  <div>
                    <label className="flex justify-between text-xs text-ink-soft">
                      <span>Opacity</span>
                      <span>{Math.round(activeConfig.opacity * 100)}%</span>
                    </label>
                    <input
                      type="range"
                      min={0.15}
                      max={0.7}
                      step={0.05}
                      value={activeConfig.opacity}
                      onChange={(e) =>
                        updateToolSetting(popoverTool, { opacity: Number(e.target.value) })
                      }
                      className="mt-1 w-full accent-accent"
                    />
                  </div>
                )}
              </div>
            )
          )}
        </div>
      )}

      {/* 3D Pencil-Case Tray */}
      <div
        className={`flex items-center gap-1.5 rounded-[var(--radius-xl)] border border-line-strong bg-surface/95 px-3 py-2 shadow-tool backdrop-blur-md ${
          isVertical ? "flex-col" : "flex-row"
        }`}
      >
        <button
          type="button"
          onClick={() => handleSelectTool("pen")}
          title="Pen (P)"
          aria-label="Pen tool (P)"
          className="rounded-[var(--radius-md)] px-1.5 py-0.5 hover:bg-paper-deep"
        >
          <PenSvg color={toolSettings.pen.color} active={activeTool === "pen"} />
        </button>

        <button
          type="button"
          onClick={() => handleSelectTool("pencil")}
          title="Pencil (B)"
          aria-label="Pencil tool (B)"
          className="rounded-[var(--radius-md)] px-1.5 py-0.5 hover:bg-paper-deep"
        >
          <PencilSvg color={toolSettings.pencil.color} active={activeTool === "pencil"} />
        </button>

        <button
          type="button"
          onClick={() => handleSelectTool("highlighter")}
          title="Highlighter (H)"
          aria-label="Highlighter tool (H)"
          className="rounded-[var(--radius-md)] px-1.5 py-0.5 hover:bg-paper-deep"
        >
          <HighlighterSvg
            color={toolSettings.highlighter.color}
            active={activeTool === "highlighter"}
          />
        </button>

        <button
          type="button"
          onClick={() => handleSelectTool("eraser")}
          title="Eraser (E)"
          aria-label="Eraser tool (E)"
          className="rounded-[var(--radius-md)] px-1.5 py-0.5 hover:bg-paper-deep"
        >
          <EraserSvg active={activeTool === "eraser"} />
        </button>

        <button
          type="button"
          onClick={() => handleSelectTool("lasso")}
          title="Lasso Select (L)"
          aria-label="Lasso select tool (L)"
          className="rounded-[var(--radius-md)] px-1.5 py-0.5 hover:bg-paper-deep"
        >
          <LassoSvg active={activeTool === "lasso"} />
        </button>

        <div className={isVertical ? "my-1 h-px w-6 bg-line" : "mx-1 h-6 w-px bg-line"} />

        {/* Sticky color quick swatches */}
        <div className={`hidden items-center gap-1 sm:flex ${isVertical ? "flex-col" : "flex-row"}`}>
          {STICKY_COLORS.slice(0, 4).map((sc) => (
            <button
              key={sc.name}
              type="button"
              onClick={() => {
                setStickyColor(sc.name);
                setActiveTool("sticky");
              }}
              aria-label={`Sticky note ${sc.name}`}
              className={`h-4 w-4 rounded-full border ${
                activeTool === "sticky" && stickyColor === sc.name
                  ? "scale-110 border-ink"
                  : "border-line-strong"
              }`}
              style={{ backgroundColor: sc.hex }}
            />
          ))}
        </div>

        <div className={isVertical ? "my-1 h-px w-6 bg-line" : "mx-1 h-6 w-px bg-line"} />

        {/* Undo / Redo */}
        <button
          type="button"
          onClick={undo}
          disabled={past.length === 0}
          aria-label="Undo (Cmd+Z)"
          title="Undo (⌘Z)"
          className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep disabled:opacity-35"
        >
          <HugeiconsIcon icon={UndoIcon} size={17} />
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={future.length === 0}
          aria-label="Redo (Shift+Cmd+Z)"
          title="Redo (⇧⌘Z)"
          className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep disabled:opacity-35"
        >
          <HugeiconsIcon icon={RedoIcon} size={17} />
        </button>

        {/* Dock Position Cycle */}
        <button
          type="button"
          onClick={() => {
            const order: DockPosition[] = ["bottom", "left", "right"];
            const next = order[(order.indexOf(dockPosition) + 1) % order.length];
            setDockPosition(next);
          }}
          title="Move dock (Bottom / Left / Right)"
          aria-label="Move tool dock position"
          className="hidden h-7 items-center rounded-[var(--radius-sm)] border border-line px-1.5 text-[10px] font-medium uppercase text-muted hover:bg-paper-deep sm:inline-flex"
        >
          {dockPosition[0]}
        </button>
      </div>
    </div>
  );
}

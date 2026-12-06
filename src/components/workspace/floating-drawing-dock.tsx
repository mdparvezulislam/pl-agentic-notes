"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { RedoIcon, UndoIcon } from "@hugeicons/core-free-icons";
import {
  useNotebookDoc,
  type ActiveTool,
  type DockPosition,
  type ShapeKind,
  type StickyColorName,
} from "@/store/use-notebook-doc";
import { usePrefersReducedMotion, useIsDesktop } from "@/components/workspace/use-workspace-preferences";

const SWATCHES = ["#1B1712", "#D98324", "#0F766E", "#DC2626", "#2563EB", "#7C3AED", "#16A34A"];
const SHAPE_COLORS = ["#1B1712", "#D98324", "#0F766E", "#DC2626", "#2563EB", "#7C3AED"];
const STICKY_COLORS: { name: StickyColorName; hex: string }[] = [
  { name: "yellow", hex: "#FFE79A" },
  { name: "pink", hex: "#FFD3E0" },
  { name: "blue", hex: "#CFE6FF" },
  { name: "green", hex: "#D6F3D0" },
  { name: "purple", hex: "#E5D8FF" },
  { name: "orange", hex: "#FFDCC2" },
];

function PenSvg({ color, active, motion }: { color: string; active: boolean; motion: boolean }) {
  return (
    <svg
      viewBox="0 0 32 64"
      className={`h-11 w-6 ${motion ? "transition-transform" : ""} ${
        active && motion ? "-translate-y-2 -rotate-6" : ""
      }`}
      aria-hidden="true"
    >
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

function PencilSvg({ color, active, motion }: { color: string; active: boolean; motion: boolean }) {
  return (
    <svg
      viewBox="0 0 32 64"
      className={`h-11 w-6 ${motion ? "transition-transform" : ""} ${
        active && motion ? "-translate-y-2 -rotate-6" : ""
      }`}
      aria-hidden="true"
    >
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

function HighlighterSvg({ color, active, motion }: { color: string; active: boolean; motion: boolean }) {
  return (
    <svg
      viewBox="0 0 36 64"
      className={`h-11 w-7 ${motion ? "transition-transform" : ""} ${
        active && motion ? "-translate-y-2 -rotate-6" : ""
      }`}
      aria-hidden="true"
    >
      <polygon points="12,5 24,2 24,14 12,14" fill={color} />
      <rect x="9" y="14" width="18" height="42" rx="4" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
      <rect x="9" y="26" width="18" height="16" fill={color} opacity="0.85" />
    </svg>
  );
}

function EraserSvg({ active, motion }: { active: boolean; motion: boolean }) {
  return (
    <svg
      viewBox="0 0 34 64"
      className={`h-11 w-6 ${motion ? "transition-transform" : ""} ${
        active && motion ? "-translate-y-2 -rotate-6" : ""
      }`}
      aria-hidden="true"
    >
      <rect x="7" y="8" width="20" height="20" rx="4" fill="#F472B6" />
      <rect x="7" y="24" width="20" height="32" rx="4" fill="#60A5FA" />
      <rect x="9" y="26" width="4" height="28" rx="2" fill="#FFFFFF" opacity="0.3" />
    </svg>
  );
}

function LassoSvg({ active, motion }: { active: boolean; motion: boolean }) {
  return (
    <svg
      viewBox="0 0 32 64"
      className={`h-11 w-6 ${motion ? "transition-transform" : ""} ${
        active && motion ? "-translate-y-2 -rotate-6" : ""
      }`}
      aria-hidden="true"
    >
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

function ShapeToolSvg({ color, active, motion }: { color: string; active: boolean; motion: boolean }) {
  return (
    <svg
      viewBox="0 0 32 64"
      className={`h-11 w-7 ${motion ? "transition-transform" : ""} ${
        active && motion ? "-translate-y-2 -rotate-6" : ""
      }`}
      aria-hidden="true"
    >
      <rect x="6" y="10" width="20" height="14" rx="2" fill="none" stroke={color} strokeWidth="2" />
      <circle cx="16" cy="40" r="9" fill="none" stroke={color} strokeWidth="2" />
      <path d="M8 56h16" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function StickyToolSvg({ color, active, motion }: { color: string; active: boolean; motion: boolean }) {
  return (
    <svg
      viewBox="0 0 32 64"
      className={`h-11 w-7 ${motion ? "transition-transform" : ""} ${
        active && motion ? "-translate-y-2 -rotate-6" : ""
      }`}
      aria-hidden="true"
    >
      <path d="M6 8h20v32l-8 8H6z" fill={color} stroke="rgba(0,0,0,0.16)" strokeWidth="1.2" />
      <path d="M18 48v-8h8z" fill="rgba(0,0,0,0.14)" />
    </svg>
  );
}

type PopoverTool = "pen" | "pencil" | "highlighter" | "eraser" | "shape" | "sticky";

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
    shapeKind,
    setShapeKind,
    dockPosition,
    setDockPosition,
    undo,
    redo,
    past,
    future,
  } = useNotebookDoc();

  const reducedMotion = usePrefersReducedMotion();
  const isDesktop = useIsDesktop();
  const motion = !reducedMotion;
  const [popoverTool, setPopoverTool] = useState<PopoverTool | null>(null);

  function handleSelectTool(tool: PopoverTool) {
    if (activeTool === tool) {
      setPopoverTool((prev) => (prev === tool ? null : tool));
    } else {
      setActiveTool(tool as ActiveTool);
      setPopoverTool(tool === "pen" || tool === "pencil" || tool === "highlighter" ? tool : null);
    }
  }

  const effectiveDockPosition: DockPosition = isDesktop ? dockPosition : "bottom";
  const isVertical = effectiveDockPosition === "left" || effectiveDockPosition === "right";
  const posClasses =
    effectiveDockPosition === "bottom"
      ? "bottom-[calc(0.75rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 flex-row sm:bottom-[calc(1rem+env(safe-area-inset-bottom))]"
      : effectiveDockPosition === "left"
        ? "left-4 top-1/2 -translate-y-1/2 flex-col"
        : "right-4 top-1/2 -translate-y-1/2 flex-col";

  const activeConfig =
    popoverTool && popoverTool !== "eraser" && popoverTool !== "sticky"
      ? toolSettings[popoverTool]
      : null;

  const popoverPosition =
    effectiveDockPosition === "bottom"
      ? "bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2"
      : effectiveDockPosition === "left"
        ? "left-16 top-1/2 -translate-y-1/2"
        : "right-16 top-1/2 -translate-y-1/2";

  const dockLabel =
    activeTool === "select"
      ? "Select"
      : activeTool === "hand"
        ? "Hand"
        : activeTool === "lasso"
          ? "Lasso"
          : activeTool === "ai_cursor"
            ? "AI Cursor"
            : activeTool === "text"
              ? "Text"
              : activeTool === "sticky"
                ? "Sticky"
                : activeTool === "shape"
                  ? "Shape"
                  : activeTool[0].toUpperCase() + activeTool.slice(1);

  return (
    <div
      className={`fixed z-30 flex items-center gap-2 ${posClasses}`}
      role="toolbar"
      aria-label="Drawing tools"
    >
      {popoverTool && (
        <div
          role="dialog"
          aria-label={`${popoverTool} settings`}
          className={`absolute z-40 w-[min(17rem,calc(100vw-24px))] rounded-[var(--radius-lg)] border border-line bg-surface p-3.5 shadow-lift ${popoverPosition}`}
        >
          <div className="flex items-center justify-between border-b border-line pb-2">
            <span className="text-xs font-semibold capitalize text-ink">
              {popoverTool} settings
            </span>
            <button
              type="button"
              onClick={() => setPopoverTool(null)}
              className="inline-flex min-h-[32px] items-center rounded px-2 text-xs font-medium text-muted hover:bg-paper-deep hover:text-ink"
            >
              Done
            </button>
          </div>

          {popoverTool === "eraser" ? (
            <div className="mt-3 space-y-3">
              <div className="flex gap-2">
                {(["stroke", "pixel"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setEraserMode(mode)}
                    aria-pressed={eraserMode === mode}
                    className={`min-h-[36px] flex-1 rounded-[var(--radius-sm)] py-1.5 text-xs font-medium capitalize ${
                      eraserMode === mode
                        ? "bg-accent text-white"
                        : "border border-line bg-paper text-ink-soft"
                    }`}
                  >
                    {mode} erase
                  </button>
                ))}
              </div>
              <p lang="bn" className="text-xs leading-relaxed text-muted">
                পিক্সেল ইরেজার শুধু আঁচড়ানো অংশ মুছে দেয়।
              </p>
              <div>
                <label className="flex justify-between text-xs text-ink-soft">
                  <span>Size</span>
                  <span>{toolSettings.eraser.strokeWidth}px</span>
                </label>
                <input
                  type="range"
                  min={8}
                  max={64}
                  value={toolSettings.eraser.strokeWidth}
                  onChange={(event) => setEraserWidth(Number(event.target.value))}
                  aria-label="Eraser size"
                  className="mt-1 w-full accent-accent"
                />
              </div>
            </div>
          ) : popoverTool === "shape" ? (
            <div className="mt-3 space-y-3">
              <div className="grid grid-cols-2 gap-1.5">
                {(["rectangle", "ellipse", "line", "arrow"] as ShapeKind[]).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => {
                      setShapeKind(kind);
                      setActiveTool("shape");
                    }}
                    aria-pressed={shapeKind === kind}
                    className={`rounded-[var(--radius-sm)] border py-1.5 text-xs font-medium capitalize ${
                      shapeKind === kind
                        ? "border-accent bg-accent-tint text-accent-ink"
                        : "border-line bg-paper text-ink-soft"
                    }`}
                  >
                    {kind}
                  </button>
                ))}
              </div>
              <div>
                <p className="mb-1 flex justify-between text-xs text-ink-soft">
                  <span>Colour</span>
                  <span lang="bn">রং মনে রাখা হবে</span>
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {SHAPE_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => updateToolSetting("shape", { color: hex })}
                      aria-label={`Shape colour ${hex}`}
                      aria-pressed={toolSettings.shape.color.toLowerCase() === hex.toLowerCase()}
                      className={`h-6 w-6 rounded-full border-2 ${
                        toolSettings.shape.color.toLowerCase() === hex.toLowerCase()
                          ? "scale-110 border-accent"
                          : "border-line"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    aria-label="Custom shape colour"
                    value={toolSettings.shape.color}
                    onChange={(event) => updateToolSetting("shape", { color: event.target.value })}
                    className="h-6 w-6 cursor-pointer rounded-full border border-line bg-transparent p-0"
                  />
                </div>
              </div>
            </div>
          ) : popoverTool === "sticky" ? (
            <div className="mt-3">
              <p className="mb-1 flex justify-between text-xs text-ink-soft">
                <span>Note colour</span>
                <span lang="bn">স্টিকি নোটের রং</span>
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                {STICKY_COLORS.map((swatch) => (
                  <button
                    key={swatch.name}
                    type="button"
                    onClick={() => {
                      setStickyColor(swatch.name);
                      setActiveTool("sticky");
                    }}
                    aria-label={`Sticky note ${swatch.name}`}
                    aria-pressed={stickyColor === swatch.name}
                    className={`h-6 w-6 rounded-full border-2 ${
                      stickyColor === swatch.name ? "scale-110 border-ink" : "border-line"
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  />
                ))}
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
                      aria-label={`Colour ${hex}`}
                      aria-pressed={activeConfig.color === hex}
                      className={`h-6 w-6 rounded-full border-2 ${
                        activeConfig.color === hex ? "scale-110 border-accent" : "border-line"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    aria-label="Custom colour"
                    value={activeConfig.color}
                    onChange={(event) => updateToolSetting(popoverTool, { color: event.target.value })}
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
                    onChange={(event) =>
                      updateToolSetting(popoverTool, { strokeWidth: Number(event.target.value) })
                    }
                    aria-label="Stroke thickness"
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
                      onChange={(event) =>
                        updateToolSetting(popoverTool, { opacity: Number(event.target.value) })
                      }
                      aria-label="Highlighter opacity"
                      className="mt-1 w-full accent-accent"
                    />
                  </div>
                )}
              </div>
            )
          )}
        </div>
      )}

      <div
        className={`flex items-center rounded-[var(--radius-xl)] border border-line-strong bg-surface/95 px-2 py-1.5 shadow-tool backdrop-blur-md sm:gap-1.5 sm:px-3 sm:py-2 ${
          isVertical ? "flex-col gap-1" : "max-w-[calc(100vw-16px)] flex-row gap-0.5 sm:gap-1"
        }`}
      >
        <div
          className={`flex items-center ${
            isVertical
              ? "flex-col gap-1"
              : "min-w-0 flex-row gap-0.5 overflow-x-auto no-scrollbar sm:gap-1"
          }`}
        >
        <span className="sr-only" aria-live="polite">
          {dockLabel} tool selected
        </span>

        <button
          type="button"
          onClick={() => handleSelectTool("pen")}
          title="Pen (P)"
          aria-label="Pen tool (P)"
          aria-pressed={activeTool === "pen"}
          className="shrink-0 rounded-[var(--radius-md)] px-1 py-0.5 hover:bg-paper-deep sm:px-1.5"
        >
          <PenSvg color={toolSettings.pen.color} active={activeTool === "pen"} motion={motion} />
        </button>

        <button
          type="button"
          onClick={() => handleSelectTool("pencil")}
          title="Pencil (B)"
          aria-label="Pencil tool (B)"
          aria-pressed={activeTool === "pencil"}
          className="shrink-0 rounded-[var(--radius-md)] px-1 py-0.5 hover:bg-paper-deep sm:px-1.5"
        >
          <PencilSvg
            color={toolSettings.pencil.color}
            active={activeTool === "pencil"}
            motion={motion}
          />
        </button>

        <button
          type="button"
          onClick={() => handleSelectTool("highlighter")}
          title="Highlighter (H)"
          aria-label="Highlighter tool (H)"
          aria-pressed={activeTool === "highlighter"}
          className="shrink-0 rounded-[var(--radius-md)] px-1 py-0.5 hover:bg-paper-deep sm:px-1.5"
        >
          <HighlighterSvg
            color={toolSettings.highlighter.color}
            active={activeTool === "highlighter"}
            motion={motion}
          />
        </button>

        <button
          type="button"
          onClick={() => handleSelectTool("eraser")}
          title="Eraser (E)"
          aria-label="Eraser tool (E)"
          aria-pressed={activeTool === "eraser"}
          className="shrink-0 rounded-[var(--radius-md)] px-1 py-0.5 hover:bg-paper-deep sm:px-1.5"
        >
          <EraserSvg active={activeTool === "eraser"} motion={motion} />
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTool("lasso");
            setPopoverTool(null);
          }}
          title="Lasso select (L)"
          aria-label="Lasso select tool (L)"
          aria-pressed={activeTool === "lasso"}
          className="shrink-0 rounded-[var(--radius-md)] px-1 py-0.5 hover:bg-paper-deep sm:px-1.5"
        >
          <LassoSvg active={activeTool === "lasso"} motion={motion} />
        </button>

        <button
          type="button"
          onClick={() => handleSelectTool("shape")}
          title="Shapes (S)"
          aria-label="Shape tool (S)"
          aria-pressed={activeTool === "shape"}
          className="shrink-0 rounded-[var(--radius-md)] px-1 py-0.5 hover:bg-paper-deep sm:px-1.5"
        >
          <ShapeToolSvg
            color={toolSettings.shape.color}
            active={activeTool === "shape"}
            motion={motion}
          />
        </button>

        <button
          type="button"
          onClick={() => handleSelectTool("sticky")}
          title="Sticky note (N)"
          aria-label="Sticky note tool (N)"
          aria-pressed={activeTool === "sticky"}
          className="shrink-0 rounded-[var(--radius-md)] px-1 py-0.5 hover:bg-paper-deep sm:px-1.5"
        >
          <StickyToolSvg
            color={STICKY_COLORS.find((c) => c.name === stickyColor)?.hex ?? "#FFE79A"}
            active={activeTool === "sticky"}
            motion={motion}
          />
        </button>

        {/* Contextual quick palettes only appear when their tool is active, keeping the tray minimal. */}
        {activeTool === "shape" && (
          <>
            <div className={isVertical ? "my-1 h-px w-6 bg-line" : "mx-1 h-6 w-px shrink-0 bg-line"} />
            <div className={`flex items-center gap-1 ${isVertical ? "flex-col" : "flex-row"}`}>
              {SHAPE_COLORS.slice(0, 5).map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => updateToolSetting("shape", { color: hex })}
                  aria-label={`Shape colour ${hex}`}
                  aria-pressed={toolSettings.shape.color.toLowerCase() === hex.toLowerCase()}
                  className={`h-5 w-5 shrink-0 rounded-full border ${
                    toolSettings.shape.color.toLowerCase() === hex.toLowerCase()
                      ? "scale-110 border-ink"
                      : "border-line-strong"
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </>
        )}

        {activeTool === "sticky" && (
          <>
            <div className={isVertical ? "my-1 h-px w-6 bg-line" : "mx-1 h-6 w-px shrink-0 bg-line"} />
            <div className={`flex items-center gap-1 ${isVertical ? "flex-col" : "flex-row"}`}>
              {STICKY_COLORS.slice(0, 4).map((swatch) => (
                <button
                  key={swatch.name}
                  type="button"
                  onClick={() => {
                    setStickyColor(swatch.name);
                    setActiveTool("sticky");
                  }}
                  aria-label={`Sticky note ${swatch.name}`}
                  aria-pressed={stickyColor === swatch.name}
                  className={`h-6 w-6 shrink-0 rounded-full border-2 ${
                    stickyColor === swatch.name ? "scale-110 border-ink" : "border-line-strong"
                  }`}
                  style={{ backgroundColor: swatch.hex }}
                />
              ))}
            </div>
          </>
        )}
        </div>

        <div
          className={`flex shrink-0 items-center gap-0.5 ${
            isVertical ? "mt-0.5 flex-col border-t border-line pt-1" : "ml-1 border-l border-line pl-1"
          }`}
        >
        <button
          type="button"
          onClick={undo}
          disabled={past.length === 0}
          aria-label="Undo (Cmd+Z)"
          title="Undo (⌘Z)"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep disabled:opacity-35 sm:h-8 sm:w-8"
        >
          <HugeiconsIcon icon={UndoIcon} size={18} />
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={future.length === 0}
          aria-label="Redo (Shift+Cmd+Z)"
          title="Redo (⇧⌘Z)"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep disabled:opacity-35 sm:h-8 sm:w-8"
        >
          <HugeiconsIcon icon={RedoIcon} size={18} />
        </button>

        <button
          type="button"
          onClick={() => {
            const order: DockPosition[] = ["bottom", "left", "right"];
            setDockPosition(order[(order.indexOf(dockPosition) + 1) % order.length]);
          }}
          title="Move dock (bottom / left / right)"
          aria-label="Move tool dock position"
          className="hidden h-7 shrink-0 items-center rounded-[var(--radius-sm)] border border-line px-2 text-xs font-medium capitalize text-muted hover:bg-paper-deep sm:inline-flex"
        >
          {dockPosition === "bottom" ? "Dock: Bottom" : dockPosition === "left" ? "Dock: Left" : "Dock: Right"}
        </button>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight02Icon,
  Cursor01Icon,
  Delete02Icon,
  HandGripIcon,
  Note01Icon,
  PencilEdit02Icon,
  RedoIcon,
  TextIcon,
  UndoIcon,
} from "@hugeicons/core-free-icons";
import { stepZoom } from "@/components/workspace/canvas-utils";
import {
  useNotebookDoc,
  type ActiveTool,
  type ShapeKind,
  type StickyColorName,
} from "@/store/use-notebook-doc";

const SWATCHES = ["#1B1712", "#E03131", "#2F9E44", "#1971C2", "#D98324", "#7C3AED"];
const STICKY_COLORS: { name: StickyColorName; hex: string }[] = [
  { name: "yellow", hex: "#FFE79A" },
  { name: "pink", hex: "#FFD3E0" },
  { name: "blue", hex: "#CFE6FF" },
  { name: "green", hex: "#D6F3D0" },
  { name: "purple", hex: "#E5D8FF" },
  { name: "orange", hex: "#FFDCC2" },
];

type PopoverTool = "pen" | "pencil" | "highlighter" | "eraser" | "shape" | "sticky";

function ToolGlyph({
  active,
  title,
  shortcut,
  onClick,
  children,
}: {
  active: boolean;
  title: string;
  shortcut?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={shortcut ? `${title} (${shortcut})` : title}
      aria-label={shortcut ? `${title} (${shortcut})` : title}
      aria-pressed={active}
      className={`relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 ${
        active
          ? "bg-accent text-white shadow-sm"
          : "text-ink-soft hover:bg-paper-deep hover:text-ink"
      }`}
    >
      {children}
      {shortcut && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-0.5 right-0.5 text-[9px] font-semibold leading-none ${
            active ? "text-white/80" : "text-muted/70"
          }`}
        >
          {shortcut}
        </span>
      )}
    </button>
  );
}

export function FloatingDrawingDock() {
  const {
    activeTool,
    setActiveTool,
    toolLocked,
    toggleToolLocked,
    toolSettings,
    updateToolSetting,
    eraserMode,
    setEraserMode,
    setEraserWidth,
    stickyColor,
    setStickyColor,
    shapeKind,
    setShapeKind,
    selectedIds,
    zoom,
    setZoom,
    zenMode,
    undo,
    redo,
    past,
    future,
  } = useNotebookDoc();

  const [popoverTool, setPopoverTool] = useState<PopoverTool | null>(null);

  if (zenMode) return null;

  function pickTool(tool: ActiveTool, popover?: PopoverTool) {
    if (popover && activeTool === tool) {
      setPopoverTool((prev) => (prev === popover ? null : popover));
      return;
    }
    setActiveTool(tool);
    setPopoverTool(null);
  }

  function pickShape(kind: ShapeKind) {
    if (activeTool === "shape" && shapeKind === kind) {
      setPopoverTool((prev) => (prev === "shape" ? null : "shape"));
      return;
    }
    setShapeKind(kind);
    setActiveTool("shape");
    setPopoverTool(null);
  }

  const activeConfig =
    popoverTool && popoverTool !== "eraser" && popoverTool !== "sticky"
      ? toolSettings[popoverTool]
      : null;

  const hintText =
    selectedIds.length === 1
      ? "Enter to edit text · ⌘ + ↑↓←→ to spawn connected node"
      : activeTool === "shape" && shapeKind === "arrow"
        ? "Drag between two boxes to bind an arrow"
        : activeTool === "pen" || activeTool === "highlighter"
          ? "Draw freely · Click tool again for color & width"
          : "Drag from any + port to connect · Space + drag to pan";

  return (
    <>
      {/* Excalidraw-style floating pill toolbar (top-center on desktop, bottom-center on mobile) */}
      <div
        className="pointer-events-none absolute inset-x-2 bottom-3 z-30 flex flex-col items-center gap-1.5 md:bottom-auto md:top-3"
        role="toolbar"
        aria-label="Notebook tools"
      >
        <div className="pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-[var(--radius-xl)] border border-line-strong bg-surface/95 px-2 py-1.5 shadow-lift backdrop-blur-md no-scrollbar">
          {/* Lock tool toggle (Q) */}
          <ToolGlyph
            active={toolLocked}
            title={toolLocked ? "Unlock tool after drawing" : "Keep selected tool active"}
            shortcut="Q"
            onClick={toggleToolLocked}
          >
            <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
              {toolLocked ? (
                <path
                  d="M6.5 9V7a3.5 3.5 0 0 1 7 0v2M5 9h10v7.5H5V9z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : (
                <path
                  d="M7 9V6.8a3 3 0 0 1 5.6-1.5M5 9h10v7.5H5V9z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </svg>
          </ToolGlyph>

          <div className="mx-1 h-5 w-px shrink-0 bg-line" />

          <ToolGlyph
            active={activeTool === "hand"}
            title="Hand / Pan"
            shortcut="G"
            onClick={() => pickTool("hand")}
          >
            <HugeiconsIcon icon={HandGripIcon} size={17} />
          </ToolGlyph>

          <ToolGlyph
            active={activeTool === "select"}
            title="Select"
            shortcut="V"
            onClick={() => pickTool("select")}
          >
            <HugeiconsIcon icon={Cursor01Icon} size={17} />
          </ToolGlyph>

          <ToolGlyph
            active={activeTool === "shape" && shapeKind === "rectangle"}
            title="Rectangle"
            shortcut="R"
            onClick={() => pickShape("rectangle")}
          >
            <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
              <rect x="3" y="4" width="14" height="12" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
            </svg>
          </ToolGlyph>

          <ToolGlyph
            active={activeTool === "shape" && shapeKind === "diamond"}
            title="Diamond"
            shortcut="D"
            onClick={() => pickShape("diamond")}
          >
            <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
              <polygon points="10,2.5 17.5,10 10,17.5 2.5,10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
            </svg>
          </ToolGlyph>

          <ToolGlyph
            active={activeTool === "shape" && shapeKind === "ellipse"}
            title="Ellipse"
            shortcut="O"
            onClick={() => pickShape("ellipse")}
          >
            <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
              <ellipse cx="10" cy="10" rx="7" ry="6" fill="none" stroke="currentColor" strokeWidth="1.8" />
            </svg>
          </ToolGlyph>

          <ToolGlyph
            active={activeTool === "shape" && shapeKind === "arrow"}
            title="Arrow / Connector"
            shortcut="A"
            onClick={() => pickShape("arrow")}
          >
            <HugeiconsIcon icon={ArrowRight02Icon} size={17} />
          </ToolGlyph>

          <ToolGlyph
            active={activeTool === "shape" && shapeKind === "line"}
            title="Line"
            shortcut="L"
            onClick={() => pickShape("line")}
          >
            <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
              <line x1="4" y1="16" x2="16" y2="4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </ToolGlyph>

          <ToolGlyph
            active={activeTool === "pen"}
            title="Draw / Pen"
            shortcut="P"
            onClick={() => pickTool("pen", "pen")}
          >
            <HugeiconsIcon icon={PencilEdit02Icon} size={17} />
          </ToolGlyph>

          <ToolGlyph
            active={activeTool === "highlighter"}
            title="Highlighter"
            shortcut="H"
            onClick={() => pickTool("highlighter", "highlighter")}
          >
            <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
              <path d="M13.5 3.5l3 3L8 15H5v-3l8.5-8.5z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
              <path d="M4 17.5h12" stroke={toolSettings.highlighter.color} strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          </ToolGlyph>

          <ToolGlyph
            active={activeTool === "text"}
            title="Text"
            shortcut="T"
            onClick={() => pickTool("text")}
          >
            <HugeiconsIcon icon={TextIcon} size={17} />
          </ToolGlyph>

          <ToolGlyph
            active={activeTool === "sticky"}
            title="Sticky note"
            shortcut="N"
            onClick={() => pickTool("sticky", "sticky")}
          >
            <HugeiconsIcon icon={Note01Icon} size={17} />
          </ToolGlyph>

          <ToolGlyph
            active={activeTool === "eraser"}
            title="Eraser"
            shortcut="E"
            onClick={() => pickTool("eraser", "eraser")}
          >
            <HugeiconsIcon icon={Delete02Icon} size={17} />
          </ToolGlyph>

          {/* Compact undo/redo on mobile inside the pill */}
          <div className="mx-1 h-5 w-px shrink-0 bg-line md:hidden" />
          <button
            type="button"
            onClick={undo}
            disabled={past.length === 0}
            aria-label="Undo (Cmd+Z)"
            title="Undo (⌘Z)"
            className="inline-flex h-9 w-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] text-ink-soft hover:bg-paper-deep disabled:opacity-35 md:hidden"
          >
            <HugeiconsIcon icon={UndoIcon} size={16} />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={future.length === 0}
            aria-label="Redo (Shift+Cmd+Z)"
            title="Redo (⇧⌘Z)"
            className="inline-flex h-9 w-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] text-ink-soft hover:bg-paper-deep disabled:opacity-35 md:hidden"
          >
            <HugeiconsIcon icon={RedoIcon} size={16} />
          </button>
        </div>

        {/* Subtle Excalidraw-style contextual hint bar on desktop */}
        <p className="hidden select-none rounded-full bg-paper/80 px-2.5 py-0.5 text-[11px] text-muted backdrop-blur-xs md:block">
          {hintText}
        </p>

        {/* Mobile/tablet quick style popover when re-clicking active tool */}
        {popoverTool && (
          <div
            role="dialog"
            aria-label={`${popoverTool} settings`}
            className="pointer-events-auto w-[min(16.5rem,calc(100vw-24px))] rounded-[var(--radius-lg)] border border-line bg-surface/95 p-3 shadow-lift backdrop-blur-md lg:hidden"
          >
            <div className="flex items-center justify-between border-b border-line pb-1.5">
              <span className="text-xs font-semibold capitalize text-ink">
                {popoverTool === "shape" ? `${shapeKind} style` : `${popoverTool} style`}
              </span>
              <button
                type="button"
                onClick={() => setPopoverTool(null)}
                className="rounded px-1.5 py-0.5 text-[11px] font-medium text-muted hover:bg-paper-deep hover:text-ink"
              >
                Done
              </button>
            </div>
            {popoverTool === "eraser" ? (
              <div className="mt-2.5 space-y-2.5">
                <div className="flex gap-1.5">
                  {(["stroke", "pixel"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setEraserMode(mode)}
                      aria-pressed={eraserMode === mode}
                      className={`flex-1 rounded-[var(--radius-sm)] py-1.5 text-xs font-medium capitalize ${
                        eraserMode === mode
                          ? "bg-accent text-white"
                          : "border border-line bg-paper text-ink-soft"
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
                <input
                  type="range"
                  min={8}
                  max={64}
                  value={toolSettings.eraser.strokeWidth}
                  onChange={(event) => setEraserWidth(Number(event.target.value))}
                  aria-label="Eraser size"
                  className="w-full accent-accent"
                />
              </div>
            ) : popoverTool === "sticky" ? (
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {STICKY_COLORS.map((swatch) => (
                  <button
                    key={swatch.name}
                    type="button"
                    onClick={() => setStickyColor(swatch.name)}
                    aria-label={`Sticky note ${swatch.name}`}
                    className={`h-6 w-6 rounded-full border-2 ${
                      stickyColor === swatch.name ? "scale-110 border-ink" : "border-line-strong"
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  />
                ))}
              </div>
            ) : (
              activeConfig && (
                <div className="mt-2.5 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => updateToolSetting(popoverTool, { color: hex })}
                        aria-label={`Colour ${hex}`}
                        className={`h-5 w-5 rounded-full border-2 ${
                          activeConfig.color.toLowerCase() === hex.toLowerCase()
                            ? "scale-110 border-ink"
                            : "border-line-strong"
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={popoverTool === "highlighter" ? 36 : 16}
                    step={0.5}
                    value={activeConfig.strokeWidth}
                    onChange={(event) =>
                      updateToolSetting(popoverTool, { strokeWidth: Number(event.target.value) })
                    }
                    aria-label="Stroke width"
                    className="w-full accent-accent"
                  />
                </div>
              )
            )}
          </div>
        )}
      </div>

      {/* Excalidraw-style bottom-left floating Zoom + Undo/Redo pills (desktop) */}
      <div
        data-editor-chrome="1"
        className="absolute bottom-3 left-3 z-30 hidden items-center gap-2 md:flex"
      >
        <div className="flex items-center gap-0.5 rounded-[var(--radius-md)] border border-line bg-surface/95 p-1 shadow-paper backdrop-blur-md">
          <button
            type="button"
            onClick={() => setZoom(stepZoom(zoom, -1))}
            aria-label="Zoom out"
            title="Zoom out (⌘−)"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-sm font-medium text-ink-soft hover:bg-paper-deep"
          >
            −
          </button>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent("notebook:fit-zoom"))}
            aria-label={`Zoom ${Math.round(zoom * 100)} percent, fit to screen`}
            title="Fit to screen (⌘0)"
            className="tnum min-w-[46px] rounded-[var(--radius-sm)] px-1.5 py-1 text-center text-xs font-medium text-ink hover:bg-paper-deep"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom(stepZoom(zoom, 1))}
            aria-label="Zoom in"
            title="Zoom in (⌘+)"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-sm font-medium text-ink-soft hover:bg-paper-deep"
          >
            +
          </button>
        </div>

        <div className="flex items-center gap-0.5 rounded-[var(--radius-md)] border border-line bg-surface/95 p-1 shadow-paper backdrop-blur-md">
          <button
            type="button"
            onClick={undo}
            disabled={past.length === 0}
            aria-label="Undo (Cmd+Z)"
            title="Undo (⌘Z)"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep disabled:opacity-35"
          >
            <HugeiconsIcon icon={UndoIcon} size={15} />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={future.length === 0}
            aria-label="Redo (Shift+Cmd+Z)"
            title="Redo (⇧⌘Z)"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep disabled:opacity-35"
          >
            <HugeiconsIcon icon={RedoIcon} size={15} />
          </button>
        </div>
      </div>
    </>
  );
}

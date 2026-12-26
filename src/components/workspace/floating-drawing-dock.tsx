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
import {
  useNotebookDoc,
  type ActiveTool,
  type ShapeKind,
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
      className={`relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:h-9 sm:w-9 ${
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
    toolSettings,
    updateToolSetting,
    eraserMode,
    setEraserMode,
    setEraserWidth,
    stickyColor,
    setStickyColor,
    shapeKind,
    setShapeKind,
    undo,
    redo,
    past,
    future,
    zenMode,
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

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 flex flex-col items-center gap-2 px-2 sm:bottom-[calc(1rem+env(safe-area-inset-bottom))] sm:px-3"
      role="toolbar"
      aria-label="Notebook tools"
    >
      {popoverTool && (
        <div
          role="dialog"
          aria-label={`${popoverTool} settings`}
          className="pointer-events-auto w-[min(16.5rem,calc(100vw-24px))] rounded-[var(--radius-lg)] border border-line bg-surface/95 p-3 shadow-lift backdrop-blur-md"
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
          ) : popoverTool === "sticky" ? (
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {STICKY_COLORS.map((swatch) => (
                <button
                  key={swatch.name}
                  type="button"
                  onClick={() => setStickyColor(swatch.name)}
                  aria-label={`Sticky note ${swatch.name}`}
                  aria-pressed={stickyColor === swatch.name}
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
                      aria-pressed={activeConfig.color.toLowerCase() === hex.toLowerCase()}
                      className={`h-5 w-5 rounded-full border-2 ${
                        activeConfig.color.toLowerCase() === hex.toLowerCase()
                          ? "scale-110 border-ink"
                          : "border-line-strong"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    aria-label="Custom colour"
                    value={activeConfig.color}
                    onChange={(event) =>
                      updateToolSetting(popoverTool, { color: event.target.value })
                    }
                    className="h-5 w-5 cursor-pointer rounded-full border border-line bg-transparent p-0"
                  />
                </div>

                <div>
                  <label className="flex justify-between text-xs text-ink-soft">
                    <span>Stroke</span>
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
                    aria-label="Stroke width"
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

      {/* Minimal Excalidraw-style unified pill toolbar */}
      <div className="pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto overscroll-x-contain rounded-[var(--radius-xl)] border border-line-strong bg-surface/95 px-1.5 py-1 shadow-lift backdrop-blur-md no-scrollbar sm:px-2 sm:py-1.5">
        <ToolGlyph
          active={activeTool === "select"}
          title="Select"
          shortcut="V"
          onClick={() => pickTool("select")}
        >
          <HugeiconsIcon icon={Cursor01Icon} size={17} />
        </ToolGlyph>

        <ToolGlyph
          active={activeTool === "hand"}
          title="Pan"
          shortcut="G"
          onClick={() => pickTool("hand")}
        >
          <HugeiconsIcon icon={HandGripIcon} size={17} />
        </ToolGlyph>

        <div className="mx-1 h-5 w-px shrink-0 bg-line" />

        <ToolGlyph
          active={activeTool === "shape" && shapeKind === "rectangle"}
          title="Box / Rectangle"
          shortcut="R"
          onClick={() => pickShape("rectangle")}
        >
          <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
            <rect x="3" y="4" width="14" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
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

        <div className="mx-1 h-5 w-px shrink-0 bg-line" />

        <ToolGlyph
          active={activeTool === "pen"}
          title="Pen"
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
          active={activeTool === "eraser"}
          title="Eraser"
          shortcut="E"
          onClick={() => pickTool("eraser", "eraser")}
        >
          <HugeiconsIcon icon={Delete02Icon} size={17} />
        </ToolGlyph>

        <div className="mx-1 h-5 w-px shrink-0 bg-line" />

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

        <div className="mx-1 h-5 w-px shrink-0 bg-line" />

        <button
          type="button"
          onClick={undo}
          disabled={past.length === 0}
          aria-label="Undo (Cmd+Z)"
          title="Undo (⌘Z)"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] text-ink-soft hover:bg-paper-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-35 sm:h-9"
        >
          <HugeiconsIcon icon={UndoIcon} size={16} />
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={future.length === 0}
          aria-label="Redo (Shift+Cmd+Z)"
          title="Redo (⇧⌘Z)"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] text-ink-soft hover:bg-paper-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-35 sm:h-9"
        >
          <HugeiconsIcon icon={RedoIcon} size={16} />
        </button>
      </div>
    </div>
  );
}

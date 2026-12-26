"use client";

import { useMemo } from "react";
import { isBoundConnector } from "@/lib/notebooks/connectors";
import type { Arrowhead, EdgeStyle, FillStyle, StrokeStyle } from "@/lib/notebooks/elements";
import {
  useNotebookDoc,
  type AlignDirection,
  type CanvasElement,
} from "@/store/use-notebook-doc";

const STROKE_SWATCHES = ["#1B1712", "#E03131", "#2F9E44", "#1971C2", "#D98324"];
const BG_SWATCHES = ["transparent", "#FFC9C9", "#B2F2BB", "#A5D8FF", "#FFEC99"];
const STICKY_COLORS = [
  { name: "yellow", hex: "#FFE79A" },
  { name: "pink", hex: "#FFD3E0" },
  { name: "blue", hex: "#CFE6FF" },
  { name: "green", hex: "#D6F3D0" },
  { name: "purple", hex: "#E5D8FF" },
  { name: "orange", hex: "#FFDCC2" },
] as const;

const ARROWHEADS: { value: Arrowhead; label: string; glyph: string }[] = [
  { value: "none", label: "None", glyph: "—" },
  { value: "arrow", label: "Arrow", glyph: "→" },
  { value: "triangle", label: "Triangle", glyph: "▸" },
  { value: "dot", label: "Dot", glyph: "●" },
  { value: "bar", label: "Bar", glyph: "⊣" },
];

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-1.5 text-[11px] font-medium tracking-tight text-ink-soft">
      {children}
    </div>
  );
}

function SegButton({
  active,
  title,
  onClick,
  children,
}: {
  active: boolean;
  title: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex h-8 min-w-[32px] flex-1 items-center justify-center rounded-[var(--radius-sm)] border text-xs font-medium transition-colors ${
        active
          ? "border-accent/60 bg-accent-tint text-accent-ink"
          : "border-line/70 bg-paper/60 text-ink-soft hover:bg-paper-deep hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}

export function PropertiesPanel() {
  const {
    activePageId,
    elementsByPage,
    selectedIds,
    activeTool,
    shapeKind,
    zenMode,
    autoShape,
    toggleAutoShape,
    stickyColor,
    setStickyColor,
    toolSettings,
    updateToolSetting,
    updateTextSetting,
    shapeDefaults,
    updateShapeDefaults,
    eraserMode,
    setEraserMode,
    setEraserWidth,
    updateElement,
    updateElementsBatch,
    bringForward,
    sendBackward,
    bringToFront,
    sendToBack,
    alignSelected,
    duplicateSelected,
    toggleLock,
    deleteSelected,
  } = useNotebookDoc();

  const selectedElements = useMemo(() => {
    const list = elementsByPage[activePageId] ?? [];
    if (selectedIds.length === 0) return [];
    const set = new Set(selectedIds);
    return list.filter((el) => set.has(el.id));
  }, [elementsByPage, activePageId, selectedIds]);

  const single: CanvasElement | null = selectedElements.length === 1 ? selectedElements[0] : null;
  const multi = selectedElements.length > 1;

  // Show only when a drawing/creation tool is active OR an element is selected, and never in Zen mode.
  const isCreationTool =
    activeTool === "shape" ||
    activeTool === "pen" ||
    activeTool === "pencil" ||
    activeTool === "highlighter" ||
    activeTool === "eraser" ||
    activeTool === "text" ||
    activeTool === "sticky";

  if (zenMode || (!isCreationTool && selectedElements.length === 0)) {
    return null;
  }

  const isBoundArrow = single ? isBoundConnector(single) : false;
  const isArrowOrLine =
    (single?.content.kind === "shape" &&
      (single.content.shape === "arrow" || single.content.shape === "line")) ||
    (!single && activeTool === "shape" && (shapeKind === "arrow" || shapeKind === "line"));
  const isClosedShape =
    (single?.content.kind === "shape" &&
      (single.content.shape === "rectangle" ||
        single.content.shape === "diamond" ||
        single.content.shape === "ellipse")) ||
    (!single &&
      activeTool === "shape" &&
      (shapeKind === "rectangle" || shapeKind === "diamond" || shapeKind === "ellipse"));
  const isTextLike =
    single?.content.kind === "text" ||
    isClosedShape ||
    (!single && activeTool === "text");
  const isSticky = single?.content.kind === "sticky" || (!single && activeTool === "sticky");
  const isFreehand = !single && (activeTool === "pen" || activeTool === "pencil" || activeTool === "highlighter");
  const isEraser = !single && activeTool === "eraser";

  const currentStroke = single
    ? (single.style.color ?? "#1B1712")
    : activeTool === "pen"
      ? toolSettings.pen.color
      : activeTool === "pencil"
        ? toolSettings.pencil.color
        : activeTool === "highlighter"
          ? toolSettings.highlighter.color
          : activeTool === "text"
            ? toolSettings.text.color
            : toolSettings.shape.color;

  const currentFill = single
    ? (single.style.fillColor ?? "transparent")
    : shapeDefaults.fillColor;
  const currentFillStyle: FillStyle = single
    ? (single.style.fillStyle ?? "hachure")
    : shapeDefaults.fillStyle;
  const currentStrokeWidth = single
    ? (single.style.strokeWidth ?? 2)
    : activeTool === "pen"
      ? toolSettings.pen.strokeWidth
      : activeTool === "highlighter"
        ? toolSettings.highlighter.strokeWidth
        : toolSettings.shape.strokeWidth;
  const currentStrokeStyle: StrokeStyle = single
    ? (single.style.strokeStyle ?? "solid")
    : shapeDefaults.strokeStyle;
  const currentRoughness = single
    ? (single.style.roughness ?? 0)
    : shapeDefaults.roughness;
  const currentEdgeStyle: EdgeStyle = single
    ? (single.style.edgeStyle ?? "round")
    : shapeDefaults.edgeStyle;
  const currentOpacity = single
    ? Math.round((single.style.opacity ?? 1) * 100)
    : activeTool === "highlighter"
      ? Math.round(toolSettings.highlighter.opacity * 100)
      : 100;
  const currentFontFamily = single
    ? (single.style.fontFamily ?? "bn")
    : toolSettings.text.fontFamily;
  const currentFontSize = single
    ? (single.style.fontSize ?? 16)
    : toolSettings.text.fontSize;
  const currentTextAlign = single?.style.textAlign ?? "left";
  const currentCurve =
    single?.content.kind === "shape"
      ? (single.content.curve ?? "curved")
      : shapeDefaults.curve;
  const currentStartHead: Arrowhead =
    single?.content.kind === "shape" ? (single.content.startArrowhead ?? "none") : "none";
  const currentEndHead: Arrowhead =
    single?.content.kind === "shape" ? (single.content.endArrowhead ?? "arrow") : "arrow";

  function patchStyle(patch: Partial<CanvasElement["style"]>) {
    if (selectedElements.length > 0) {
      updateElementsBatch(
        selectedElements.map((el) => ({
          id: el.id,
          patch: { style: { ...el.style, ...patch } },
        })),
        true,
      );
      return;
    }
    if (activeTool === "pen" || activeTool === "pencil" || activeTool === "highlighter") {
      updateToolSetting(activeTool, {
        ...(patch.color ? { color: patch.color } : {}),
        ...(typeof patch.strokeWidth === "number" ? { strokeWidth: patch.strokeWidth } : {}),
        ...(typeof patch.opacity === "number" ? { opacity: patch.opacity } : {}),
      });
    } else if (activeTool === "text") {
      updateTextSetting({
        ...(patch.color ? { color: patch.color } : {}),
        ...(typeof patch.fontSize === "number" ? { fontSize: patch.fontSize } : {}),
      });
    } else if (activeTool === "shape") {
      if (patch.color || typeof patch.strokeWidth === "number") {
        updateToolSetting("shape", {
          ...(patch.color ? { color: patch.color } : {}),
          ...(typeof patch.strokeWidth === "number" ? { strokeWidth: patch.strokeWidth } : {}),
        });
      }
      updateShapeDefaults({
        ...(patch.fillColor !== undefined ? { fillColor: patch.fillColor } : {}),
        ...(patch.fillStyle !== undefined ? { fillStyle: patch.fillStyle } : {}),
        ...(patch.edgeStyle !== undefined ? { edgeStyle: patch.edgeStyle } : {}),
        ...(patch.strokeStyle !== undefined ? { strokeStyle: patch.strokeStyle } : {}),
        ...(patch.roughness !== undefined ? { roughness: patch.roughness } : {}),
      });
    }
  }

  return (
    <aside
      aria-label="Properties inspector"
      data-editor-chrome="1"
      onPointerDown={(event) => event.stopPropagation()}
      className="absolute left-3 top-3 z-20 hidden max-h-[calc(100%-4.75rem)] w-[200px] flex-col gap-2.5 overflow-y-auto rounded-[var(--radius-lg)] border border-line bg-surface/95 p-2.5 shadow-lift backdrop-blur-md lg:flex"
    >
      {isEraser ? (
        <>
          <div>
            <SectionLabel>Eraser mode</SectionLabel>
            <div className="flex gap-1">
              <SegButton active={eraserMode === "stroke"} title="Erase whole stroke" onClick={() => setEraserMode("stroke")}>
                Stroke
              </SegButton>
              <SegButton active={eraserMode === "pixel"} title="Pixel erase" onClick={() => setEraserMode("pixel")}>
                Pixel
              </SegButton>
            </div>
          </div>
          <div>
            <div className="mb-1 flex justify-between text-[11px] font-medium text-ink-soft">
              <span>Size</span>
              <span className="tnum">{toolSettings.eraser.strokeWidth}px</span>
            </div>
            <input
              type="range"
              min={8}
              max={64}
              value={toolSettings.eraser.strokeWidth}
              onChange={(e) => setEraserWidth(Number(e.target.value))}
              aria-label="Eraser size"
              className="w-full accent-accent"
            />
          </div>
        </>
      ) : (
        <>
          {/* Sticky color */}
          {isSticky && (
            <div>
              <SectionLabel>Note colour</SectionLabel>
              <div className="flex flex-wrap gap-1.5">
                {STICKY_COLORS.map((s) => (
                  <button
                    key={s.name}
                    type="button"
                    aria-label={`Sticky ${s.name}`}
                    onClick={() => {
                      if (selectedElements.length > 0) {
                        patchStyle({ stickyColor: s.name });
                      } else {
                        setStickyColor(s.name);
                      }
                    }}
                    className={`h-6 w-6 rounded-[var(--radius-sm)] border ${
                      (single?.style.stickyColor ?? stickyColor) === s.name
                        ? "ring-2 ring-accent ring-offset-1 border-ink"
                        : "border-line-strong"
                    }`}
                    style={{ backgroundColor: s.hex }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Stroke color */}
          {!isSticky && (
            <div>
              <SectionLabel>Stroke</SectionLabel>
              <div className="flex items-center gap-1">
                {STROKE_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Stroke ${hex}`}
                    onClick={() => patchStyle({ color: hex })}
                    className={`h-6 w-6 rounded-[var(--radius-sm)] border transition-transform hover:scale-105 ${
                      currentStroke.toLowerCase() === hex.toLowerCase()
                        ? "ring-2 ring-accent ring-offset-1 border-ink"
                        : "border-line-strong"
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
                <span className="mx-0.5 h-5 w-px bg-line" />
                <input
                  type="color"
                  aria-label="Custom stroke colour"
                  value={currentStroke.startsWith("#") ? currentStroke : "#1B1712"}
                  onChange={(e) => patchStyle({ color: e.target.value })}
                  className="h-6 w-6 cursor-pointer rounded-[var(--radius-sm)] border border-line bg-transparent p-0"
                />
              </div>
            </div>
          )}

          {/* Background fill for closed shapes */}
          {isClosedShape && (
            <>
              <div>
                <SectionLabel>Background</SectionLabel>
                <div className="flex items-center gap-1">
                  {BG_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Fill ${hex}`}
                      onClick={() => patchStyle({ fillColor: hex })}
                      className={`h-6 w-6 rounded-[var(--radius-sm)] border transition-transform hover:scale-105 ${
                        currentFill.toLowerCase() === hex.toLowerCase()
                          ? "ring-2 ring-accent ring-offset-1 border-ink"
                          : "border-line-strong"
                      }`}
                      style={
                        hex === "transparent"
                          ? {
                              backgroundImage:
                                "linear-gradient(45deg, var(--line) 25%, transparent 25%), linear-gradient(-45deg, var(--line) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, var(--line) 75%), linear-gradient(-45deg, transparent 75%, var(--line) 75%)",
                              backgroundSize: "8px 8px",
                              backgroundPosition: "0 0, 0 4px, 4px -4px, -4px 0",
                            }
                          : { backgroundColor: hex }
                      }
                    />
                  ))}
                  <span className="mx-0.5 h-5 w-px bg-line" />
                  <input
                    type="color"
                    aria-label="Custom background colour"
                    value={currentFill.startsWith("#") ? currentFill : "#A5D8FF"}
                    onChange={(e) => patchStyle({ fillColor: e.target.value })}
                    className="h-6 w-6 cursor-pointer rounded-[var(--radius-sm)] border border-line bg-transparent p-0"
                  />
                </div>
              </div>

              {currentFill !== "transparent" && (
                <div>
                  <SectionLabel>Fill</SectionLabel>
                  <div className="flex gap-1">
                    <SegButton
                      active={currentFillStyle === "hachure"}
                      title="Hachure fill"
                      onClick={() => patchStyle({ fillStyle: "hachure" })}
                    >
                      <svg viewBox="0 0 18 18" className="h-4 w-4" aria-hidden="true">
                        <path d="M3 13L13 3M3 8L8 3M8 15L15 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                      </svg>
                    </SegButton>
                    <SegButton
                      active={currentFillStyle === "cross-hatch"}
                      title="Cross-hatch fill"
                      onClick={() => patchStyle({ fillStyle: "cross-hatch" })}
                    >
                      <svg viewBox="0 0 18 18" className="h-4 w-4" aria-hidden="true">
                        <path d="M3 13L13 3M5 15L15 5M5 3L15 13M3 5L13 15" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                      </svg>
                    </SegButton>
                    <SegButton
                      active={currentFillStyle === "solid"}
                      title="Solid fill"
                      onClick={() => patchStyle({ fillStyle: "solid" })}
                    >
                      <span className="h-3.5 w-3.5 rounded-[3px] bg-current" />
                    </SegButton>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Auto-shape toggle when Pen is active */}
          {!single && activeTool === "pen" && (
            <div>
              <SectionLabel>Smart ink</SectionLabel>
              <div className="flex gap-1">
                <SegButton
                  active={autoShape}
                  title="Auto-snap drawn circles, boxes, diamonds & lines (Shift+X)"
                  onClick={toggleAutoShape}
                >
                  {autoShape ? "✦ Auto-shape: On" : "Auto-shape: Off"}
                </SegButton>
              </div>
              <p lang="bn" className="mt-1 text-[10px] leading-relaxed text-muted">
                বৃত্ত/বক্স আঁকলে অটো নিখুঁত হবে; বাংলা/ইংরেজি অক্ষর স্মুথ থাকবে।
              </p>
            </div>
          )}

          {/* Stroke width */}
          {(isClosedShape || isArrowOrLine || isFreehand) && (() => {
            const widthOptions = [
              { label: "Thin", w: isFreehand && activeTool === "highlighter" ? 12 : 1.5 },
              { label: "Medium", w: isFreehand && activeTool === "highlighter" ? 18 : 2.5 },
              { label: "Bold", w: isFreehand && activeTool === "highlighter" ? 28 : 4 },
            ];
            const closestOption = widthOptions.reduce((best, opt) =>
              Math.abs(currentStrokeWidth - opt.w) < Math.abs(currentStrokeWidth - best.w)
                ? opt
                : best,
            );
            return (
              <div>
                <SectionLabel>Stroke width</SectionLabel>
                <div className="flex gap-1">
                  {widthOptions.map((opt) => (
                    <SegButton
                      key={opt.label}
                      active={closestOption.label === opt.label}
                      title={opt.label}
                      onClick={() => patchStyle({ strokeWidth: opt.w })}
                    >
                      <span
                        className="w-4 rounded-full bg-current"
                        style={{ height: opt.label === "Thin" ? 1.5 : opt.label === "Medium" ? 2.5 : 4 }}
                      />
                    </SegButton>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* Stroke style */}
          {(isClosedShape || isArrowOrLine) && (
            <div>
              <SectionLabel>Stroke style</SectionLabel>
              <div className="flex gap-1">
                {(["solid", "dashed", "dotted"] as StrokeStyle[]).map((st) => (
                  <SegButton
                    key={st}
                    active={currentStrokeStyle === st}
                    title={`Stroke ${st}`}
                    onClick={() => patchStyle({ strokeStyle: st })}
                  >
                    {st === "solid" ? "—" : st === "dashed" ? "- -" : "···"}
                  </SegButton>
                ))}
              </div>
            </div>
          )}

          {/* Sloppiness (hand-drawn rough paths) */}
          {isClosedShape && (
            <div>
              <SectionLabel>Sloppiness</SectionLabel>
              <div className="flex gap-1">
                {[
                  { label: "Architect", value: 0, glyph: "▭" },
                  { label: "Artist", value: 1, glyph: "∿" },
                  { label: "Cartoonist", value: 2, glyph: "≈" },
                ].map((opt) => (
                  <SegButton
                    key={opt.label}
                    active={currentRoughness === opt.value}
                    title={opt.label}
                    onClick={() => patchStyle({ roughness: opt.value })}
                  >
                    {opt.glyph}
                  </SegButton>
                ))}
              </div>
            </div>
          )}

          {/* Edges sharp/round */}
          {((single?.content.kind === "shape" && single.content.shape === "rectangle") ||
            (!single && activeTool === "shape" && shapeKind === "rectangle")) && (
            <div>
              <SectionLabel>Edges</SectionLabel>
              <div className="flex gap-1">
                <SegButton
                  active={currentEdgeStyle === "sharp"}
                  title="Sharp edges"
                  onClick={() => patchStyle({ edgeStyle: "sharp" })}
                >
                  Sharp
                </SegButton>
                <SegButton
                  active={currentEdgeStyle === "round"}
                  title="Round edges"
                  onClick={() => patchStyle({ edgeStyle: "round" })}
                >
                  Round
                </SegButton>
              </div>
            </div>
          )}

          {/* Arrow type & arrowheads */}
          {(isBoundArrow || (!single && activeTool === "shape" && shapeKind === "arrow")) && (
            <>
              <div>
                <SectionLabel>Arrow type</SectionLabel>
                <div className="flex gap-1">
                  {(["straight", "curved", "elbow"] as const).map((curveOpt) => (
                    <SegButton
                      key={curveOpt}
                      active={currentCurve === curveOpt}
                      title={`${curveOpt} arrow`}
                      onClick={() => {
                        if (single?.content.kind === "shape") {
                          updateElement(
                            single.id,
                            { content: { ...single.content, curve: curveOpt } },
                            true,
                          );
                        } else {
                          updateShapeDefaults({ curve: curveOpt });
                        }
                      }}
                    >
                      {curveOpt === "straight" ? "↗" : curveOpt === "curved" ? "↷" : "↳"}
                    </SegButton>
                  ))}
                </div>
              </div>

              {isBoundArrow && single?.content.kind === "shape" && (
                <div>
                  <SectionLabel>Arrowheads</SectionLabel>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      aria-label="Start arrowhead"
                      value={currentStartHead}
                      onChange={(e) => {
                        if (single.content.kind !== "shape") return;
                        updateElement(
                          single.id,
                          {
                            content: {
                              ...single.content,
                              startArrowhead: e.target.value as Arrowhead,
                            },
                          },
                          true,
                        );
                      }}
                      className="h-8 rounded-[var(--radius-sm)] border border-line bg-paper px-1.5 text-xs text-ink"
                    >
                      {ARROWHEADS.map((ah) => (
                        <option key={ah.value} value={ah.value}>
                          {ah.glyph} {ah.label}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="End arrowhead"
                      value={currentEndHead}
                      onChange={(e) => {
                        if (single.content.kind !== "shape") return;
                        updateElement(
                          single.id,
                          {
                            content: {
                              ...single.content,
                              endArrowhead: e.target.value as Arrowhead,
                            },
                          },
                          true,
                        );
                      }}
                      className="h-8 rounded-[var(--radius-sm)] border border-line bg-paper px-1.5 text-xs text-ink"
                    >
                      {ARROWHEADS.map((ah) => (
                        <option key={ah.value} value={ah.value}>
                          {ah.glyph} {ah.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Typography (Text & shape labels) */}
          {isTextLike && (
            <>
              <div>
                <SectionLabel>Font family</SectionLabel>
                <div className="flex gap-1">
                  <SegButton
                    active={currentFontFamily === "hand-en" || currentFontFamily === "hand-bn"}
                    title="Hand-drawn"
                    onClick={() => patchStyle({ fontFamily: "hand-en" })}
                  >
                    ✎
                  </SegButton>
                  <SegButton
                    active={currentFontFamily === "bn" || currentFontFamily === "sans"}
                    title="Normal"
                    onClick={() => patchStyle({ fontFamily: "bn" })}
                  >
                    Aa
                  </SegButton>
                  <SegButton
                    active={currentFontFamily === "mono"}
                    title="Code"
                    onClick={() => patchStyle({ fontFamily: "mono" })}
                  >
                    {"</>"}
                  </SegButton>
                </div>
              </div>

              <div>
                <SectionLabel>Font size</SectionLabel>
                <div className="flex gap-1">
                  {[
                    { label: "S", size: 14 },
                    { label: "M", size: 18 },
                    { label: "L", size: 24 },
                    { label: "XL", size: 32 },
                  ].map((opt) => (
                    <SegButton
                      key={opt.label}
                      active={currentFontSize === opt.size}
                      title={`Font size ${opt.label}`}
                      onClick={() => patchStyle({ fontSize: opt.size })}
                    >
                      {opt.label}
                    </SegButton>
                  ))}
                </div>
              </div>

              {single?.content.kind === "text" && (
                <div>
                  <SectionLabel>Text align</SectionLabel>
                  <div className="flex gap-1">
                    {(["left", "center", "right"] as const).map((align) => (
                      <SegButton
                        key={align}
                        active={currentTextAlign === align}
                        title={`Align ${align}`}
                        onClick={() => patchStyle({ textAlign: align })}
                      >
                        {align === "left" ? "≡" : align === "center" ? "≣" : "≡"}
                      </SegButton>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* Opacity slider */}
          <div>
            <div className="mb-1 flex justify-between text-[11px] font-medium text-ink-soft">
              <span>Opacity</span>
              <span className="tnum">{currentOpacity}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              step={5}
              value={currentOpacity}
              onChange={(e) => patchStyle({ opacity: Number(e.target.value) / 100 })}
              aria-label="Opacity"
              className="w-full accent-accent"
            />
          </div>

          {/* Layers (when single selected) */}
          {single && (
            <div>
              <SectionLabel>Layers</SectionLabel>
              <div className="flex gap-1">
                <SegButton active={false} title="Send to back" onClick={() => sendToBack(single.id)}>
                  ⤓
                </SegButton>
                <SegButton active={false} title="Send backward" onClick={() => sendBackward(single.id)}>
                  ↓
                </SegButton>
                <SegButton active={false} title="Bring forward" onClick={() => bringForward(single.id)}>
                  ↑
                </SegButton>
                <SegButton active={false} title="Bring to front" onClick={() => bringToFront(single.id)}>
                  ⤒
                </SegButton>
              </div>
            </div>
          )}

          {/* Multi-select alignment */}
          {multi && (
            <div>
              <SectionLabel>Align ({selectedElements.length})</SectionLabel>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { dir: "left", label: "Align left", glyph: "⇤" },
                    { dir: "center-h", label: "Center horizontally", glyph: "↔" },
                    { dir: "right", label: "Align right", glyph: "⇥" },
                    { dir: "top", label: "Align top", glyph: "⤒" },
                    { dir: "center-v", label: "Center vertically", glyph: "↕" },
                    { dir: "bottom", label: "Align bottom", glyph: "⤓" },
                  ] as { dir: AlignDirection; label: string; glyph: string }[]
                ).map((a) => (
                  <SegButton
                    key={a.dir}
                    active={false}
                    title={a.label}
                    onClick={() => alignSelected(a.dir)}
                  >
                    {a.glyph}
                  </SegButton>
                ))}
              </div>
            </div>
          )}

          {/* Actions */}
          {selectedElements.length > 0 && (
            <div className="border-t border-line pt-2">
              <SectionLabel>Actions</SectionLabel>
              <div className="flex gap-1">
                <SegButton active={false} title="Duplicate (Cmd+D)" onClick={duplicateSelected}>
                  ⧉
                </SegButton>
                {single && (
                  <SegButton
                    active={Boolean(single.style.locked)}
                    title={single.style.locked ? "Unlock" : "Lock"}
                    onClick={() => toggleLock(single.id)}
                  >
                    {single.style.locked ? "🔒" : "🔓"}
                  </SegButton>
                )}
                <button
                  type="button"
                  title="Delete"
                  aria-label="Delete selected"
                  onClick={deleteSelected}
                  className="inline-flex h-8 flex-1 items-center justify-center rounded-[var(--radius-sm)] border border-danger/30 bg-danger/5 text-xs font-medium text-danger hover:bg-danger/15"
                >
                  ✕
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </aside>
  );
}

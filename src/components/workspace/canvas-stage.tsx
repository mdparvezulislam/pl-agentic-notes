"use client";

import { useEffect, useRef, useState } from "react";
import { getStroke } from "perfect-freehand";
import katex from "katex";
import "katex/dist/katex.min.css";
import { PAGE_HEIGHT, PAGE_WIDTH, pointInPolygon, type Point2D } from "@/lib/notebooks/geometry";
import { findStickyPlacementNextTo } from "@/lib/notebooks/placement";
import { buildPageSummary } from "@/lib/ai/context";
import { TemplateRenderer } from "@/components/workspace/template-renderer";
import { useNotebookDoc, type CanvasElement } from "@/store/use-notebook-doc";
import { toast } from "sonner";

function getSvgPathFromStroke(stroke: number[][]): string {
  if (!stroke.length) return "";
  const d = stroke.reduce(
    (acc, [x0, y0], i, arr) => {
      const [x1, y1] = arr[(i + 1) % arr.length];
      acc.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
      return acc;
    },
    ["M", ...stroke[0], "Q"] as (string | number)[],
  );
  d.push("Z");
  return d.join(" ");
}

function StickyCard({
  el,
  onChangeText,
}: {
  el: CanvasElement;
  onChangeText: (text: string) => void;
}) {
  const colorName = el.style.stickyColor ?? "yellow";
  const bg = `var(--sticky-${colorName})`;
  const fg = `var(--sticky-${colorName}-ink)`;
  const text = el.content.kind === "sticky" ? el.content.text : "";

  return (
    <div
      className="h-full w-full rounded-[var(--radius-md)] p-3 shadow-paper"
      style={{ backgroundColor: bg, color: fg }}
    >
      <textarea
        value={text}
        onChange={(e) => onChangeText(e.target.value)}
        placeholder="Write sticky note..."
        className="h-full w-full resize-none bg-transparent text-sm leading-relaxed focus:outline-none"
        style={{ color: fg }}
      />
    </div>
  );
}

function EquationBlock({ latex }: { latex: string }) {
  let html = "";
  try {
    html = katex.renderToString(latex, { throwOnError: false, displayMode: true });
  } catch {
    html = latex;
  }
  return (
    <div
      className="flex h-full w-full items-center justify-center overflow-auto rounded-[var(--radius-md)] border border-line bg-surface p-3 text-ink"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export function CanvasStage() {
  const {
    notebookId,
    pages,
    activePageId,
    elementsByPage,
    selectedIds,
    setSelectedIds,
    activeTool,
    shapeKind,
    eraserMode,
    stickyColor,
    toolSettings,
    zoom,
    addElement,
    updateElement,
    deleteElementById,
    commitHistorySnapshot,
    previewElements,
    commitPreview,
    discardPreview,
    setAiDrawerOpen,
    setAiAttachedContext,
  } = useNotebookDoc();

  const [explaining, setExplaining] = useState(false);

  const activePage = pages.find((p) => p.id === activePageId) ?? pages[0];
  const elements = activePage ? elementsByPage[activePage.id] ?? [] : [];

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [livePoints, setLivePoints] = useState<[number, number, number][]>([]);
  const [lassoPoints, setLassoPoints] = useState<Point2D[]>([]);
  const [shapeDraft, setShapeDraft] = useState<{ x: number; y: number; w: number; h: number } | null>(
    null,
  );
  const isDrawingRef = useRef(false);
  const dragStateRef = useRef<{
    mode: "move" | "resize";
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  // Render committed strokes + live stroke onto HTML5 Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = PAGE_WIDTH * dpr;
    canvas.height = PAGE_HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);

    const drawFreehand = (
      pts: [number, number, number?][],
      color: string,
      size: number,
      opacity: number,
      tool: "pen" | "pencil" | "highlighter",
    ) => {
      if (pts.length === 0) return;
      const outline = getStroke(
        pts.map(([x, y, p]) => [x, y, p ?? 0.5]),
        {
        size,
        thinning: tool === "highlighter" ? 0 : 0.45,
        smoothing: 0.5,
        streamline: 0.5,
        simulatePressure: true,
      });
      const path = new Path2D(getSvgPathFromStroke(outline));
      ctx.save();
      ctx.globalAlpha = opacity;
      if (tool === "highlighter") {
        ctx.globalCompositeOperation = "multiply";
      }
      ctx.fillStyle = color;
      ctx.fill(path);
      if (tool === "pencil") {
        ctx.globalAlpha = opacity * 0.35;
        ctx.strokeStyle = color;
        ctx.lineWidth = 0.7;
        ctx.stroke(path);
      }
      ctx.restore();
    };

    for (const el of elements) {
      if (el.type === "stroke" && el.content.kind === "stroke") {
        drawFreehand(
          el.content.points,
          el.style.color ?? "#1B1712",
          el.style.strokeWidth ?? 3,
          el.style.opacity ?? 1,
          el.style.tool ?? "pen",
        );
      }
    }

    if (
      livePoints.length > 0 &&
      (activeTool === "pen" || activeTool === "pencil" || activeTool === "highlighter")
    ) {
      const cfg = toolSettings[activeTool];
      drawFreehand(livePoints, cfg.color, cfg.strokeWidth, cfg.opacity, activeTool);
    }

    if (lassoPoints.length > 1) {
      ctx.save();
      ctx.strokeStyle = "#0F766E";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(lassoPoints[0].x, lassoPoints[0].y);
      for (let i = 1; i < lassoPoints.length; i++) {
        ctx.lineTo(lassoPoints[i].x, lassoPoints[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }
  }, [elements, livePoints, lassoPoints, activeTool, toolSettings]);

  if (!activePage) return null;

  function toPageCoords(e: React.PointerEvent): [number, number, number] {
    const rect = stageRef.current!.getBoundingClientRect();
    const x = (e.clientX - rect.left) / zoom;
    const y = (e.clientY - rect.top) / zoom;
    const pressure = e.pressure > 0 ? e.pressure : 0.5;
    return [x, y, pressure];
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.target !== e.currentTarget && activeTool === "select") return;
    const [x, y, pressure] = toPageCoords(e);

    if (activeTool === "pen" || activeTool === "pencil" || activeTool === "highlighter") {
      e.currentTarget.setPointerCapture(e.pointerId);
      isDrawingRef.current = true;
      setLivePoints([[x, y, pressure]]);
      return;
    }

    if (activeTool === "eraser") {
      e.currentTarget.setPointerCapture(e.pointerId);
      isDrawingRef.current = true;
      eraseAt(x, y);
      return;
    }

    if (activeTool === "lasso") {
      e.currentTarget.setPointerCapture(e.pointerId);
      isDrawingRef.current = true;
      setLassoPoints([{ x, y }]);
      return;
    }

    if (activeTool === "shape") {
      e.currentTarget.setPointerCapture(e.pointerId);
      isDrawingRef.current = true;
      setShapeDraft({ x, y, w: 0, h: 0 });
      return;
    }

    if (activeTool === "text") {
      addElement({
        id: crypto.randomUUID(),
        pageId: activePage.id,
        type: "text",
        x,
        y,
        width: 240,
        height: 80,
        rotation: 0,
        zIndex: elements.length + 1,
        content: { kind: "text", text: "", lang: "bn" },
        style: { fontFamily: "bn", fontSize: 16 },
        createdBy: "user",
      });
      return;
    }

    if (activeTool === "sticky") {
      addElement({
        id: crypto.randomUUID(),
        pageId: activePage.id,
        type: "sticky",
        x,
        y,
        width: 200,
        height: 180,
        rotation: 0,
        zIndex: elements.length + 1,
        content: { kind: "sticky", text: "", lang: "bn" },
        style: { stickyColor },
        createdBy: "user",
      });
      return;
    }

    if (activeTool === "select" || activeTool === "ai_cursor") {
      setSelectedIds([]);
    }
  }

  const selectedElements = elements.filter((el) => selectedIds.includes(el.id));
  const activePreviewForPage = previewElements.filter((el) => el.pageId === activePage.id);

  async function handleAiCursorExplain() {
    if (selectedElements.length === 0 || explaining) return;
    setExplaining(true);
    try {
      const selectedSummary = buildPageSummary(selectedElements);
      const res = await fetch("/api/ai/cursor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notebookId,
          pageId: activePage.id,
          selectedSummary,
        }),
      });
      const data = (await res.json()) as {
        explanation?: string;
        error?: { messageBn?: string };
      };
      if (!res.ok || !data.explanation) {
        toast.error(data.error?.messageBn ?? "ব্যাখ্যা তৈরি করা যায়নি।");
        return;
      }
      const target = selectedElements[0];
      const pos = findStickyPlacementNextTo(target, elements);
      addElement({
        id: crypto.randomUUID(),
        pageId: activePage.id,
        type: "sticky",
        x: pos.x,
        y: pos.y,
        width: 240,
        height: 165,
        rotation: 0,
        zIndex: elements.length + 1,
        content: { kind: "sticky", text: data.explanation, lang: "bn" },
        style: { stickyColor: "blue" },
        createdBy: "agent",
      });
      toast.success("ব্যাখ্যা স্টিকি নোটে যোগ হয়েছে!");
    } catch {
      toast.error("AI Cursor সমস্যা হয়েছে।");
    } finally {
      setExplaining(false);
    }
  }

  function eraseAt(px: number, py: number) {
    const radius = toolSettings.eraser.strokeWidth;
    for (const el of elements) {
      if (el.type === "stroke" && el.content.kind === "stroke") {
        const hit = el.content.points.some(
          ([sx, sy]) => Math.hypot(sx - px, sy - py) <= radius + 4,
        );
        if (hit) {
          if (eraserMode === "stroke") {
            deleteElementById(activePage.id, el.id);
          } else {
            const remaining = el.content.points.filter(
              ([sx, sy]) => Math.hypot(sx - px, sy - py) > radius,
            );
            if (remaining.length < 2) {
              deleteElementById(activePage.id, el.id);
            } else {
              updateElement(el.id, { content: { kind: "stroke", points: remaining } }, true);
            }
          }
        }
      }
    }
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!isDrawingRef.current) return;
    const [x, y, pressure] = toPageCoords(e);

    if (activeTool === "pen" || activeTool === "pencil" || activeTool === "highlighter") {
      setLivePoints((prev) => [...prev, [x, y, pressure]]);
    } else if (activeTool === "eraser") {
      eraseAt(x, y);
    } else if (activeTool === "lasso") {
      setLassoPoints((prev) => [...prev, { x, y }]);
    } else if (activeTool === "shape" && shapeDraft) {
      setShapeDraft((prev) => (prev ? { ...prev, w: x - prev.x, h: y - prev.y } : null));
    }
  }

  function handlePointerUp() {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;

    if (
      livePoints.length > 1 &&
      (activeTool === "pen" || activeTool === "pencil" || activeTool === "highlighter")
    ) {
      const xs = livePoints.map((p) => p[0]);
      const ys = livePoints.map((p) => p[1]);
      const minX = Math.min(...xs);
      const minY = Math.min(...ys);
      const maxX = Math.max(...xs);
      const maxY = Math.max(...ys);
      const cfg = toolSettings[activeTool];

      addElement({
        id: crypto.randomUUID(),
        pageId: activePage.id,
        type: "stroke",
        x: minX,
        y: minY,
        width: Math.max(8, maxX - minX),
        height: Math.max(8, maxY - minY),
        rotation: 0,
        zIndex: elements.length + 1,
        content: { kind: "stroke", points: livePoints },
        style: {
          color: cfg.color,
          strokeWidth: cfg.strokeWidth,
          opacity: cfg.opacity,
          tool: activeTool,
        },
        createdBy: "user",
      });
      setLivePoints([]);
      return;
    }

    if (activeTool === "lasso" && lassoPoints.length > 3) {
      const matched = elements
        .filter((el) =>
          pointInPolygon({ x: el.x + el.width / 2, y: el.y + el.height / 2 }, lassoPoints),
        )
        .map((el) => el.id);
      setSelectedIds(matched);
      setLassoPoints([]);
      return;
    }

    if (activeTool === "shape" && shapeDraft) {
      const x = shapeDraft.w < 0 ? shapeDraft.x + shapeDraft.w : shapeDraft.x;
      const y = shapeDraft.h < 0 ? shapeDraft.y + shapeDraft.h : shapeDraft.y;
      const width = Math.max(32, Math.abs(shapeDraft.w));
      const height = Math.max(32, Math.abs(shapeDraft.h));
      addElement({
        id: crypto.randomUUID(),
        pageId: activePage.id,
        type: "shape",
        x,
        y,
        width,
        height,
        rotation: 0,
        zIndex: elements.length + 1,
        content: { kind: "shape", shape: shapeKind },
        style: { color: "#1B1712", strokeWidth: 2 },
        createdBy: "user",
      });
      setShapeDraft(null);
      return;
    }

    setLivePoints([]);
    setLassoPoints([]);
    setShapeDraft(null);
  }

  return (
    <div className="flex flex-1 items-start justify-center overflow-auto bg-paper-deep/40 p-4 sm:p-8">
      <div
        id="canvas-page-stage"
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerMoveCapture={(e) => {
          const drag = dragStateRef.current;
          if (!drag) return;
          const dx = (e.clientX - drag.startX) / zoom;
          const dy = (e.clientY - drag.startY) / zoom;
          if (drag.mode === "move") {
            updateElement(drag.id, { x: drag.origX + dx, y: drag.origY + dy });
          } else {
            updateElement(drag.id, {
              width: Math.max(40, drag.origW + dx),
              height: Math.max(32, drag.origH + dy),
            });
          }
        }}
        onPointerUpCapture={() => {
          if (dragStateRef.current) {
            dragStateRef.current = null;
          }
        }}
        style={{
          width: PAGE_WIDTH,
          height: PAGE_HEIGHT,
          transform: `scale(${zoom})`,
          transformOrigin: "top center",
        }}
        className={`relative shrink-0 rounded-[var(--radius-md)] border border-line bg-surface shadow-paper ${
          activeTool === "hand"
            ? "cursor-grab"
            : activeTool === "select"
              ? "cursor-default"
              : "cursor-crosshair"
        }`}
      >
        <TemplateRenderer templateId={activePage.template} />

        {/* Stroke Canvas Layer */}
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 h-full w-full"
        />

        {/* Draft shape preview */}
        {shapeDraft && (
          <div
            className="pointer-events-none absolute border-2 border-dashed border-accent bg-accent-tint/20"
            style={{
              left: shapeDraft.w < 0 ? shapeDraft.x + shapeDraft.w : shapeDraft.x,
              top: shapeDraft.h < 0 ? shapeDraft.y + shapeDraft.h : shapeDraft.y,
              width: Math.abs(shapeDraft.w),
              height: Math.abs(shapeDraft.h),
              borderRadius: shapeKind === "ellipse" ? "9999px" : "4px",
            }}
          />
        )}

        {/* DOM Overlay Layer */}
        {elements.map((el) => {
          if (el.type === "stroke") return null;
          const isSelected = selectedIds.includes(el.id);

          return (
            <div
              key={el.id}
              onClick={(e) => {
                e.stopPropagation();
                if (e.shiftKey) {
                  setSelectedIds(
                    isSelected ? selectedIds.filter((s) => s !== el.id) : [...selectedIds, el.id],
                  );
                } else {
                  setSelectedIds([el.id]);
                }
              }}
              onPointerDown={(e) => {
                if (activeTool !== "select") return;
                e.stopPropagation();
                commitHistorySnapshot();
                dragStateRef.current = {
                  mode: "move",
                  id: el.id,
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: el.x,
                  origY: el.y,
                  origW: el.width,
                  origH: el.height,
                };
              }}
              style={{
                left: el.x,
                top: el.y,
                width: el.width,
                height: el.height,
                zIndex: el.zIndex,
              }}
              className={`absolute ${
                isSelected ? "ring-2 ring-accent ring-offset-1" : ""
              }`}
            >
              {el.content.kind === "text" && (
                <textarea
                  lang={el.content.lang ?? "bn"}
                  value={el.content.text}
                  onChange={(e) =>
                    updateElement(el.id, {
                      content: { kind: "text", text: e.target.value, lang: "bn" },
                    })
                  }
                  placeholder="এখানে লিখুন..."
                  className="h-full w-full resize-none rounded-[var(--radius-sm)] border border-transparent bg-transparent p-1.5 text-base text-ink focus:border-line-strong focus:bg-surface/80 focus:outline-none"
                />
              )}

              {el.content.kind === "sticky" && (
                <StickyCard
                  el={el}
                  onChangeText={(text) =>
                    updateElement(el.id, {
                      content: { kind: "sticky", text, lang: "bn" },
                    })
                  }
                />
              )}

              {el.content.kind === "shape" && (
                <svg className="h-full w-full overflow-visible">
                  {el.content.shape === "rectangle" && (
                    <rect
                      x={2}
                      y={2}
                      width={Math.max(4, el.width - 4)}
                      height={Math.max(4, el.height - 4)}
                      rx={4}
                      fill="none"
                      stroke={el.style.color ?? "#1B1712"}
                      strokeWidth={2}
                    />
                  )}
                  {el.content.shape === "ellipse" && (
                    <ellipse
                      cx={el.width / 2}
                      cy={el.height / 2}
                      rx={Math.max(4, el.width / 2 - 2)}
                      ry={Math.max(4, el.height / 2 - 2)}
                      fill="none"
                      stroke={el.style.color ?? "#1B1712"}
                      strokeWidth={2}
                    />
                  )}
                  {el.content.shape === "line" && (
                    <line
                      x1={0}
                      y1={el.height / 2}
                      x2={el.width}
                      y2={el.height / 2}
                      stroke={el.style.color ?? "#1B1712"}
                      strokeWidth={2}
                    />
                  )}
                  {el.content.shape === "arrow" && (
                    <g>
                      <line
                        x1={0}
                        y1={el.height / 2}
                        x2={Math.max(8, el.width - 8)}
                        y2={el.height / 2}
                        stroke={el.style.color ?? "#1B1712"}
                        strokeWidth={2}
                      />
                      <polygon
                        points={`${el.width},${el.height / 2} ${el.width - 10},${el.height / 2 - 5} ${el.width - 10},${el.height / 2 + 5}`}
                        fill={el.style.color ?? "#1B1712"}
                      />
                    </g>
                  )}
                </svg>
              )}

              {el.content.kind === "image" && (
                <img
                  src={el.content.url}
                  alt={el.content.alt ?? "Uploaded image"}
                  className="h-full w-full rounded-[var(--radius-sm)] object-contain"
                />
              )}

              {el.content.kind === "file" && (
                <a
                  href={el.content.url}
                  download={el.content.fileName}
                  className="flex h-full w-full items-center justify-between rounded-[var(--radius-md)] border border-line bg-paper px-3 py-2 text-xs text-ink hover:bg-paper-deep"
                >
                  <span className="truncate font-medium">{el.content.fileName}</span>
                  <span className="shrink-0 rounded bg-accent-tint px-2 py-0.5 text-[10px] font-semibold text-accent-ink">
                    Download
                  </span>
                </a>
              )}

              {el.content.kind === "code" && (
                <textarea
                  value={el.content.code}
                  onChange={(e) =>
                    updateElement(el.id, {
                      content: {
                        kind: "code",
                        code: e.target.value,
                        language: el.content.kind === "code" ? el.content.language : "typescript",
                      },
                    })
                  }
                  className="h-full w-full resize-none rounded-[var(--radius-md)] border border-line bg-[#18181B] p-3 font-mono text-xs text-[#F4F4F5] focus:outline-none"
                />
              )}

              {el.content.kind === "equation" && <EquationBlock latex={el.content.latex} />}

              {el.content.kind === "table" && (
                <div className="h-full w-full overflow-auto rounded-[var(--radius-md)] border border-line bg-surface">
                  <table className="w-full border-collapse text-xs">
                    <tbody>
                      {el.content.rows.map((row, rIdx) => (
                        <tr key={rIdx} className={rIdx === 0 ? "bg-paper-deep font-semibold" : ""}>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="border border-line px-2 py-1.5 text-ink">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {el.content.kind === "list" && (
                <div className="h-full w-full overflow-auto rounded-[var(--radius-md)] border border-line bg-surface/90 p-3 text-sm text-ink">
                  <ul className="space-y-1.5">
                    {el.content.items.map((item, idx) => (
                      <li key={idx} className="flex items-center gap-2">
                        {el.content.kind === "list" && el.content.variant === "checklist" ? (
                          <input
                            type="checkbox"
                            checked={Boolean(item.checked)}
                            onChange={(e) => {
                              if (el.content.kind !== "list") return;
                              const next = el.content.items.map((it, i) =>
                                i === idx ? { ...it, checked: e.target.checked } : it,
                              );
                              updateElement(
                                el.id,
                                {
                                  content: {
                                    kind: "list",
                                    variant: el.content.variant,
                                    items: next,
                                  },
                                },
                                true,
                              );
                            }}
                          />
                        ) : el.content.kind === "list" && el.content.variant === "ordered" ? (
                          <span className="text-xs font-semibold text-muted">{idx + 1}.</span>
                        ) : (
                          <span className="text-xs text-muted">•</span>
                        )}
                        <span className={item.checked ? "line-through text-muted" : ""}>
                          {item.text}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {el.content.kind === "link" && (
                <a
                  href={el.content.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex h-full w-full overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface shadow-sm hover:border-accent"
                >
                  {el.content.thumbnailUrl && (
                    <img
                      src={el.content.thumbnailUrl}
                      alt={el.content.title ?? "Link thumbnail"}
                      className="h-full w-28 shrink-0 object-cover"
                    />
                  )}
                  <div className="flex min-w-0 flex-1 flex-col justify-center p-2.5">
                    <p className="truncate text-xs font-semibold text-ink">
                      {el.content.title ?? el.content.url}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-muted">
                      {el.content.description ?? el.content.url}
                    </p>
                  </div>
                </a>
              )}

              {el.content.kind === "diagram" && (
                <div className="flex h-full w-full flex-col rounded-[var(--radius-md)] border border-ai/40 bg-surface p-3 shadow-sm">
                  {el.content.title && (
                    <p className="mb-1 text-xs font-semibold text-ai">{el.content.title}</p>
                  )}
                  <svg className="h-full w-full flex-1 overflow-visible">
                    {el.content.edges.map((edge, idx) => {
                      if (el.content.kind !== "diagram") return null;
                      const from = el.content.nodes.find((n) => n.id === edge.from);
                      const to = el.content.nodes.find((n) => n.id === edge.to);
                      if (!from || !to) return null;
                      return (
                        <line
                          key={idx}
                          x1={from.x + from.width / 2}
                          y1={from.y + from.height / 2}
                          x2={to.x + to.width / 2}
                          y2={to.y + to.height / 2}
                          stroke="var(--ai)"
                          strokeWidth={1.8}
                        />
                      );
                    })}
                    {el.content.nodes.map((node) => (
                      <g key={node.id}>
                        <rect
                          x={node.x}
                          y={node.y}
                          width={node.width}
                          height={node.height}
                          rx={8}
                          fill="var(--ai-tint)"
                          stroke="var(--ai)"
                          strokeWidth={1.5}
                        />
                        <text
                          x={node.x + node.width / 2}
                          y={node.y + node.height / 2 + 4}
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight="600"
                          fill="var(--ink)"
                        >
                          {node.label.slice(0, 22)}
                        </text>
                      </g>
                    ))}
                  </svg>
                </div>
              )}

              {/* Resize handle */}
              {isSelected && activeTool === "select" && (
                <div
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    commitHistorySnapshot();
                    dragStateRef.current = {
                      mode: "resize",
                      id: el.id,
                      startX: e.clientX,
                      startY: e.clientY,
                      origX: el.x,
                      origY: el.y,
                      origW: el.width,
                      origH: el.height,
                    };
                  }}
                  aria-label="Resize element"
                  className="absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 cursor-nwse-resize rounded-full border border-white bg-accent"
                />
              )}
            </div>
          );
        })}

        {/* AI Cursor Floating Popover */}
        {activeTool === "ai_cursor" && selectedElements.length > 0 && (
          <div
            style={{
              left: Math.min(PAGE_WIDTH - 200, Math.max(16, selectedElements[0].x)),
              top: Math.max(12, selectedElements[0].y - 44),
            }}
            className="absolute z-40 flex items-center gap-1.5 rounded-[var(--radius-md)] border border-ai/40 bg-surface p-1 shadow-lift"
          >
            <button
              type="button"
              disabled={explaining}
              onClick={() => void handleAiCursorExplain()}
              className="rounded-[var(--radius-sm)] bg-ai px-2.5 py-1 text-xs font-medium text-white hover:opacity-95 disabled:opacity-60"
            >
              {explaining ? "Explaining..." : "Explain"}
            </button>
            <button
              type="button"
              onClick={() => {
                setAiAttachedContext(buildPageSummary(selectedElements));
                setAiDrawerOpen(true);
              }}
              className="rounded-[var(--radius-sm)] border border-line bg-paper px-2.5 py-1 text-xs font-medium text-ink hover:bg-paper-deep"
            >
              Ask AI
            </button>
          </div>
        )}

        {/* AI Preview Elements (Dashed Outline + Keep/Discard) */}
        {activePreviewForPage.map((el) => (
          <div
            key={el.id}
            style={{
              left: el.x,
              top: el.y,
              width: el.width,
              height: el.height,
              zIndex: 35,
            }}
            className="pointer-events-none absolute rounded-[var(--radius-md)] border-2 border-dashed border-ai bg-ai-tint/30 p-2 text-xs text-ink"
          >
            {el.content.kind === "text" || el.content.kind === "sticky"
              ? el.content.text
              : `[AI Preview: ${el.type}]`}
          </div>
        ))}

        {activePreviewForPage.length > 0 && (
          <div className="sticky top-3 z-50 mx-auto flex w-fit items-center gap-2 rounded-full border border-ai/40 bg-surface px-3.5 py-1.5 shadow-lift">
            <span className="text-xs font-medium text-ai">
              {activePreviewForPage.length} AI preview item(s)
            </span>
            <button
              type="button"
              onClick={commitPreview}
              className="rounded-full bg-ai px-3 py-1 text-xs font-medium text-white hover:opacity-95"
            >
              Keep
            </button>
            <button
              type="button"
              onClick={discardPreview}
              className="rounded-full border border-line px-3 py-1 text-xs font-medium text-ink-soft hover:bg-paper-deep"
            >
              Discard
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

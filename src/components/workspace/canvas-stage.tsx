"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { getStroke } from "perfect-freehand";
import { toast } from "sonner";
import { PAGE_HEIGHT, PAGE_WIDTH, hitTestBox, pointInPolygon, type Point2D } from "@/lib/notebooks/geometry";
import {
  buildConnectorPath,
  computeConnectorEndpoints,
  computeSpawnedBoxPosition,
  connectorBounds,
  getAnchorPoint,
  isBoundConnector,
  isConnectableElement,
  nearestAnchorToPoint,
  oppositeAnchor,
  type ConnectorAnchor,
  type ConnectorCurve,
} from "@/lib/notebooks/connectors";
import {
  buildRoughDiamondPath,
  buildRoughEllipsePath,
  buildRoughRectPath,
} from "@/lib/notebooks/rough-paths";
import {
  recognizeDrawnStroke,
  smoothHandwritingPoints,
} from "@/lib/notebooks/shape-recognizer";
import type { Arrowhead } from "@/lib/notebooks/elements";
import { findStickyPlacementNextTo } from "@/lib/notebooks/placement";
import { applyStyleToTextRange, clearRunStyleKey } from "@/lib/notebooks/text-runs";
import { buildPageSummary } from "@/lib/ai/context";
import { TemplateRenderer } from "@/components/workspace/template-renderer";
import {
  CodeBlock,
  EquationBlock,
  FileBlock,
  ImageBlock,
  LinkBlock,
  ListBlock,
  StickyBlock,
  TableBlock,
  TextBlock,
  type BlockProps,
  type TextSelectionRange,
} from "@/components/workspace/canvas-blocks";
import { DiagramBlock } from "@/components/workspace/diagram-block";
import {
  StaticConnectorsLayer,
  StaticElementBody,
  strokeDashArrayFor,
} from "@/components/workspace/static-page-elements";
import type { StrokeStyle } from "@/lib/notebooks/elements";
import {
  clampZoom,
  computeFitZoom,
  eraseStrokePoints,
  isElementContentEmpty,
  isInteractiveTarget,
  isTypingTarget,
  normalizeDragRect,
  strokeBounds,
  strokeHitByEraser,
  type StrokePoint,
} from "@/components/workspace/canvas-utils";
import {
  useNotebookDoc,
  type CanvasElement,
  type StickyColorName,
} from "@/store/use-notebook-doc";

const STICKY_SWATCHES: { name: StickyColorName; hex: string }[] = [
  { name: "yellow", hex: "#FFE79A" },
  { name: "pink", hex: "#FFD3E0" },
  { name: "blue", hex: "#CFE6FF" },
  { name: "green", hex: "#D6F3D0" },
  { name: "purple", hex: "#E5D8FF" },
  { name: "orange", hex: "#FFDCC2" },
];

const FILL_SWATCHES: { label: string; value: string }[] = [
  { label: "Transparent fill", value: "transparent" },
  { label: "Paper fill", value: "var(--canvas-paper)" },
  { label: "Accent tint fill", value: "var(--accent-tint)" },
  { label: "Teal tint fill", value: "var(--ai-tint)" },
  { label: "Yellow fill", value: "var(--sticky-yellow)" },
  { label: "Blue fill", value: "var(--sticky-blue)" },
  { label: "Green fill", value: "var(--sticky-green)" },
  { label: "Pink fill", value: "var(--sticky-pink)" },
];

const STROKE_STYLES: readonly StrokeStyle[] = ["solid", "dashed", "dotted"];
const OPACITY_STEPS = [1, 0.75, 0.5, 0.25] as const;
const GRID_SIZE = 16;

function snapToGrid(value: number): number {
  return Math.round(value / GRID_SIZE) * GRID_SIZE;
}

function nextOpacityStep(current: number | undefined): number {
  const val = current ?? 1;
  const idx = OPACITY_STEPS.findIndex((step) => Math.abs(step - val) < 0.05);
  return OPACITY_STEPS[(idx + 1) % OPACITY_STEPS.length];
}

function renderArrowheadSvg(kind: Arrowhead, color: string, transform: string) {
  if (kind === "none") return null;
  if (kind === "triangle") {
    return <polygon points="0,0 -11,-5 -11,5" fill={color} transform={transform} />;
  }
  if (kind === "dot") {
    return <circle cx={-4} cy={0} r={4} fill={color} transform={transform} />;
  }
  if (kind === "bar") {
    return (
      <line
        x1={-1}
        y1={-6}
        x2={-1}
        y2={6}
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        transform={transform}
      />
    );
  }
  // Open Excalidraw-style chevron arrow
  return (
    <path
      d="M -11 -5.5 L 0 0 L -11 5.5"
      fill="none"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      transform={transform}
    />
  );
}

const INK_FALLBACK = "#1B1712";

type DragMode =
  | "pan"
  | "move"
  | "resize"
  | "rotate"
  | "draw"
  | "lasso"
  | "marquee"
  | "shape"
  | "erase"
  | "connect";

interface DragState {
  mode: DragMode;
  pointerId: number;
  captureEl: HTMLElement;
  startX: number;
  startY: number;
  origX: number;
  origY: number;
  origW: number;
  origH: number;
  scrollLeft: number;
  scrollTop: number;
  id: string;
  anchor?: ConnectorAnchor;
  groupOrigins?: Array<{ id: string; origX: number; origY: number }>;
  collapseToSingleOnClick?: boolean;
  moved: boolean;
  historyRecorded: boolean;
}

interface ConnectDraft {
  fromId: string;
  fromAnchor: ConnectorAnchor;
  start: Point2D;
  end: Point2D;
  targetId: string | null;
  targetAnchor: ConnectorAnchor | null;
}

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

function readCanvasInk(): string {
  if (typeof window === "undefined") return INK_FALLBACK;
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue("--canvas-ink")
    .trim();
  return value || INK_FALLBACK;
}

export function CanvasStage() {
  const {
    notebookId,
    pages,
    activePageId,
    setActivePage,
    elementsByPage,
    selectedIds,
    setSelectedIds,
    activeTool,
    shapeKind,
    eraserMode,
    stickyColor,
    toolSettings,
    zoom,
    gridSnap,
    zenMode,
    toolLocked,
    autoShape,
    shapeDefaults,
    addElement,
    updateElement,
    updateElementsBatch,
    bringForward,
    sendBackward,
    toggleLock,
    duplicateSelected,
    deleteSelected,
    deleteElementById,
    commitHistorySnapshot,
    setActiveTool,
    setZoom,
    setAutoFitZoom,
    setZoomModeFit,
    syncThemeInk,
    previewElements,
    commitPreview,
    discardPreview,
    setAiDrawerOpen,
    setAiAttachedContext,
  } = useNotebookDoc();

  const [explaining, setExplaining] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [textSelection, setTextSelection] = useState<TextSelectionRange | null>(null);
  const [connectingFromId, setConnectingFromId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [connectDraft, setConnectDraft] = useState<ConnectDraft | null>(null);
  const [editingConnectorLabelId, setEditingConnectorLabelId] = useState<string | null>(null);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [panning, setPanning] = useState(false);
  const [lassoPoints, setLassoPoints] = useState<Point2D[]>([]);
  const [marqueeRect, setMarqueeRect] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);
  const [shapeDraft, setShapeDraft] = useState<{ x: number; y: number; w: number; h: number } | null>(
    null,
  );

  const orderedPages = useMemo(
    () => [...pages].sort((a, b) => a.pageNumber - b.pageNumber),
    [pages],
  );
  const activePage = orderedPages.find((p) => p.id === activePageId) ?? orderedPages[0];
  const elements = useMemo(
    () => (activePage ? elementsByPage[activePage.id] ?? [] : []),
    [activePage, elementsByPage],
  );
  const elementById = useMemo(
    () => new Map(elements.map((item) => [item.id, item])),
    [elements],
  );
  const boundConnectors = useMemo(
    () => elements.filter((item) => isBoundConnector(item)),
    [elements],
  );

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const liveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const liveRafRef = useRef<number | null>(null);

  const dragRef = useRef<DragState | null>(null);
  const connectDraftRef = useRef<ConnectDraft | null>(null);
  const livePointsRef = useRef<StrokePoint[]>([]);
  const lassoRef = useRef<Point2D[]>([]);
  const marqueeRectRef = useRef<{ x: number; y: number; w: number; h: number } | null>(null);
  const shapeDraftRef = useRef<{ x: number; y: number; w: number; h: number } | null>(null);
  const editHistoryRef = useRef<Set<string>>(new Set());
  const eraserHistoryRef = useRef(false);
  const zoomAnchorRef = useRef<{
    clientX: number;
    clientY: number;
    pageX: number;
    pageY: number;
    previousZoom: number;
  } | null>(null);

  const drawTool =
    activeTool === "pen" || activeTool === "pencil" || activeTool === "highlighter"
      ? activeTool
      : null;
  const isDrawTool = drawTool !== null;
  const panMode = activeTool === "hand" || spaceHeld;

  /* ── theme-aware default ink (dark mode visibility) ── */
  useEffect(() => {
    const sync = () => syncThemeInk(readCanvasInk());
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style", "data-theme"],
    });
    return () => observer.disconnect();
  }, [syncThemeInk]);

  /* ── committed strokes on the static backing canvas (never redrawn mid-stroke) ── */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetWidth = Math.round(PAGE_WIDTH * dpr);
    const targetHeight = Math.round(PAGE_HEIGHT * dpr);
    if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
      canvas.width = targetWidth;
      canvas.height = targetHeight;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);

    for (const el of elements) {
      if (el.type !== "stroke" || el.content.kind !== "stroke") continue;
      const pts = el.content.points;
      if (pts.length === 0) continue;
      const tool = el.style.tool ?? "pen";
      const color = el.style.color ?? INK_FALLBACK;
      const size = el.style.strokeWidth ?? 3;
      const opacity = el.style.opacity ?? 1;
      const outline = getStroke(
        pts.map(([x, y, p]) => [x, y, p ?? 0.5]),
        {
          size,
          thinning: tool === "highlighter" ? 0 : 0.45,
          smoothing: 0.5,
          streamline: 0.5,
          simulatePressure: true,
        },
      );
      const path = new Path2D(getSvgPathFromStroke(outline));
      ctx.save();
      ctx.globalAlpha = opacity;
      if (tool === "highlighter") ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = color;
      ctx.fill(path);
      if (tool === "pencil") {
        ctx.globalAlpha = opacity * 0.35;
        ctx.strokeStyle = color;
        ctx.lineWidth = 0.7;
        ctx.stroke(path);
      }
      ctx.restore();
    }
  }, [elements]);

  /* ── cancel pending live-stroke rAF on unmount ── */
  useEffect(
    () => () => {
      if (liveRafRef.current !== null) {
        cancelAnimationFrame(liveRafRef.current);
        liveRafRef.current = null;
      }
    },
    [],
  );

  function clearLiveStrokeCanvas() {
    if (liveRafRef.current !== null) {
      cancelAnimationFrame(liveRafRef.current);
      liveRafRef.current = null;
    }
    const canvas = liveCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  function scheduleLiveStrokeDraw() {
    if (liveRafRef.current !== null) return;
    liveRafRef.current = requestAnimationFrame(() => {
      liveRafRef.current = null;
      const canvas = liveCanvasRef.current;
      if (!canvas || !drawTool) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetWidth = Math.round(PAGE_WIDTH * dpr);
      const targetHeight = Math.round(PAGE_HEIGHT * dpr);
      if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
        canvas.width = targetWidth;
        canvas.height = targetHeight;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);

      const pts = livePointsRef.current;
      if (pts.length === 0) return;
      const cfg = toolSettings[drawTool];
      const outline = getStroke(
        pts.map(([x, y, p]) => [x, y, p ?? 0.5]),
        {
          size: cfg.strokeWidth,
          thinning: drawTool === "highlighter" ? 0 : 0.45,
          smoothing: 0.5,
          streamline: 0.5,
          simulatePressure: true,
        },
      );
      const path = new Path2D(getSvgPathFromStroke(outline));
      ctx.save();
      ctx.globalAlpha = cfg.opacity;
      if (drawTool === "highlighter") ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = cfg.color;
      ctx.fill(path);
      if (drawTool === "pencil") {
        ctx.globalAlpha = cfg.opacity * 0.35;
        ctx.strokeStyle = cfg.color;
        ctx.lineWidth = 0.7;
        ctx.stroke(path);
      }
      ctx.restore();
    });
  }

  /* ── Space-drag temporary pan ── */
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat) return;
      if (isTypingTarget(event.target)) return;
      const target = event.target as HTMLElement | null;
      // Let Space activate focused buttons/menu items instead of panning.
      if (target?.closest?.('button, a, [role="menuitem"], [role="button"]')) return;
      event.preventDefault();
      setSpaceHeld(true);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code !== "Space") return;
      setSpaceHeld(false);
    };
    const onBlur = () => setSpaceHeld(false);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  /* ── Keep the page point under the cursor after a wheel zoom ── */
  useEffect(() => {
    const anchor = zoomAnchorRef.current;
    const scroller = scrollRef.current;
    const stage = stageRef.current;
    if (!anchor || !scroller || !stage) return;
    zoomAnchorRef.current = null;
    const rect = stage.getBoundingClientRect();
    const nextClientX = rect.left + anchor.pageX * zoom;
    const nextClientY = rect.top + anchor.pageY * zoom;
    scroller.scrollLeft += nextClientX - anchor.clientX;
    scroller.scrollTop += nextClientY - anchor.clientY;
  }, [zoom]);

  /* ── Auto-fit page width across mobile, tablet & desktop + two-finger pinch-to-zoom ── */
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;

    const applyAutoFit = () => {
      if (useNotebookDoc.getState().zoomMode !== "fit") return;
      const style = window.getComputedStyle(scroller);
      const padX =
        (Number.parseFloat(style.paddingLeft) || 0) +
        (Number.parseFloat(style.paddingRight) || 0);
      const marginBuffer = scroller.clientWidth < 640 ? 4 : 16;
      const available = scroller.clientWidth - padX - marginBuffer;
      if (available <= 0) return;
      const fitted = computeFitZoom(available, PAGE_WIDTH);
      if (Math.abs(fitted - useNotebookDoc.getState().zoom) >= 0.01) {
        setAutoFitZoom(fitted);
      }
    };

    applyAutoFit();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(applyAutoFit) : null;
    ro?.observe(scroller);

    let pinchStartDist = 0;
    let pinchStartZoom = 1;
    const distance = (t0: Touch, t1: Touch) =>
      Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length === 2) {
        pinchStartDist = distance(event.touches[0], event.touches[1]);
        pinchStartZoom = useNotebookDoc.getState().zoom;
      }
    };
    const onTouchMove = (event: TouchEvent) => {
      if (event.touches.length === 2 && pinchStartDist > 0) {
        event.preventDefault();
        const nextDist = distance(event.touches[0], event.touches[1]);
        setZoom(clampZoom(pinchStartZoom * (nextDist / pinchStartDist)));
      }
    };
    const onTouchEnd = () => {
      pinchStartDist = 0;
    };

    const onFitZoom = () => {
      setZoomModeFit();
      applyAutoFit();
    };

    scroller.addEventListener("touchstart", onTouchStart, { passive: true });
    scroller.addEventListener("touchmove", onTouchMove, { passive: false });
    scroller.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("notebook:fit-zoom", onFitZoom);
    return () => {
      ro?.disconnect();
      scroller.removeEventListener("touchstart", onTouchStart);
      scroller.removeEventListener("touchmove", onTouchMove);
      scroller.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("notebook:fit-zoom", onFitZoom);
    };
  }, [setAutoFitZoom, setZoom, setZoomModeFit, activePage?.id]);

  /* ── Ctrl/⌘ + wheel zoom (native listener for preventDefault) ── */
  useEffect(() => {
    const scroller = scrollRef.current;
    const stage = stageRef.current;
    if (!scroller || !stage) return;

    const onWheel = (event: WheelEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      const currentZoom = useNotebookDoc.getState().zoom;
      const factor = Math.exp(-event.deltaY * 0.0022);
      const nextZoom = clampZoom(currentZoom * factor);
      if (Math.abs(nextZoom - currentZoom) < 0.001) return;

      const rect = stage.getBoundingClientRect();
      zoomAnchorRef.current = {
        clientX: event.clientX,
        clientY: event.clientY,
        pageX: (event.clientX - rect.left) / currentZoom,
        pageY: (event.clientY - rect.top) / currentZoom,
        previousZoom: currentZoom,
      };
      setZoom(nextZoom);
    };

    scroller.addEventListener("wheel", onWheel, { passive: false });
    return () => scroller.removeEventListener("wheel", onWheel);
  }, [setZoom]);

  /* ── Escape & Ctrl+T shortcuts ── */
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "t") {
        if (!activePage) return;
        event.preventDefault();
        const ink = readCanvasInk();
        const id = crypto.randomUUID();
        const nextZ = elements.reduce((m, e) => Math.max(m, e.zIndex), 0) + 1;
        addElement({
          id,
          pageId: activePage.id,
          type: "text",
          x: 72,
          y: 120,
          width: 320,
          height: 96,
          rotation: 0,
          zIndex: nextZ,
          content: { kind: "text", text: "", lang: "bn" },
          style: { fontFamily: "bn", fontSize: toolSettings.text.fontSize, color: ink },
          createdBy: "user",
        });
        setActiveTool("select");
        setSelectedIds([id]);
        setEditingId(id);
        window.requestAnimationFrame(() => {
          document
            .querySelector<HTMLElement>(
              `[data-element-id="${id}"] [data-rich-editable="1"], [data-element-id="${id}"] textarea`,
            )
            ?.focus();
        });
        return;
      }

      if (event.key === "Enter" && !isTypingTarget(event.target) && activePage) {
        const state = useNotebookDoc.getState();
        if (state.selectedIds.length === 1) {
          const target = elements.find((el) => el.id === state.selectedIds[0]);
          if (target && !target.style.locked) {
            if (isBoundConnector(target)) {
              event.preventDefault();
              setEditingConnectorLabelId(target.id);
              return;
            }
            if (
              target.content.kind === "shape" &&
              (target.content.shape === "rectangle" ||
                target.content.shape === "ellipse" ||
                target.content.shape === "diamond")
            ) {
              event.preventDefault();
              event.stopPropagation();
              setEditingId(target.id);
              window.requestAnimationFrame(() => {
                const ta = document.querySelector<HTMLTextAreaElement>(
                  `[data-element-id="${target.id}"] textarea`,
                );
                if (ta) {
                  ta.focus();
                  const len = ta.value.length;
                  ta.setSelectionRange(len, len);
                }
              });
              return;
            }
          }
        }
      }

      if (
        (event.metaKey || event.ctrlKey) &&
        !isTypingTarget(event.target) &&
        activePage &&
        (event.key === "ArrowUp" ||
          event.key === "ArrowDown" ||
          event.key === "ArrowLeft" ||
          event.key === "ArrowRight")
      ) {
        const state = useNotebookDoc.getState();
        if (state.selectedIds.length === 1) {
          const source = elements.find((el) => el.id === state.selectedIds[0]);
          if (source && isConnectableElement(source) && !source.style.locked) {
            event.preventDefault();
            const dir: ConnectorAnchor =
              event.key === "ArrowRight"
                ? "right"
                : event.key === "ArrowLeft"
                  ? "left"
                  : event.key === "ArrowDown"
                    ? "bottom"
                    : "top";
            spawnConnectedElement(source, dir);
            return;
          }
        }
      }

      if (event.key !== "Escape") return;
      if (connectingFromId) {
        setConnectingFromId(null);
        return;
      }
      if (isTypingTarget(event.target)) return;
      if (!activePage) return;
      const state = useNotebookDoc.getState();
      if (state.selectedIds.length !== 1) return;
      const target = elements.find((el) => el.id === state.selectedIds[0]);
      if (!target) return;
      if (isElementContentEmpty(target.content)) {
        deleteElementById(activePage.id, target.id);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activePage,
    elements,
    deleteElementById,
    addElement,
    setActiveTool,
    setSelectedIds,
    toolSettings.text.fontSize,
    connectingFromId,
  ]);

  if (!activePage) return null;

  const selectedElements = elements.filter((el) => selectedIds.includes(el.id));
  const activePreviewForPage = previewElements.filter((el) => el.pageId === activePage.id);
  const maxZIndex = elements.reduce((max, el) => Math.max(max, el.zIndex), 0);

  function toPageCoords(event: React.PointerEvent): StrokePoint {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return [0, 0, 0.5];
    const x = (event.clientX - rect.left) / zoom;
    const y = (event.clientY - rect.top) / zoom;
    const pressure = event.pressure > 0 ? event.pressure : 0.5;
    return [x, y, pressure];
  }

  function capturePointer(event: React.PointerEvent<HTMLElement>): HTMLElement {
    const el = event.currentTarget;
    try {
      el.setPointerCapture(event.pointerId);
    } catch {
      // Safari sometimes rejects capture for synthetic pointers — dragging still works.
    }
    return el;
  }

  function releasePointer(drag: DragState) {
    try {
      if (drag.captureEl.hasPointerCapture?.(drag.pointerId)) {
        drag.captureEl.releasePointerCapture(drag.pointerId);
      }
    } catch {
      // Already released by the browser.
    }
  }

  /* ───────────────────── pointer down routing ───────────────────── */

  function startPan(event: React.PointerEvent<HTMLDivElement>) {
    const scroller = scrollRef.current;
    if (!scroller) return;
    event.preventDefault();
    const captureEl = capturePointer(event);
    dragRef.current = {
      mode: "pan",
      pointerId: event.pointerId,
      captureEl,
      startX: event.clientX,
      startY: event.clientY,
      origX: 0,
      origY: 0,
      origW: 0,
      origH: 0,
      scrollLeft: scroller.scrollLeft,
      scrollTop: scroller.scrollTop,
      id: "",
      moved: false,
      historyRecorded: false,
    };
    setPanning(true);
  }

  function handleStagePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;

    if (panMode) {
      startPan(event);
      return;
    }

    // Element wrappers stop propagation when they own the gesture (select,
    // text, sticky, AI cursor). Drawing/eraser/lasso/shape tools let the event
    // bubble so the stage can work on top of existing content.
    const target = event.target as HTMLElement;
    const onElement = Boolean(target.closest("[data-element-id]"));
    const elementOwnedTool =
      activeTool === "select" ||
      activeTool === "text" ||
      activeTool === "sticky" ||
      activeTool === "ai_cursor";
    if (onElement && elementOwnedTool) return;

    const [x, y, pressure] = toPageCoords(event);

    if (isDrawTool) {
      const captureEl = capturePointer(event);
      livePointsRef.current = [[x, y, pressure]];
      scheduleLiveStrokeDraw();
      dragRef.current = {
        mode: "draw",
        pointerId: event.pointerId,
        captureEl,
        startX: event.clientX,
        startY: event.clientY,
        origX: x,
        origY: y,
        origW: 0,
        origH: 0,
        scrollLeft: 0,
        scrollTop: 0,
        id: "",
        moved: false,
        historyRecorded: false,
      };
      return;
    }

    if (activeTool === "eraser") {
      const captureEl = capturePointer(event);
      eraserHistoryRef.current = false;
      dragRef.current = {
        mode: "erase",
        pointerId: event.pointerId,
        captureEl,
        startX: event.clientX,
        startY: event.clientY,
        origX: x,
        origY: y,
        origW: 0,
        origH: 0,
        scrollLeft: 0,
        scrollTop: 0,
        id: "",
        moved: false,
        historyRecorded: false,
      };
      eraseAt(x, y);
      return;
    }

    if (activeTool === "lasso") {
      const captureEl = capturePointer(event);
      lassoRef.current = [{ x, y }];
      setLassoPoints([{ x, y }]);
      dragRef.current = {
        mode: "lasso",
        pointerId: event.pointerId,
        captureEl,
        startX: event.clientX,
        startY: event.clientY,
        origX: x,
        origY: y,
        origW: 0,
        origH: 0,
        scrollLeft: 0,
        scrollTop: 0,
        id: "",
        moved: false,
        historyRecorded: false,
      };
      return;
    }

    if (activeTool === "shape") {
      const captureEl = capturePointer(event);
      shapeDraftRef.current = { x, y, w: 0, h: 0 };
      setShapeDraft({ x, y, w: 0, h: 0 });
      dragRef.current = {
        mode: "shape",
        pointerId: event.pointerId,
        captureEl,
        startX: event.clientX,
        startY: event.clientY,
        origX: x,
        origY: y,
        origW: 0,
        origH: 0,
        scrollLeft: 0,
        scrollTop: 0,
        id: "",
        moved: false,
        historyRecorded: false,
      };
      return;
    }

    if (activeTool === "text" || activeTool === "sticky") {
      const ink = readCanvasInk();
      const id = crypto.randomUUID();
      const isText = activeTool === "text";
      addElement({
        id,
        pageId: activePage.id,
        type: isText ? "text" : "sticky",
        x,
        y,
        width: isText ? 280 : 200,
        height: isText ? 88 : 68,
        rotation: 0,
        zIndex: maxZIndex + 1,
        content: isText
          ? { kind: "text", text: "", lang: "bn" }
          : { kind: "sticky", text: "", lang: "bn" },
        style: isText
          ? { fontFamily: "bn", fontSize: toolSettings.text.fontSize, color: ink }
          : { stickyColor },
        createdBy: "user",
      });
      setActiveTool("select");
      setSelectedIds([id]);
      setEditingId(id);
      window.requestAnimationFrame(() => {
        const node = document.querySelector<HTMLElement>(
          `[data-element-id="${id}"] [data-rich-editable="1"], [data-element-id="${id}"] textarea`,
        );
        node?.focus();
      });
      return;
    }

    // Select tool drag on empty canvas starts marquee selection; click clears selection.
    setSelectedIds([]);
    setEditingId(null);

    if (activeTool === "select") {
      const captureEl = capturePointer(event);
      marqueeRectRef.current = { x, y, w: 0, h: 0 };
      setMarqueeRect({ x, y, w: 0, h: 0 });
      dragRef.current = {
        mode: "marquee",
        pointerId: event.pointerId,
        captureEl,
        startX: event.clientX,
        startY: event.clientY,
        origX: x,
        origY: y,
        origW: 0,
        origH: 0,
        scrollLeft: 0,
        scrollTop: 0,
        id: "",
        moved: false,
        historyRecorded: false,
      };
    }
  }

  function findConnectTarget(point: Point2D, excludeId: string): {
    el: CanvasElement;
    anchor: ConnectorAnchor;
    anchorPoint: Point2D;
  } | null {
    // Search top-most elements first for predictable snapping.
    const candidates = [...elements]
      .filter((item) => item.id !== excludeId && isConnectableElement(item))
      .sort((a, b) => b.zIndex - a.zIndex);
    for (const candidate of candidates) {
      if (hitTestBox(point.x, point.y, candidate, 18)) {
        const nearest = nearestAnchorToPoint(candidate, point);
        return { el: candidate, anchor: nearest.anchor, anchorPoint: nearest.point };
      }
    }
    return null;
  }

  function createBoundConnector(
    fromEl: CanvasElement,
    toEl: CanvasElement,
    fromAnchor: ConnectorAnchor | "auto" = "auto",
    toAnchor: ConnectorAnchor | "auto" = "auto",
  ): string | null {
    if (!activePage || fromEl.id === toEl.id) return null;
    const duplicate = elements.find(
      (item) =>
        isBoundConnector(item) &&
        item.content.kind === "shape" &&
        item.content.fromId === fromEl.id &&
        item.content.toId === toEl.id,
    );
    if (duplicate) {
      setSelectedIds([duplicate.id]);
      return duplicate.id;
    }

    const curve = shapeDefaults.curve;
    const geometry = computeConnectorEndpoints(fromEl, toEl, {
      fromAnchor,
      toAnchor,
      curve,
    });
    const bounds = connectorBounds(geometry.start, geometry.end);
    const arrowId = crypto.randomUUID();
    addElement({
      id: arrowId,
      pageId: activePage.id,
      type: "shape",
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
      rotation: 0,
      zIndex: maxZIndex + 1,
      content: {
        kind: "shape",
        shape: "arrow",
        fromId: fromEl.id,
        toId: toEl.id,
        fromAnchor,
        toAnchor,
        curve,
        startArrowhead: "none",
        endArrowhead: "arrow",
      },
      style: {
        color: toolSettings.shape.color || readCanvasInk(),
        strokeWidth: toolSettings.shape.strokeWidth ?? 2,
        strokeStyle: shapeDefaults.strokeStyle,
      },
      createdBy: "user",
    });
    if (!toolLocked) setActiveTool("select");
    setSelectedIds([arrowId]);
    return arrowId;
  }

  function spawnConnectedElement(
    source: CanvasElement,
    anchor: ConnectorAnchor,
    overrideCenter?: Point2D,
  ) {
    if (!activePage) return;
    const isShape =
      source.content.kind === "shape" &&
      (source.content.shape === "rectangle" ||
        source.content.shape === "ellipse" ||
        source.content.shape === "diamond");
    const isSticky = source.content.kind === "sticky";

    const newW = isSticky ? 180 : Math.min(220, Math.max(150, Math.round(source.width)));
    const newH = isSticky ? 110 : Math.min(120, Math.max(68, Math.round(source.height)));
    const pos = overrideCenter
      ? {
          x: Math.round(Math.min(Math.max(24, overrideCenter.x - newW / 2), PAGE_WIDTH - newW - 24)),
          y: Math.round(Math.min(Math.max(24, overrideCenter.y - newH / 2), PAGE_HEIGHT - newH - 24)),
        }
      : computeSpawnedBoxPosition(source, anchor, newW, newH, 68);

    const newId = crypto.randomUUID();
    const ink = readCanvasInk();
    const newEl: CanvasElement = isShape
      ? {
          id: newId,
          pageId: activePage.id,
          type: "shape",
          x: pos.x,
          y: pos.y,
          width: newW,
          height: newH,
          rotation: 0,
          zIndex: maxZIndex + 1,
          content: {
            kind: "shape",
            shape: source.content.kind === "shape" ? source.content.shape : "rectangle",
            label: "",
          },
          style: {
            color: source.style.color ?? ink,
            strokeWidth: source.style.strokeWidth ?? 2,
            fontSize: source.style.fontSize ?? 14,
          },
          createdBy: "user",
        }
      : isSticky
        ? {
            id: newId,
            pageId: activePage.id,
            type: "sticky",
            x: pos.x,
            y: pos.y,
            width: newW,
            height: newH,
            rotation: 0,
            zIndex: maxZIndex + 1,
            content: { kind: "sticky", text: "", lang: "bn" },
            style: { stickyColor: source.style.stickyColor ?? stickyColor },
            createdBy: "user",
          }
        : {
            id: newId,
            pageId: activePage.id,
            type: "shape",
            x: pos.x,
            y: pos.y,
            width: newW,
            height: newH,
            rotation: 0,
            zIndex: maxZIndex + 1,
            content: { kind: "shape", shape: "rectangle", label: "" },
            style: { color: toolSettings.shape.color || ink, strokeWidth: 2, fontSize: 14 },
            createdBy: "user",
          };

    const arrowId = crypto.randomUUID();
    const geometry = computeConnectorEndpoints(source, newEl, {
      fromAnchor: anchor,
      toAnchor: oppositeAnchor(anchor),
      curve: "curved",
    });
    const bounds = connectorBounds(geometry.start, geometry.end);
    const arrowEl: CanvasElement = {
      id: arrowId,
      pageId: activePage.id,
      type: "shape",
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
      rotation: 0,
      zIndex: maxZIndex + 2,
      content: {
        kind: "shape",
        shape: "arrow",
        fromId: source.id,
        toId: newId,
        fromAnchor: anchor,
        toAnchor: oppositeAnchor(anchor),
        curve: "curved",
      },
      style: { color: toolSettings.shape.color || ink, strokeWidth: 2 },
      createdBy: "user",
    };

    useNotebookDoc.getState().addElementsBatch([newEl, arrowEl]);
    setActiveTool("select");
    setSelectedIds([newId]);
    setEditingId(newId);
    window.requestAnimationFrame(() => {
      document
        .querySelector<HTMLElement>(
          `[data-element-id="${newId}"] [data-rich-editable="1"], [data-element-id="${newId}"] textarea`,
        )
        ?.focus();
    });
  }

  function beginConnectPort(
    event: React.PointerEvent<HTMLElement>,
    el: CanvasElement,
    anchor: ConnectorAnchor,
  ) {
    event.preventDefault();
    event.stopPropagation();
    const captureEl = capturePointer(event);
    const start = getAnchorPoint(el, anchor);
    const draft: ConnectDraft = {
      fromId: el.id,
      fromAnchor: anchor,
      start,
      end: start,
      targetId: null,
      targetAnchor: null,
    };
    connectDraftRef.current = draft;
    setConnectDraft(draft);
    dragRef.current = {
      mode: "connect",
      pointerId: event.pointerId,
      captureEl,
      startX: event.clientX,
      startY: event.clientY,
      origX: start.x,
      origY: start.y,
      origW: el.width,
      origH: el.height,
      scrollLeft: 0,
      scrollTop: 0,
      id: el.id,
      anchor,
      moved: false,
      historyRecorded: false,
    };
  }

  function selectElement(el: CanvasElement, additive: boolean) {
    if (connectingFromId && activePage) {
      if (connectingFromId !== el.id && isConnectableElement(el)) {
        const from = elements.find((item) => item.id === connectingFromId);
        if (from) {
          createBoundConnector(from, el);
        }
      }
      setConnectingFromId(null);
      return;
    }

    if (additive) {
      setSelectedIds(
        selectedIds.includes(el.id)
          ? selectedIds.filter((id) => id !== el.id)
          : [...selectedIds, el.id],
      );
    } else if (!selectedIds.includes(el.id) || selectedIds.length > 1) {
      setSelectedIds([el.id]);
    }
  }

  function beginMove(
    event: React.PointerEvent<HTMLElement>,
    el: CanvasElement,
    currentSelectedIds: readonly string[] = selectedIds,
    collapseToSingleOnClick = false,
  ) {
    if (el.style.locked) return;
    event.preventDefault();
    event.stopPropagation();
    const captureEl = capturePointer(event);

    const isGroupDrag = currentSelectedIds.includes(el.id) && currentSelectedIds.length > 1;
    const groupOrigins = isGroupDrag
      ? elements
          .filter(
            (item) =>
              currentSelectedIds.includes(item.id) &&
              !item.style.locked &&
              !isBoundConnector(item),
          )
          .map((item) => ({ id: item.id, origX: item.x, origY: item.y }))
      : undefined;

    dragRef.current = {
      mode: "move",
      pointerId: event.pointerId,
      captureEl,
      startX: event.clientX,
      startY: event.clientY,
      origX: el.x,
      origY: el.y,
      origW: el.width,
      origH: el.height,
      scrollLeft: 0,
      scrollTop: 0,
      id: el.id,
      groupOrigins,
      collapseToSingleOnClick,
      moved: false,
      historyRecorded: false,
    };
  }

  function beginResize(event: React.PointerEvent<HTMLElement>, el: CanvasElement) {
    if (el.style.locked) return;
    event.preventDefault();
    event.stopPropagation();
    const captureEl = capturePointer(event);
    dragRef.current = {
      mode: "resize",
      pointerId: event.pointerId,
      captureEl,
      startX: event.clientX,
      startY: event.clientY,
      origX: el.x,
      origY: el.y,
      origW: el.width,
      origH: el.height,
      scrollLeft: 0,
      scrollTop: 0,
      id: el.id,
      moved: false,
      historyRecorded: false,
    };
  }

  function handleElementPointerDown(
    event: React.PointerEvent<HTMLDivElement>,
    el: CanvasElement,
  ) {
    if (event.button !== 0 || panMode || isDrawTool) return;

    // Lasso: dragging inside the selection moves it, elsewhere the stage draws
    // a fresh freeform selection.
    if (activeTool === "lasso") {
      if (!selectedIds.includes(el.id)) return;
      event.stopPropagation();
      if (isInteractiveTarget(event.target)) {
        selectElement(el, event.shiftKey);
        return;
      }
      if (event.shiftKey) {
        selectElement(el, true);
        return;
      }
      beginMove(event, el, selectedIds, false);
      return;
    }

    // Page-level tools (eraser / shapes) keep working on top of content.
    if (activeTool === "eraser" || activeTool === "shape") return;

    event.stopPropagation();

    if (activeTool === "ai_cursor") {
      selectElement(el, event.shiftKey);
      return;
    }

    if (activeTool === "select") {
      const interactive = isInteractiveTarget(event.target);
      if (interactive) {
        selectElement(el, event.shiftKey);
        return;
      }
      if (event.shiftKey) {
        selectElement(el, true);
        return;
      }
      if (selectedIds.includes(el.id) && selectedIds.length > 1) {
        beginMove(event, el, selectedIds, true);
        return;
      }
      selectElement(el, false);
      beginMove(event, el, [el.id], false);
      return;
    }

    selectElement(el, event.shiftKey);
  }

  /* ───────────────────── pointer move / up ───────────────────── */

  function finishDrag() {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    releasePointer(drag);
    if (drag.mode === "pan") setPanning(false);
    if (drag.mode === "draw") finalizeStroke();
    if (drag.mode === "lasso") finalizeLasso();
    if (drag.mode === "marquee") finalizeMarquee();
    if (drag.mode === "shape") finalizeShape();
    if (drag.mode === "erase") eraserHistoryRef.current = false;
    if (drag.mode === "move" && !drag.moved && drag.collapseToSingleOnClick) {
      setSelectedIds([drag.id]);
    }
    if (drag.mode === "connect") {
      const draft = connectDraftRef.current;
      connectDraftRef.current = null;
      setConnectDraft(null);
      if (draft && drag.anchor) {
        const source = elements.find((item) => item.id === draft.fromId);
        if (source) {
          if (!drag.moved) {
            // Single click on port → auto-spawn a connected box in that direction!
            spawnConnectedElement(source, drag.anchor);
          } else if (draft.targetId && draft.targetAnchor) {
            const target = elements.find((item) => item.id === draft.targetId);
            if (target) {
              createBoundConnector(source, target, draft.fromAnchor, draft.targetAnchor);
            }
          } else {
            // Dragged to empty canvas → create connected box where dropped!
            spawnConnectedElement(source, drag.anchor, draft.end);
          }
        }
      }
    }
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag) return;

    // A lost pointerup leaves `buttons === 0`; treat it as a release.
    if (event.buttons === 0) {
      finishDrag();
      return;
    }

    if (drag.mode === "pan") {
      const scroller = scrollRef.current;
      if (!scroller) return;
      scroller.scrollLeft = drag.scrollLeft - (event.clientX - drag.startX);
      scroller.scrollTop = drag.scrollTop - (event.clientY - drag.startY);
      return;
    }

    if (drag.mode === "draw") {
      const [x, y, pressure] = toPageCoords(event);
      livePointsRef.current.push([x, y, pressure]);
      scheduleLiveStrokeDraw();
      return;
    }

    if (drag.mode === "erase") {
      const [x, y] = toPageCoords(event);
      eraseAt(x, y);
      return;
    }

    if (drag.mode === "lasso") {
      const [x, y] = toPageCoords(event);
      lassoRef.current = [...lassoRef.current, { x, y }];
      setLassoPoints(lassoRef.current);
      return;
    }

    if (drag.mode === "marquee") {
      const [x, y] = toPageCoords(event);
      const next = {
        x: drag.origX,
        y: drag.origY,
        w: x - drag.origX,
        h: y - drag.origY,
      };
      marqueeRectRef.current = next;
      setMarqueeRect(next);
      return;
    }

    if (drag.mode === "connect") {
      const [x, y] = toPageCoords(event);
      if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) >= 6) {
        drag.moved = true;
      }
      const prev = connectDraftRef.current;
      if (prev) {
        const hit = findConnectTarget({ x, y }, prev.fromId);
        const next: ConnectDraft = {
          ...prev,
          end: hit ? hit.anchorPoint : { x, y },
          targetId: hit ? hit.el.id : null,
          targetAnchor: hit ? hit.anchor : null,
        };
        connectDraftRef.current = next;
        setConnectDraft(next);
      }
      return;
    }

    if (drag.mode === "shape") {
      const [x, y] = toPageCoords(event);
      const draft = {
        ...(shapeDraftRef.current ?? { x: drag.origX, y: drag.origY, w: 0, h: 0 }),
        w: x - drag.origX,
        h: y - drag.origY,
      };
      shapeDraftRef.current = draft;
      setShapeDraft(draft);
      return;
    }

    if (drag.mode === "move") {
      const dx = (event.clientX - drag.startX) / zoom;
      const dy = (event.clientY - drag.startY) / zoom;
      if (!drag.moved) {
        if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 3) return;
        drag.moved = true;
        commitHistorySnapshot();
        drag.historyRecorded = true;
      }
      const nextX = gridSnap ? snapToGrid(drag.origX + dx) : drag.origX + dx;
      const nextY = gridSnap ? snapToGrid(drag.origY + dy) : drag.origY + dy;
      const effectiveDx = nextX - drag.origX;
      const effectiveDy = nextY - drag.origY;

      if (drag.groupOrigins && drag.groupOrigins.length > 1) {
        updateElementsBatch(
          drag.groupOrigins.map((origin) => ({
            id: origin.id,
            patch: {
              x: origin.origX + effectiveDx,
              y: origin.origY + effectiveDy,
            },
          })),
          false,
        );
      } else {
        updateElement(drag.id, { x: nextX, y: nextY });
      }
      return;
    }

    if (drag.mode === "resize") {
      const dx = (event.clientX - drag.startX) / zoom;
      const dy = (event.clientY - drag.startY) / zoom;
      if (!drag.moved) {
        if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 3) return;
        drag.moved = true;
        commitHistorySnapshot();
        drag.historyRecorded = true;
      }
      const rawW = drag.origW + dx;
      const rawH = drag.origH + dy;
      updateElement(drag.id, {
        width: Math.max(44, gridSnap ? snapToGrid(rawW) : rawW),
        height: Math.max(36, gridSnap ? snapToGrid(rawH) : rawH),
      });
      return;
    }

    if (drag.mode === "rotate") {
      const [px, py] = toPageCoords(event);
      const cx = drag.origX + drag.origW / 2;
      const cy = drag.origY + drag.origH / 2;
      if (!drag.moved) {
        drag.moved = true;
        commitHistorySnapshot();
        drag.historyRecorded = true;
      }
      const rawDeg = (Math.atan2(py - cy, px - cx) * 180) / Math.PI + 90;
      const snapped = event.shiftKey ? Math.round(rawDeg / 15) * 15 : Math.round(rawDeg);
      updateElement(drag.id, { rotation: ((snapped % 360) + 360) % 360 });
    }
  }

  function handlePointerCancel() {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    releasePointer(drag);
    if (drag.mode === "pan") setPanning(false);
    if (drag.mode === "erase") eraserHistoryRef.current = false;
    livePointsRef.current = [];
    clearLiveStrokeCanvas();
    lassoRef.current = [];
    setLassoPoints([]);
    marqueeRectRef.current = null;
    setMarqueeRect(null);
    shapeDraftRef.current = null;
    setShapeDraft(null);
    connectDraftRef.current = null;
    setConnectDraft(null);
  }

  /* ───────────────────── tool finalizers ───────────────────── */

  function finalizeStroke() {
    const points = livePointsRef.current;
    livePointsRef.current = [];
    clearLiveStrokeCanvas();
    if (points.length < 2 || !drawTool) return;
    const cfg = toolSettings[drawTool];

    // Draw-to-Shape (circle/box/diamond/line) + smooth handwriting beautification for Pen.
    if (drawTool === "pen" && autoShape) {
      const recognized = recognizeDrawnStroke(points);
      if (recognized.kind === "shape") {
        // Straight line drawn between two boxes auto-binds a live connector arrow!
        if (recognized.shape === "line") {
          const fromHit = findConnectTarget(recognized.start, "");
          const toHit = fromHit ? findConnectTarget(recognized.end, fromHit.el.id) : null;
          if (fromHit && toHit) {
            createBoundConnector(fromHit.el, toHit.el, fromHit.anchor, toHit.anchor);
            return;
          }
        }
        addElement({
          id: crypto.randomUUID(),
          pageId: activePage.id,
          type: "shape",
          x: recognized.x,
          y: recognized.y,
          width: recognized.width,
          height: recognized.height,
          rotation: 0,
          zIndex: maxZIndex + 1,
          content: { kind: "shape", shape: recognized.shape },
          style: {
            color: cfg.color,
            strokeWidth: Math.max(2, cfg.strokeWidth),
            strokeStyle: shapeDefaults.strokeStyle,
            fillColor: shapeDefaults.fillColor,
            fillStyle: shapeDefaults.fillStyle,
            edgeStyle: shapeDefaults.edgeStyle,
            roughness: shapeDefaults.roughness,
            opacity: cfg.opacity,
          },
          createdBy: "user",
        });
        return;
      }

      const smoothed = recognized.smoothedPoints;
      const bounds = strokeBounds(smoothed);
      addElement({
        id: crypto.randomUUID(),
        pageId: activePage.id,
        type: "stroke",
        x: bounds.x,
        y: bounds.y,
        width: bounds.width,
        height: bounds.height,
        rotation: 0,
        zIndex: maxZIndex + 1,
        content: { kind: "stroke", points: smoothed },
        style: {
          color: cfg.color,
          strokeWidth: cfg.strokeWidth,
          opacity: cfg.opacity,
          tool: drawTool,
        },
        createdBy: "user",
      });
      return;
    }

    const finalPoints = drawTool === "pen" ? smoothHandwritingPoints(points) : points;
    const bounds = strokeBounds(finalPoints);
    addElement({
      id: crypto.randomUUID(),
      pageId: activePage.id,
      type: "stroke",
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
      rotation: 0,
      zIndex: maxZIndex + 1,
      content: { kind: "stroke", points: finalPoints },
      style: {
        color: cfg.color,
        strokeWidth: cfg.strokeWidth,
        opacity: cfg.opacity,
        tool: drawTool,
      },
      createdBy: "user",
    });
  }

  function finalizeLasso() {
    const points = lassoRef.current;
    lassoRef.current = [];
    setLassoPoints([]);
    if (points.length < 4) return;
    const matched = elements
      .filter(
        (el) =>
          !el.style.locked &&
          pointInPolygon({ x: el.x + el.width / 2, y: el.y + el.height / 2 }, points),
      )
      .map((el) => el.id);
    setSelectedIds(matched);
  }

  function finalizeMarquee() {
    const rect = marqueeRectRef.current;
    marqueeRectRef.current = null;
    setMarqueeRect(null);
    if (!rect) return;
    if (Math.abs(rect.w) < 4 && Math.abs(rect.h) < 4) return;
    const rx = Math.min(rect.x, rect.x + rect.w);
    const ry = Math.min(rect.y, rect.y + rect.h);
    const rw = Math.abs(rect.w);
    const rh = Math.abs(rect.h);
    const matched = elements
      .filter((el) => {
        if (el.style.locked || isBoundConnector(el)) return false;
        return !(
          el.x + el.width < rx ||
          el.x > rx + rw ||
          el.y + el.height < ry ||
          el.y > ry + rh
        );
      })
      .map((el) => el.id);
    setSelectedIds(matched);
  }

  function finalizeShape() {
    const draft = shapeDraftRef.current;
    shapeDraftRef.current = null;
    setShapeDraft(null);
    if (!draft) return;
    if (Math.abs(draft.w) < 8 && Math.abs(draft.h) < 8) return;

    // Arrow tool dragged between two connectable elements creates a live bound connector.
    if (shapeKind === "arrow") {
      const startPt = { x: draft.x, y: draft.y };
      const endPt = { x: draft.x + draft.w, y: draft.y + draft.h };
      const fromHit = findConnectTarget(startPt, "");
      const toHit = fromHit ? findConnectTarget(endPt, fromHit.el.id) : null;
      if (fromHit && toHit) {
        createBoundConnector(fromHit.el, toHit.el, fromHit.anchor, toHit.anchor);
        return;
      }
    }

    const rawRect = normalizeDragRect(draft.x, draft.y, draft.x + draft.w, draft.y + draft.h, 8, 8);
    const rect = gridSnap
      ? {
          x: snapToGrid(rawRect.x),
          y: snapToGrid(rawRect.y),
          width: Math.max(GRID_SIZE, snapToGrid(rawRect.width)),
          height: Math.max(GRID_SIZE, snapToGrid(rawRect.height)),
        }
      : rawRect;
    const id = crypto.randomUUID();
    addElement({
      id,
      pageId: activePage.id,
      type: "shape",
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      rotation: 0,
      zIndex: maxZIndex + 1,
      content: { kind: "shape", shape: shapeKind },
      style: {
        color: toolSettings.shape.color,
        strokeWidth: toolSettings.shape.strokeWidth,
        strokeStyle: shapeDefaults.strokeStyle,
        fillColor: shapeDefaults.fillColor,
        fillStyle: shapeDefaults.fillStyle,
        edgeStyle: shapeDefaults.edgeStyle,
        roughness: shapeDefaults.roughness,
        opacity: 1,
      },
      createdBy: "user",
    });
    if (!toolLocked) setActiveTool("select");
    if (shapeKind === "rectangle" || shapeKind === "ellipse" || shapeKind === "diamond") {
      setSelectedIds([id]);
    }
  }

  function eraseAt(px: number, py: number) {
    const radius = toolSettings.eraser.strokeWidth / 2;
    for (const el of elements) {
      if (el.type !== "stroke" || el.content.kind !== "stroke") continue;
      if (!strokeHitByEraser(el.content.points, px, py, radius)) continue;

      if (eraserMode === "stroke") {
        deleteElementById(activePage.id, el.id);
        continue;
      }

      const remaining = eraseStrokePoints(el.content.points, px, py, radius);
      if (remaining.length < 2) {
        deleteElementById(activePage.id, el.id);
        continue;
      }
      // One undo step per eraser stroke, not one per pointermove.
      if (!eraserHistoryRef.current) {
        commitHistorySnapshot();
        eraserHistoryRef.current = true;
      }
      updateElement(el.id, { content: { kind: "stroke", points: remaining } });
    }
  }

  /* ───────────────────── element editing ───────────────────── */

  function patchElementContent(
    el: CanvasElement,
    content: CanvasElement["content"],
    recordHistory = false,
  ) {
    const isTypingChange = !recordHistory;
    if (isTypingChange) {
      if (!editHistoryRef.current.has(el.id)) {
        commitHistorySnapshot();
        editHistoryRef.current.add(el.id);
      }
    } else {
      commitHistorySnapshot();
    }
    updateElement(el.id, { content });
  }

  function handleEndEdit(el: CanvasElement) {
    editHistoryRef.current.delete(el.id);
    setEditingId((current) => (current === el.id ? null : current));
    if (
      (el.type === "text" || el.type === "sticky") &&
      (el.content.kind === "text" || el.content.kind === "sticky") &&
      el.content.text.trim().length === 0
    ) {
      deleteElementById(activePage.id, el.id);
    }
  }

  function blockProps(el: CanvasElement): BlockProps {
    return {
      el,
      selected: selectedIds.includes(el.id),
      onPatchContent: (content, recordHistory = false) =>
        patchElementContent(el, content, recordHistory),
      onBeginEdit: () => setEditingId(el.id),
      onEndEdit: () => handleEndEdit(el),
      activeTextSelection: textSelection?.elementId === el.id ? textSelection : null,
      onTextSelectionChange: (range) => {
        setTextSelection(range);
      },
    };
  }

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
      const targetElement = selectedElements[0];
      const pos = findStickyPlacementNextTo(targetElement, elements);
      addElement({
        id: crypto.randomUUID(),
        pageId: activePage.id,
        type: "sticky",
        x: pos.x,
        y: pos.y,
        width: 240,
        height: 165,
        rotation: 0,
        zIndex: maxZIndex + 1,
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

  function renderElementBody(el: CanvasElement) {
    const props = blockProps(el);
    switch (el.content.kind) {
      case "text":
        return <TextBlock {...props} />;
      case "sticky":
        return (
          <StickyBlock
            {...props}
            onResize={(width, height) => updateElement(el.id, { width, height }, false)}
          />
        );
      case "table":
        return <TableBlock {...props} />;
      case "list":
        return <ListBlock {...props} />;
      case "code":
        return <CodeBlock {...props} />;
      case "equation":
        return <EquationBlock {...props} />;
      case "link":
        return <LinkBlock {...props} />;
      case "image":
        return <ImageBlock {...props} />;
      case "file":
        return <FileBlock {...props} />;
      case "shape": {
        if (isBoundConnector(el)) return null;
        const isClosed =
          el.content.shape === "rectangle" ||
          el.content.shape === "ellipse" ||
          el.content.shape === "diamond";
        const isEditingShape = editingId === el.id;
        const label = el.content.label ?? "";
        const stroke = el.style.color ?? "var(--canvas-ink)";
        const strokeWidth = el.style.strokeWidth ?? 2;
        const dashArray = strokeDashArrayFor(el.style.strokeStyle, strokeWidth);
        const rawFill = el.style.fillColor ?? "transparent";
        const fillStyle = el.style.fillStyle ?? "solid";
        const roughness = el.style.roughness ?? 0;
        const edgeStyle = el.style.edgeStyle ?? "round";
        const patternId = `fill-pat-${el.id}`;
        const usesPattern = rawFill !== "transparent" && fillStyle !== "solid";
        const svgFill =
          rawFill === "transparent"
            ? "transparent"
            : usesPattern
              ? `url(#${patternId})`
              : rawFill;
        const fillOpacity = rawFill === "transparent" ? 0 : usesPattern ? 1 : 0.92;
        const cornerRx = edgeStyle === "sharp" ? 0 : 12;

        return (
          <div
            className="relative h-full w-full"
            onDoubleClick={(event) => {
              if (!isClosed || el.style.locked) return;
              event.stopPropagation();
              setEditingId(el.id);
              window.requestAnimationFrame(() => {
                document
                  .querySelector<HTMLTextAreaElement>(`[data-element-id="${el.id}"] textarea`)
                  ?.focus();
              });
            }}
          >
            <svg className="pointer-events-none h-full w-full overflow-visible" aria-hidden="true">
              {usesPattern && (
                <defs>
                  <pattern
                    id={patternId}
                    width="10"
                    height="10"
                    patternUnits="userSpaceOnUse"
                    patternTransform="rotate(42)"
                  >
                    <line x1="0" y1="0" x2="0" y2="10" stroke={rawFill} strokeWidth="2.4" />
                    {fillStyle === "cross-hatch" && (
                      <line x1="0" y1="0" x2="10" y2="0" stroke={rawFill} strokeWidth="2" />
                    )}
                  </pattern>
                </defs>
              )}
              {el.content.shape === "rectangle" &&
                (roughness > 0 ? (
                  <g>
                    <rect
                      x={2}
                      y={2}
                      width={Math.max(4, el.width - 4)}
                      height={Math.max(4, el.height - 4)}
                      rx={cornerRx}
                      fill={svgFill}
                      fillOpacity={fillOpacity}
                      stroke="none"
                    />
                    <path
                      d={buildRoughRectPath(el.id, el.width, el.height, roughness, edgeStyle === "round")}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      strokeDasharray={dashArray}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                ) : (
                  <rect
                    x={1}
                    y={1}
                    width={Math.max(4, el.width - 2)}
                    height={Math.max(4, el.height - 2)}
                    rx={cornerRx}
                    fill={svgFill}
                    fillOpacity={fillOpacity}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                    strokeDasharray={dashArray}
                  />
                ))}
              {el.content.shape === "ellipse" &&
                (roughness > 0 ? (
                  <g>
                    <ellipse
                      cx={el.width / 2}
                      cy={el.height / 2}
                      rx={Math.max(4, el.width / 2 - 2)}
                      ry={Math.max(4, el.height / 2 - 2)}
                      fill={svgFill}
                      fillOpacity={fillOpacity}
                      stroke="none"
                    />
                    <path
                      d={buildRoughEllipsePath(el.id, el.width, el.height, roughness)}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      strokeDasharray={dashArray}
                      strokeLinecap="round"
                    />
                  </g>
                ) : (
                  <ellipse
                    cx={el.width / 2}
                    cy={el.height / 2}
                    rx={Math.max(4, el.width / 2 - 1)}
                    ry={Math.max(4, el.height / 2 - 1)}
                    fill={svgFill}
                    fillOpacity={fillOpacity}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                    strokeDasharray={dashArray}
                  />
                ))}
              {el.content.shape === "diamond" &&
                (roughness > 0 ? (
                  <g>
                    <polygon
                      points={`${el.width / 2},2 ${Math.max(4, el.width - 2)},${el.height / 2} ${el.width / 2},${Math.max(4, el.height - 2)} 2,${el.height / 2}`}
                      fill={svgFill}
                      fillOpacity={fillOpacity}
                      stroke="none"
                    />
                    <path
                      d={buildRoughDiamondPath(el.id, el.width, el.height, roughness)}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      strokeDasharray={dashArray}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                ) : (
                  <polygon
                    points={`${el.width / 2},2 ${Math.max(4, el.width - 2)},${el.height / 2} ${el.width / 2},${Math.max(4, el.height - 2)} 2,${el.height / 2}`}
                    fill={svgFill}
                    fillOpacity={fillOpacity}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                    strokeDasharray={dashArray}
                    strokeLinejoin="round"
                  />
                ))}
              {el.content.shape === "line" && (
                <line
                  x1={0}
                  y1={el.height / 2}
                  x2={el.width}
                  y2={el.height / 2}
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                  strokeDasharray={dashArray}
                />
              )}
              {el.content.shape === "arrow" && (
                <g>
                  <line
                    x1={0}
                    y1={el.height / 2}
                    x2={Math.max(8, el.width - 10)}
                    y2={el.height / 2}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                    strokeDasharray={dashArray}
                  />
                  <polygon
                    points={`${el.width},${el.height / 2} ${Math.max(2, el.width - 12)},${el.height / 2 - 6} ${Math.max(2, el.width - 12)},${el.height / 2 + 6}`}
                    fill={stroke}
                  />
                </g>
              )}
            </svg>
            {isClosed && (isEditingShape || label.length > 0) && (
              <div className="pointer-events-none absolute inset-3 flex items-center justify-center">
                <textarea
                  data-no-drag={isEditingShape ? "1" : undefined}
                  rows={Math.max(1, label.split("\n").length)}
                  lang={/[\u0980-\u09FF]/.test(label) ? "bn" : "en"}
                  value={label}
                  readOnly={!isEditingShape}
                  onChange={(event) => {
                    if (el.content.kind !== "shape") return;
                    props.onPatchContent(
                      { kind: "shape", shape: el.content.shape, label: event.target.value },
                      false,
                    );
                  }}
                  onFocus={props.onBeginEdit}
                  onBlur={() => {
                    props.onEndEdit();
                    setEditingId(null);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      event.stopPropagation();
                      event.currentTarget.blur();
                    }
                  }}
                  placeholder="লিখুন…"
                  aria-label="Shape text label"
                  style={{
                    fontFamily: /[\u0980-\u09FF]/.test(label)
                      ? "var(--font-bn)"
                      : "var(--font-sans)",
                    fontSize: el.style.fontSize ?? 14,
                    color: el.style.color ?? "var(--canvas-ink)",
                  }}
                  className={`w-full resize-none overflow-hidden bg-transparent text-center leading-relaxed focus:outline-none ${
                    isEditingShape ? "pointer-events-auto" : "pointer-events-none"
                  }`}
                />
              </div>
            )}
          </div>
        );
      }
      case "diagram":
        return (
          <DiagramBlock
            {...props}
            onResize={(width, height) => updateElement(el.id, { width, height }, true)}
          />
        );
      case "divider":
        return (
          <div className="flex h-full w-full items-center px-1">
            <hr
              className="w-full border-t-2 border-line-strong"
              style={el.style.color ? { borderColor: el.style.color } : undefined}
            />
          </div>
        );
      default:
        return null;
    }
  }

  const singleSelected = selectedElements.length === 1 ? selectedElements[0] : null;
  const activeRangeForSelected =
    singleSelected &&
    textSelection?.elementId === singleSelected.id &&
    textSelection.end > textSelection.start
      ? textSelection
      : null;

  function applySelectedTextStyle(patch: {
    fontSize?: number;
    color?: string;
    fontWeight?: "normal" | "bold";
  }) {
    if (!singleSelected) return;
    if (singleSelected.content.kind !== "text" && singleSelected.content.kind !== "sticky") return;

    if (activeRangeForSelected) {
      const nextRuns = applyStyleToTextRange(
        singleSelected.content.text,
        singleSelected.content.runs,
        activeRangeForSelected.start,
        activeRangeForSelected.end,
        patch,
      );
      updateElement(
        singleSelected.id,
        {
          content: {
            ...singleSelected.content,
            runs: nextRuns,
          },
        },
        true,
      );
      return;
    }

    if (singleSelected.content.kind === "text") {
      let nextRuns = singleSelected.content.runs;
      if (patch.color) nextRuns = clearRunStyleKey(singleSelected.content.text, nextRuns, "color");
      if (typeof patch.fontSize === "number") {
        nextRuns = clearRunStyleKey(singleSelected.content.text, nextRuns, "fontSize");
      }
      if (patch.fontWeight) {
        nextRuns = clearRunStyleKey(singleSelected.content.text, nextRuns, "fontWeight");
      }
      updateElement(
        singleSelected.id,
        {
          style: {
            ...singleSelected.style,
            ...(patch.color ? { color: patch.color } : {}),
            ...(typeof patch.fontSize === "number" ? { fontSize: patch.fontSize } : {}),
          },
          content: {
            ...singleSelected.content,
            runs: nextRuns,
          },
        },
        true,
      );
    }
  }
  const toolbarLeft = singleSelected
    ? Math.min(PAGE_WIDTH - 420, Math.max(8, singleSelected.x))
    : 0;
  const toolbarTop = singleSelected ? Math.max(8, singleSelected.y - 46) : 0;

  const multiSelectionBounds =
    selectedElements.length >= 2
      ? {
          left: Math.min(
            PAGE_WIDTH - 220,
            Math.max(8, Math.min(...selectedElements.map((el) => el.x))),
          ),
          top: Math.max(8, Math.min(...selectedElements.map((el) => el.y)) - 40),
        }
      : null;

  const pageTouchClass =
    drawTool || activeTool === "eraser" || activeTool === "lasso" || activeTool === "shape"
      ? "touch-none"
      : "touch-pan-x touch-pan-y";

  const cursorClass = panning
    ? "cursor-grabbing"
    : panMode
      ? "cursor-grab"
      : activeTool === "text"
        ? "cursor-text"
        : activeTool === "select" || activeTool === "ai_cursor"
          ? "cursor-default"
          : "cursor-crosshair";

  return (
    <div
      ref={scrollRef}
      className={`${zenMode ? "" : "desk-grid"} relative flex-1 overflow-auto bg-paper-deep/40 ${
        zenMode ? "px-2 py-4 sm:p-6" : "px-2 pb-24 pt-2 sm:px-8 sm:pb-16 md:pt-24"
      } ${cursorClass}`}
      data-canvas-scroller="1"
    >
      {connectingFromId && (
        <div className="sticky top-2 z-20 mx-auto mb-2 flex w-fit items-center gap-1.5 rounded-full border border-ai/40 bg-surface/95 px-3 py-1.5 text-xs font-medium text-ink shadow-sm backdrop-blur-sm">
          <span className="h-2 w-2 animate-pulse rounded-full bg-ai" />
          <span>Connect: tap target shape · Esc to cancel</span>
        </div>
      )}
      <div className="mx-auto flex flex-col items-center gap-6" style={{ width: PAGE_WIDTH * zoom }}>
        {orderedPages.map((pageItem) => {
          if (pageItem.id !== activePage.id) {
            const pageStaticEls = [
              ...(elementsByPage[pageItem.id] ?? []),
              ...previewElements.filter((p) => p.pageId === pageItem.id),
            ];
            return (
              <div
                key={pageItem.id}
                role="button"
                tabIndex={0}
                aria-label={`Page ${pageItem.pageNumber} of ${orderedPages.length} — click to edit`}
                onClick={() => setActivePage(pageItem.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setActivePage(pageItem.id);
                  }
                }}
                className="group relative cursor-pointer"
                style={{
                  width: PAGE_WIDTH * zoom,
                  height: PAGE_HEIGHT * zoom,
                  contentVisibility: "auto",
                  containIntrinsicSize: `${Math.round(PAGE_WIDTH * zoom)}px ${Math.round(PAGE_HEIGHT * zoom)}px`,
                }}
              >
                <div
                  style={{
                    width: PAGE_WIDTH,
                    height: PAGE_HEIGHT,
                    transform: `scale(${zoom})`,
                    transformOrigin: "top left",
                  }}
                >
                  <div
                    style={{
                      width: PAGE_WIDTH,
                      height: PAGE_HEIGHT,
                      backgroundColor: "var(--canvas-paper)",
                    }}
                    className="canvas-ink relative shrink-0 overflow-hidden rounded-[var(--radius-sm)] border border-line opacity-95 shadow-paper transition group-hover:border-ai/60 sm:rounded-[var(--radius-md)] sm:shadow-sheet"
                  >
                    <TemplateRenderer templateId={pageItem.template} />
                    <StaticConnectorsLayer elements={pageStaticEls} />
                    {pageStaticEls.map((el) => {
                      if (isBoundConnector(el)) return null;
                      return (
                        <div
                          key={el.id}
                          style={{
                            position: "absolute",
                            left: el.x,
                            top: el.y,
                            width: el.width,
                            height: el.height,
                            transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                            zIndex: el.zIndex,
                          }}
                        >
                          <StaticElementBody content={el.content} style={el.style} />
                        </div>
                      );
                    })}
                  </div>
                </div>
                {!zenMode && (
                  <span
                    data-editor-chrome="1"
                    className="pointer-events-none absolute right-2 top-2 rounded-full border border-line bg-surface/90 px-2.5 py-0.5 text-[11px] font-medium text-ink-soft shadow-xs backdrop-blur-sm"
                  >
                    Page {pageItem.pageNumber} / {orderedPages.length} · Tap to edit
                  </span>
                )}
              </div>
            );
          }

          return (
            <div
              key={pageItem.id}
              className="relative"
              style={{ width: PAGE_WIDTH * zoom, height: PAGE_HEIGHT * zoom }}
            >
              {!zenMode && orderedPages.length > 1 && (
                <span
                  data-editor-chrome="1"
                  className="pointer-events-none absolute right-2 top-2 z-20 rounded-full border border-ai/40 bg-ai-tint/90 px-2.5 py-0.5 text-[11px] font-semibold text-ai shadow-xs backdrop-blur-sm"
                >
                  Page {pageItem.pageNumber} / {orderedPages.length}
                </span>
              )}
              <div
                data-zoom-layer="1"
                style={{
                  width: PAGE_WIDTH,
                  height: PAGE_HEIGHT,
                  transform: `scale(${zoom})`,
                  transformOrigin: "top left",
                }}
              >
                <div
                  id="canvas-page-stage"
                  data-page-surface="1"
                  data-page-id={activePage.id}
                  ref={stageRef}
                  onPointerDown={handleStagePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={finishDrag}
                  onPointerCancel={handlePointerCancel}
                  style={{
                    width: PAGE_WIDTH,
                    height: PAGE_HEIGHT,
                    backgroundColor: "var(--canvas-paper)",
                  }}
                  className={`canvas-ink relative shrink-0 overflow-hidden rounded-[var(--radius-sm)] border border-line shadow-paper sm:rounded-[var(--radius-md)] sm:shadow-sheet ${pageTouchClass} ${cursorClass}`}
                >
            <TemplateRenderer templateId={activePage.template} />

            {/* Subtle 16px snap dot grid overlay (editor-only chrome) */}
            {gridSnap && (
              <div
                data-editor-chrome="1"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  backgroundImage:
                    "radial-gradient(circle, color-mix(in srgb, var(--ink) 22%, transparent) 1px, transparent 1px)",
                  backgroundSize: `${GRID_SIZE}px ${GRID_SIZE}px`,
                  zIndex: 0,
                }}
              />
            )}

            {/* Committed strokes (static backing canvas — never redrawn mid-stroke) */}
            <canvas
              ref={canvasRef}
              className="pointer-events-none absolute inset-0 h-full w-full"
            />
            {/* Active freehand stroke preview (60fps rAF, zero React re-renders) */}
            <canvas
              ref={liveCanvasRef}
              className="pointer-events-none absolute inset-0 h-full w-full"
              style={{ zIndex: 2 }}
            />

            {/* Lasso path — editor-only chrome */}
            {lassoPoints.length > 1 && (
              <svg
                data-editor-chrome="1"
                className="pointer-events-none absolute inset-0 h-full w-full"
                aria-hidden="true"
              >
                <polygon
                  points={lassoPoints.map((p) => `${p.x},${p.y}`).join(" ")}
                  fill="var(--ai-tint)"
                  stroke="var(--ai)"
                  strokeWidth={1.5}
                  strokeDasharray="5 4"
                />
              </svg>
            )}

            {/* Live bound connectors (auto-reroute when any box, text, or sticky moves) */}
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
              style={{ zIndex: 1 }}
              aria-hidden="false"
            >
              {boundConnectors.map((conn) => {
                  if (conn.content.kind !== "shape" || !conn.content.fromId || !conn.content.toId) {
                    return null;
                  }
                  const { fromId, toId } = conn.content;
                  const fromEl = elementById.get(fromId);
                  const toEl = elementById.get(toId);
                  if (!fromEl || !toEl) return null;
                  const curve: ConnectorCurve = conn.content.curve ?? "curved";
                  const geom = computeConnectorEndpoints(fromEl, toEl, {
                    fromAnchor: conn.content.fromAnchor ?? "auto",
                    toAnchor: conn.content.toAnchor ?? "auto",
                    curve,
                  });
                  const color = conn.style.color ?? "var(--canvas-ink)";
                  const isSelected = selectedIds.includes(conn.id);
                  const arrowStroke = isSelected ? "var(--accent)" : color;
                  const connStrokeWidth = isSelected
                    ? (conn.style.strokeWidth ?? 2) + 0.8
                    : (conn.style.strokeWidth ?? 2);
                  const connDashArray = strokeDashArrayFor(
                    conn.style.strokeStyle,
                    conn.style.strokeWidth ?? 2,
                  );
                  const headTransform = `translate(${geom.end.x.toFixed(1)}, ${geom.end.y.toFixed(1)}) rotate(${geom.angleDeg.toFixed(1)})`;

                  return (
                    <g key={conn.id} opacity={conn.style.opacity ?? 1}>
                      {/* Wide transparent hit target for easy click selection */}
                      <path
                        d={geom.path}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={14}
                        className="pointer-events-auto cursor-pointer"
                        onPointerDown={(event) => {
                          if (activeTool !== "select" || panMode) return;
                          event.stopPropagation();
                          selectElement(conn, event.shiftKey);
                        }}
                        onDoubleClick={(event) => {
                          event.stopPropagation();
                          setSelectedIds([conn.id]);
                          setEditingConnectorLabelId(conn.id);
                        }}
                      />
                      <path
                        d={geom.path}
                        fill="none"
                        stroke={arrowStroke}
                        strokeWidth={connStrokeWidth}
                        strokeDasharray={connDashArray}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {renderArrowheadSvg(
                        conn.content.startArrowhead ?? "none",
                        arrowStroke,
                        `translate(${geom.start.x.toFixed(1)}, ${geom.start.y.toFixed(1)}) rotate(${geom.startAngleDeg.toFixed(1)})`,
                      )}
                      {renderArrowheadSvg(
                        conn.content.endArrowhead ?? "arrow",
                        arrowStroke,
                        headTransform,
                      )}
                      {conn.content.label && editingConnectorLabelId !== conn.id && (
                        <g
                          transform={`translate(${geom.mid.x.toFixed(1)}, ${geom.mid.y.toFixed(1)})`}
                          className="pointer-events-auto cursor-pointer"
                          onPointerDown={(event) => {
                            if (activeTool !== "select") return;
                            event.stopPropagation();
                            setSelectedIds([conn.id]);
                          }}
                          onDoubleClick={(event) => {
                            event.stopPropagation();
                            setSelectedIds([conn.id]);
                            setEditingConnectorLabelId(conn.id);
                          }}
                        >
                          <rect
                            x={-Math.max(24, conn.content.label.length * 4.2 + 10)}
                            y={-11}
                            width={Math.max(48, conn.content.label.length * 8.4 + 20)}
                            height={22}
                            rx={11}
                            fill="var(--canvas-paper)"
                            stroke={isSelected ? "var(--accent)" : "var(--line-strong)"}
                            strokeWidth={1}
                          />
                          <text
                            textAnchor="middle"
                            dominantBaseline="central"
                            fontSize="11"
                            fontWeight="500"
                            fill="var(--canvas-ink)"
                          >
                            {conn.content.label}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}

              {/* Live preview arrow while dragging from an anchor port */}
              {connectDraft && (() => {
                const targetAnchor = connectDraft.targetAnchor ?? oppositeAnchor(connectDraft.fromAnchor);
                const preview = buildConnectorPath(
                  connectDraft.start,
                  connectDraft.end,
                  connectDraft.fromAnchor,
                  targetAnchor,
                  "curved",
                );
                return (
                  <g>
                    <path
                      d={preview.path}
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth={2}
                      strokeDasharray="6 4"
                      strokeLinecap="round"
                    />
                    <polygon
                      points="0,0 -11,-5 -11,5"
                      fill="var(--accent)"
                      transform={`translate(${connectDraft.end.x.toFixed(1)}, ${connectDraft.end.y.toFixed(1)}) rotate(${preview.angleDeg.toFixed(1)})`}
                    />
                  </g>
                );
              })()}
            </svg>

            {/* Inline connector label editor */}
            {editingConnectorLabelId && (() => {
              const conn = elements.find((item) => item.id === editingConnectorLabelId);
              if (!conn || conn.content.kind !== "shape" || !conn.content.fromId || !conn.content.toId) {
                return null;
              }
              const { fromId, toId } = conn.content;
              const fromEl = elements.find((item) => item.id === fromId);
              const toEl = elements.find((item) => item.id === toId);
              if (!fromEl || !toEl) return null;
              const geom = computeConnectorEndpoints(fromEl, toEl, {
                fromAnchor: conn.content.fromAnchor ?? "auto",
                toAnchor: conn.content.toAnchor ?? "auto",
                curve: conn.content.curve ?? "curved",
              });
              return (
                <input
                  key={conn.id}
                  data-editor-chrome="1"
                  type="text"
                  autoFocus
                  value={conn.content.label ?? ""}
                  onPointerDown={(event) => event.stopPropagation()}
                  onChange={(event) => {
                    if (conn.content.kind !== "shape") return;
                    updateElement(conn.id, {
                      content: { ...conn.content, label: event.target.value },
                    });
                  }}
                  onBlur={() => setEditingConnectorLabelId(null)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === "Escape") {
                      event.preventDefault();
                      setEditingConnectorLabelId(null);
                    }
                  }}
                  placeholder="Label…"
                  aria-label="Connector label"
                  style={{
                    left: geom.mid.x - 64,
                    top: geom.mid.y - 14,
                    width: 128,
                    zIndex: 70,
                  }}
                  className="absolute h-7 rounded-full border border-accent bg-surface px-2.5 text-center text-xs font-medium text-ink shadow-sm focus:outline-none"
                />
              );
            })()}

            {/* Marquee drag-selection box (editor-only chrome) */}
            {marqueeRect && (Math.abs(marqueeRect.w) >= 3 || Math.abs(marqueeRect.h) >= 3) && (
              <div
                data-editor-chrome="1"
                aria-hidden="true"
                className="pointer-events-none absolute border border-accent bg-accent-tint/25"
                style={{
                  left: marqueeRect.w < 0 ? marqueeRect.x + marqueeRect.w : marqueeRect.x,
                  top: marqueeRect.h < 0 ? marqueeRect.y + marqueeRect.h : marqueeRect.y,
                  width: Math.abs(marqueeRect.w),
                  height: Math.abs(marqueeRect.h),
                  zIndex: 55,
                }}
              />
            )}

            {/* Shape draft preview */}
            {shapeDraft && (
              <div
                data-editor-chrome="1"
                className="pointer-events-none absolute border-2 border-dashed border-accent bg-accent-tint/20"
                style={{
                  left: shapeDraft.w < 0 ? shapeDraft.x + shapeDraft.w : shapeDraft.x,
                  top: shapeDraft.h < 0 ? shapeDraft.y + shapeDraft.h : shapeDraft.y,
                  width: Math.abs(shapeDraft.w),
                  height: Math.abs(shapeDraft.h),
                  borderRadius: shapeKind === "ellipse" ? "9999px" : "6px",
                  transform: shapeKind === "diamond" ? "rotate(45deg) scale(0.72)" : undefined,
                }}
              />
            )}

            {/* DOM elements */}
            {elements.map((el) => {
              if (el.type === "stroke" || isBoundConnector(el)) return null;
              const isConnectTarget = connectDraft?.targetId === el.id;
              const isLocked = Boolean(el.style.locked);
              const hasFill = Boolean(el.style.fillColor && el.style.fillColor !== "transparent");
              const hasBorder =
                (el.type === "text" || el.type === "sticky") &&
                Boolean(el.style.strokeStyle && el.style.strokeStyle !== "solid");

              const wrapperStyle: React.CSSProperties & Record<string, string | number | undefined> = {
                left: el.x,
                top: el.y,
                width: el.width,
                height: el.height,
                zIndex: el.zIndex,
                opacity: el.style.opacity ?? 1,
                transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
              };

              if (el.type === "text" && hasFill) {
                wrapperStyle.backgroundColor = el.style.fillColor;
                wrapperStyle.borderRadius = "var(--radius-sm)";
              }
              if (el.type === "sticky" && hasFill) {
                const stickyKey = el.style.stickyColor ?? "yellow";
                wrapperStyle[`--sticky-${stickyKey}`] = el.style.fillColor;
              }
              if (hasBorder) {
                wrapperStyle.border = `1.5px ${el.style.strokeStyle} ${el.style.color ?? "var(--line-strong)"}`;
                wrapperStyle.borderRadius =
                  el.type === "sticky" ? "var(--radius-md)" : "var(--radius-sm)";
              }

              return (
                <div
                  key={el.id}
                  data-element-id={el.id}
                  data-locked={isLocked ? "1" : undefined}
                  onPointerEnter={() => setHoveredId(el.id)}
                  onPointerLeave={() =>
                    setHoveredId((current) => (current === el.id ? null : current))
                  }
                  onPointerDown={(event) => handleElementPointerDown(event, el)}
                  onClick={(event) => {
                    // Only the select tool follows links/buttons; drawing tools
                    // must not navigate while the user is inking over a card.
                    if (activeTool !== "select") {
                      event.preventDefault();
                      event.stopPropagation();
                    }
                  }}
                  style={wrapperStyle}
                  className={`absolute ${
                    activeTool === "select" || activeTool === "lasso" ? "cursor-default" : ""
                  } ${isConnectTarget ? "ring-2 ring-accent ring-offset-2 rounded-[var(--radius-sm)]" : ""}`}
                >
                  {renderElementBody(el)}
                </div>
              );
            })}

            {/* Selection outlines (hidden during export) */}
            {selectedElements
              .filter((el) => !isBoundConnector(el))
              .map((el) => (
                <div
                  key={`outline-${el.id}`}
                  data-editor-chrome="1"
                  aria-hidden="true"
                  className={`pointer-events-none absolute rounded-[var(--radius-sm)] ring-2 ring-offset-1 ring-offset-transparent ${
                    el.style.locked ? "ring-line-strong" : "ring-accent"
                  }`}
                  style={{
                    left: el.x - 1,
                    top: el.y - 1,
                    width: el.width + 2,
                    height: el.height + 2,
                    zIndex: el.zIndex + 1,
                    transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                  }}
                >
                  {!el.style.locked && activeTool === "select" && selectedElements.length === 1 && (
                    <button
                      type="button"
                      aria-label="Rotate element"
                      title="Drag to rotate (Shift for 15° steps)"
                      onPointerDown={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        const captureEl = capturePointer(event);
                        dragRef.current = {
                          mode: "rotate",
                          pointerId: event.pointerId,
                          captureEl,
                          startX: event.clientX,
                          startY: event.clientY,
                          origX: el.x,
                          origY: el.y,
                          origW: el.width,
                          origH: el.height,
                          scrollLeft: 0,
                          scrollTop: 0,
                          id: el.id,
                          moved: false,
                          historyRecorded: false,
                        };
                      }}
                      className="pointer-events-auto absolute -top-7 left-1/2 h-3.5 w-3.5 -translate-x-1/2 cursor-grab rounded-full border-2 border-accent bg-surface shadow-xs hover:scale-125 active:cursor-grabbing"
                    />
                  )}
                  {el.style.locked && (
                    <span className="absolute -right-2 -top-2 inline-flex h-5 w-5 items-center justify-center rounded-full border border-line-strong bg-surface text-ink-soft shadow-xs">
                      <svg viewBox="0 0 16 16" className="h-3 w-3" aria-hidden="true">
                        <path
                          d="M5 7V5.5a3 3 0 0 1 6 0V7M4 7h8v6H4V7Z"
                          stroke="currentColor"
                          strokeWidth="1.3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          fill="none"
                        />
                      </svg>
                    </span>
                  )}
                </div>
              ))}

            {/* Excalidraw-style 4 anchor ports: click to auto-spawn connected box, drag to link */}
            {activeTool === "select" &&
              !panMode &&
              elements
                .filter(
                  (el) =>
                    !el.style.locked &&
                    isConnectableElement(el) &&
                    ((!zenMode && hoveredId === el.id) ||
                      selectedIds.includes(el.id) ||
                      connectDraft?.targetId === el.id),
                )
                .map((el) => {
                  const ports: { anchor: ConnectorAnchor; x: number; y: number; title: string }[] = [
                    { anchor: "top", x: el.x + el.width / 2, y: el.y - 14, title: "Click to add or drag to connect (top)" },
                    { anchor: "right", x: el.x + el.width + 14, y: el.y + el.height / 2, title: "Click to add or drag to connect (right)" },
                    { anchor: "bottom", x: el.x + el.width / 2, y: el.y + el.height + 14, title: "Click to add or drag to connect (bottom)" },
                    { anchor: "left", x: el.x - 14, y: el.y + el.height / 2, title: "Click to add or drag to connect (left)" },
                  ];
                  return (
                    <div
                      key={`ports-${el.id}`}
                      data-editor-chrome="1"
                      onPointerEnter={() => setHoveredId(el.id)}
                    >
                      {ports.map((port) => {
                        const isTargetAnchor =
                          connectDraft?.targetId === el.id &&
                          connectDraft?.targetAnchor === port.anchor;
                        return (
                          <button
                            key={port.anchor}
                            type="button"
                            aria-label={port.title}
                            title={port.title}
                            onPointerDown={(event) => beginConnectPort(event, el, port.anchor)}
                            style={{
                              left: port.x - 8,
                              top: port.y - 8,
                              zIndex: el.zIndex + 10,
                            }}
                            className={`absolute flex h-4 w-4 items-center justify-center rounded-full border bg-surface text-[10px] font-bold shadow-sm transition-transform hover:scale-125 hover:border-accent hover:bg-accent hover:text-white ${
                              isTargetAnchor
                                ? "scale-125 border-accent bg-accent text-white"
                                : "border-accent/60 text-accent"
                            }`}
                          >
                            +
                          </button>
                        );
                      })}
                    </div>
                  );
                })}

            {/* Move grip + resize handle for the selection (locked elements ignore move/resize) */}
            {activeTool === "select" &&
              selectedElements
                .filter((el) => !isBoundConnector(el) && !el.style.locked)
                .map((el) => (
                <div key={`handles-${el.id}`} data-editor-chrome="1">
                  <button
                    type="button"
                    aria-label="Move element"
                    title="Drag to move"
                    onPointerDown={(event) => beginMove(event, el, selectedIds, false)}
                    className="absolute inline-flex h-6 w-6 cursor-move items-center justify-center rounded-full border border-line bg-surface text-ink-soft shadow-sm hover:bg-paper-deep"
                    style={{
                      left: el.x + el.width - 30,
                      top: el.y + 4,
                      zIndex: el.zIndex + 2,
                    }}
                  >
                    <svg viewBox="0 0 16 16" className="h-3 w-3" aria-hidden="true">
                      <path
                        d="M8 2v12M2 8h12M8 2 6 4M8 2l2 2M8 14l-2-2M8 14l2-2M2 8l2-2M2 8l2 2M14 8l-2-2M14 8l-2 2"
                        stroke="currentColor"
                        strokeWidth="1.2"
                        strokeLinecap="round"
                        fill="none"
                      />
                    </svg>
                  </button>
                  <button
                    type="button"
                    aria-label="Resize element"
                    title="Drag to resize"
                    onPointerDown={(event) => beginResize(event, el)}
                    className="absolute h-3.5 w-3.5 cursor-nwse-resize rounded-[2px] border border-white bg-accent"
                    style={{
                      left: el.x + el.width - 7,
                      top: el.y + el.height - 7,
                      zIndex: el.zIndex + 2,
                    }}
                  />
                </div>
              ))}

            {/* Multi-selection action bar */}
            {multiSelectionBounds && activeTool === "select" && (
              <div
                data-editor-chrome="1"
                role="toolbar"
                aria-label="Multi-selection actions"
                onPointerDown={(event) => event.stopPropagation()}
                className="absolute z-[60] flex items-center gap-1 rounded-[var(--radius-md)] border border-line bg-surface p-1 shadow-lift"
                style={{ left: multiSelectionBounds.left, top: multiSelectionBounds.top }}
              >
                <span className="px-1.5 text-[11px] font-semibold text-ink-soft">
                  {selectedElements.length} selected
                </span>
                <span className="mx-0.5 h-4 w-px bg-line" />
                <button
                  type="button"
                  onClick={duplicateSelected}
                  aria-label="Duplicate selected elements"
                  title="Duplicate"
                  className="h-6 rounded px-2 text-[11px] font-medium text-ink-soft hover:bg-paper-deep"
                >
                  Duplicate
                </button>
                <button
                  type="button"
                  onClick={deleteSelected}
                  aria-label="Delete selected elements"
                  title="Delete"
                  className="inline-flex h-6 w-6 items-center justify-center rounded text-danger hover:bg-danger/10"
                >
                  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
                    <path
                      d="M3 4h10M6 4V2.5h4V4M4.5 4l.5 9h6l.5-9M6.5 6.5v4M9.5 6.5v4"
                      stroke="currentColor"
                      strokeWidth="1.2"
                      strokeLinecap="round"
                      fill="none"
                    />
                  </svg>
                </button>
              </div>
            )}

            {/* Context toolbar for the selected element */}
            {singleSelected && activeTool === "select" && (
              <div
                data-editor-chrome="1"
                role="toolbar"
                aria-label="Selected element settings"
                onPointerDown={(event) => event.stopPropagation()}
                onMouseDown={(event) => {
                  const target = event.target as HTMLElement;
                  if (target.closest("button")) event.preventDefault();
                }}
                className="absolute z-[60] flex max-w-[calc(100%-16px)] flex-wrap items-center gap-1 rounded-[var(--radius-md)] border border-line bg-surface p-1 shadow-lift lg:hidden"
                style={{ left: toolbarLeft, top: toolbarTop }}
              >
                {(singleSelected.content.kind === "text" ||
                  (singleSelected.content.kind === "sticky" && activeRangeForSelected)) && (
                  <>
                    {activeRangeForSelected && (
                      <>
                        <span className="rounded bg-ai-tint px-1.5 py-0.5 text-[10px] font-semibold text-ai">
                          Selection
                        </span>
                        <span className="mx-0.5 h-4 w-px bg-line" />
                      </>
                    )}
                    {singleSelected.content.kind === "text" && !activeRangeForSelected && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            updateElement(singleSelected.id, {
                              style: {
                                ...singleSelected.style,
                                fontFamily: singleSelected.style.fontFamily === "bn" ? "sans" : "bn",
                              },
                            })
                          }
                          aria-label="Toggle Bangla or English font"
                          className="rounded px-1.5 py-1 text-[11px] font-medium text-ink hover:bg-paper-deep"
                        >
                          {singleSelected.style.fontFamily === "bn" ? "বাংলা" : "English"}
                        </button>
                        <span className="mx-0.5 h-4 w-px bg-line" />
                      </>
                    )}
                    {[12, 16, 20, 24].map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => applySelectedTextStyle({ fontSize: size })}
                        aria-label={`Font size ${size}`}
                        aria-pressed={
                          !activeRangeForSelected && (singleSelected.style.fontSize ?? 16) === size
                        }
                        className={`h-6 min-w-6 rounded px-1 text-[11px] font-medium ${
                          !activeRangeForSelected && (singleSelected.style.fontSize ?? 16) === size
                            ? "bg-accent text-white"
                            : "text-ink-soft hover:bg-paper-deep"
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                    {activeRangeForSelected && (
                      <button
                        type="button"
                        onClick={() => applySelectedTextStyle({ fontWeight: "bold" })}
                        aria-label="Bold selected text"
                        className="h-6 min-w-6 rounded px-1.5 text-[11px] font-bold text-ink hover:bg-paper-deep"
                      >
                        B
                      </button>
                    )}
                    <span className="mx-0.5 h-4 w-px bg-line" />
                    {["#1B1712", "#D98324", "#0F766E", "#DC2626", "#2563EB", "#7C3AED"].map(
                      (hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => applySelectedTextStyle({ color: hex })}
                          aria-label={`Text color ${hex}`}
                          className={`h-4 w-4 rounded-full border ${
                            !activeRangeForSelected && (singleSelected.style.color ?? "#1B1712") === hex
                              ? "scale-110 border-ink"
                              : "border-line-strong"
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ),
                    )}
                  </>
                )}

                {singleSelected.content.kind === "sticky" && (
                  <>
                    {activeRangeForSelected && <span className="mx-0.5 h-4 w-px bg-line" />}
                    {STICKY_SWATCHES.map((swatch) => (
                      <button
                        key={swatch.name}
                        type="button"
                        onClick={() =>
                          updateElement(
                            singleSelected.id,
                            { style: { ...singleSelected.style, stickyColor: swatch.name } },
                            true,
                          )
                        }
                        aria-label={`Sticky colour ${swatch.name}`}
                        aria-pressed={(singleSelected.style.stickyColor ?? "yellow") === swatch.name}
                        className={`h-5 w-5 rounded-full border ${
                          (singleSelected.style.stickyColor ?? "yellow") === swatch.name
                            ? "scale-110 border-ink"
                            : "border-line-strong"
                        }`}
                        style={{ backgroundColor: swatch.hex }}
                      />
                    ))}
                  </>
                )}

                {(singleSelected.content.kind === "text" ||
                  singleSelected.content.kind === "sticky") && (
                  <>
                    <span className="mx-0.5 h-4 w-px bg-line" />
                    <button
                      type="button"
                      onClick={() => setConnectingFromId(singleSelected.id)}
                      className="h-6 rounded bg-accent-tint px-2 text-[11px] font-semibold text-accent-ink hover:opacity-90"
                    >
                      Connect →
                    </button>
                  </>
                )}

                {singleSelected.content.kind === "shape" && isBoundConnector(singleSelected) && (
                  <>
                    <span className="px-1 text-[11px] font-medium text-muted">Arrow</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (singleSelected.content.kind !== "shape") return;
                        const nextCurve: ConnectorCurve =
                          (singleSelected.content.curve ?? "curved") === "curved"
                            ? "straight"
                            : "curved";
                        updateElement(
                          singleSelected.id,
                          { content: { ...singleSelected.content, curve: nextCurve } },
                          true,
                        );
                      }}
                      className="h-6 rounded border border-line px-2 text-[11px] font-medium text-ink-soft hover:bg-paper-deep"
                    >
                      {(singleSelected.content.curve ?? "curved") === "curved"
                        ? "Straight"
                        : "Curved"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingConnectorLabelId(singleSelected.id)}
                      className="h-6 rounded border border-line px-2 text-[11px] font-medium text-ink-soft hover:bg-paper-deep"
                    >
                      Label
                    </button>
                    <span className="mx-0.5 h-4 w-px bg-line" />
                    {["#1B1712", "#D98324", "#0F766E", "#DC2626", "#2563EB", "#7C3AED"].map(
                      (hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() =>
                            updateElement(
                              singleSelected.id,
                              { style: { ...singleSelected.style, color: hex } },
                              true,
                            )
                          }
                          aria-label={`Connector color ${hex}`}
                          className={`h-4 w-4 rounded-full border ${
                            (singleSelected.style.color ?? "#1B1712") === hex
                              ? "scale-110 border-ink"
                              : "border-line-strong"
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ),
                    )}
                  </>
                )}

                {singleSelected.content.kind === "shape" && !isBoundConnector(singleSelected) && (
                  <>
                    <span className="text-[11px] font-medium text-muted">Shape</span>
                    {(["rectangle", "diamond", "ellipse", "line", "arrow"] as const).map((kind) => (
                      <button
                        key={kind}
                        type="button"
                        onClick={() =>
                          updateElement(
                            singleSelected.id,
                            {
                              content: {
                                kind: "shape",
                                shape: kind,
                                label:
                                  singleSelected.content.kind === "shape"
                                    ? singleSelected.content.label
                                    : undefined,
                              },
                            },
                            true,
                          )
                        }
                        aria-label={`Change to ${kind}`}
                        className={`h-6 rounded px-1.5 text-[11px] font-medium ${
                          singleSelected.content.kind === "shape" &&
                          singleSelected.content.shape === kind
                            ? "bg-accent text-white"
                            : "text-ink-soft hover:bg-paper-deep"
                        }`}
                      >
                        {kind === "rectangle"
                          ? "▭"
                          : kind === "diamond"
                            ? "◇"
                            : kind === "ellipse"
                              ? "○"
                              : kind === "line"
                                ? "—"
                                : "→"}
                      </button>
                    ))}
                    {singleSelected.content.kind === "shape" &&
                      (singleSelected.content.shape === "rectangle" ||
                        singleSelected.content.shape === "ellipse" ||
                        singleSelected.content.shape === "diamond") && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(singleSelected.id);
                            window.requestAnimationFrame(() => {
                              document
                                .querySelector<HTMLTextAreaElement>(
                                  `[data-element-id="${singleSelected.id}"] textarea`,
                                )
                                ?.focus();
                            });
                          }}
                          className="h-6 rounded px-1.5 text-[11px] font-medium text-ink-soft hover:bg-paper-deep"
                        >
                          Text
                        </button>
                        <button
                          type="button"
                          onClick={() => setConnectingFromId(singleSelected.id)}
                          className="h-6 rounded bg-accent-tint px-2 text-[11px] font-semibold text-accent-ink hover:opacity-90"
                        >
                          Connect →
                        </button>
                      </>
                    )}
                    <span className="mx-0.5 h-4 w-px bg-line" />
                    {["#1B1712", "#D98324", "#0F766E", "#DC2626", "#2563EB", "#7C3AED"].map(
                      (hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() =>
                            updateElement(
                              singleSelected.id,
                              { style: { ...singleSelected.style, color: hex } },
                              true,
                            )
                          }
                          aria-label={`Shape color ${hex}`}
                          className={`h-4 w-4 rounded-full border ${
                            (singleSelected.style.color ?? "#1B1712") === hex
                              ? "scale-110 border-ink"
                              : "border-line-strong"
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ),
                    )}
                  </>
                )}

                {/* Compact style controls: stroke style, fill swatches, opacity, z-order, duplicate, lock */}
                {(singleSelected.content.kind === "shape" ||
                  singleSelected.content.kind === "text" ||
                  singleSelected.content.kind === "sticky") && (
                  <>
                    <span className="mx-0.5 h-4 w-px bg-line" />
                    {STROKE_STYLES.map((st) => {
                      const active = (singleSelected.style.strokeStyle ?? "solid") === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() =>
                            updateElement(
                              singleSelected.id,
                              { style: { ...singleSelected.style, strokeStyle: st } },
                              true,
                            )
                          }
                          aria-label={`${st} stroke`}
                          aria-pressed={active}
                          title={`Stroke: ${st}`}
                          className={`inline-flex h-6 w-6 items-center justify-center rounded ${
                            active ? "bg-accent text-white" : "text-ink-soft hover:bg-paper-deep"
                          }`}
                        >
                          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
                            <line
                              x1="2"
                              y1="8"
                              x2="14"
                              y2="8"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeDasharray={
                                st === "dashed" ? "4 3" : st === "dotted" ? "1.5 3" : undefined
                              }
                            />
                          </svg>
                        </button>
                      );
                    })}
                  </>
                )}

                {((singleSelected.content.kind === "shape" &&
                  !isBoundConnector(singleSelected) &&
                  (singleSelected.content.shape === "rectangle" ||
                    singleSelected.content.shape === "ellipse" ||
                    singleSelected.content.shape === "diamond")) ||
                  singleSelected.content.kind === "text" ||
                  singleSelected.content.kind === "sticky") && (
                  <>
                    <span className="mx-0.5 h-4 w-px bg-line" />
                    {FILL_SWATCHES.map((swatch) => {
                      const active = singleSelected.style.fillColor === swatch.value;
                      return (
                        <button
                          key={swatch.value}
                          type="button"
                          onClick={() =>
                            updateElement(
                              singleSelected.id,
                              { style: { ...singleSelected.style, fillColor: swatch.value } },
                              true,
                            )
                          }
                          aria-label={swatch.label}
                          aria-pressed={active}
                          title={swatch.label}
                          className={`relative h-4 w-4 rounded-sm border ${
                            active ? "scale-110 border-ink ring-1 ring-accent" : "border-line-strong"
                          }`}
                          style={{
                            backgroundColor:
                              swatch.value === "transparent" ? "var(--surface)" : swatch.value,
                          }}
                        >
                          {swatch.value === "transparent" && (
                            <svg
                              viewBox="0 0 12 12"
                              className="h-full w-full text-danger"
                              aria-hidden="true"
                            >
                              <line
                                x1="1"
                                y1="11"
                                x2="11"
                                y2="1"
                                stroke="currentColor"
                                strokeWidth="1.5"
                              />
                            </svg>
                          )}
                        </button>
                      );
                    })}
                  </>
                )}

                <span className="mx-0.5 h-4 w-px bg-line" />
                <button
                  type="button"
                  onClick={() =>
                    updateElement(
                      singleSelected.id,
                      {
                        style: {
                          ...singleSelected.style,
                          opacity: nextOpacityStep(singleSelected.style.opacity),
                        },
                      },
                      true,
                    )
                  }
                  aria-label="Cycle element opacity"
                  title="Cycle opacity (100% / 75% / 50% / 25%)"
                  className="h-6 rounded px-1.5 text-[11px] font-medium tabular-nums text-ink-soft hover:bg-paper-deep"
                >
                  {Math.round((singleSelected.style.opacity ?? 1) * 100)}%
                </button>

                <button
                  type="button"
                  onClick={() => bringForward(singleSelected.id)}
                  aria-label="Bring forward"
                  title="Bring forward"
                  className="inline-flex h-6 w-6 items-center justify-center rounded text-ink-soft hover:bg-paper-deep"
                >
                  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
                    <path
                      d="M8 3v10M4.5 6.5 8 3l3.5 3.5"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      fill="none"
                    />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => sendBackward(singleSelected.id)}
                  aria-label="Send backward"
                  title="Send backward"
                  className="inline-flex h-6 w-6 items-center justify-center rounded text-ink-soft hover:bg-paper-deep"
                >
                  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
                    <path
                      d="M8 3v10M4.5 9.5 8 13l3.5-3.5"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      fill="none"
                    />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={duplicateSelected}
                  aria-label="Duplicate selected element"
                  title="Duplicate"
                  className="inline-flex h-6 w-6 items-center justify-center rounded text-ink-soft hover:bg-paper-deep"
                >
                  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
                    <rect
                      x="5"
                      y="5"
                      width="8"
                      height="8"
                      rx="1.5"
                      stroke="currentColor"
                      strokeWidth="1.3"
                      fill="none"
                    />
                    <path
                      d="M3 10.5V4a1 1 0 0 1 1-1h6.5"
                      stroke="currentColor"
                      strokeWidth="1.3"
                      strokeLinecap="round"
                      fill="none"
                    />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => toggleLock(singleSelected.id)}
                  aria-label={singleSelected.style.locked ? "Unlock element" : "Lock element"}
                  aria-pressed={Boolean(singleSelected.style.locked)}
                  title={singleSelected.style.locked ? "Unlock" : "Lock"}
                  className={`inline-flex h-6 w-6 items-center justify-center rounded ${
                    singleSelected.style.locked
                      ? "bg-accent-tint text-accent-ink"
                      : "text-ink-soft hover:bg-paper-deep"
                  }`}
                >
                  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
                    {singleSelected.style.locked ? (
                      <path
                        d="M5 7V5.5a3 3 0 0 1 6 0V7M4 7h8v6H4V7Z"
                        stroke="currentColor"
                        strokeWidth="1.3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        fill="none"
                      />
                    ) : (
                      <path
                        d="M5 7V5.5a3 3 0 0 1 5.6-1.5M4 7h8v6H4V7Z"
                        stroke="currentColor"
                        strokeWidth="1.3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        fill="none"
                      />
                    )}
                  </svg>
                </button>

                <span className="mx-0.5 h-4 w-px bg-line" />
                <button
                  type="button"
                  onClick={() => deleteElementById(activePage.id, singleSelected.id)}
                  aria-label="Delete selected element"
                  className="inline-flex h-6 w-6 items-center justify-center rounded text-danger hover:bg-danger/10"
                >
                  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
                    <path
                      d="M3 4h10M6 4V2.5h4V4M4.5 4l.5 9h6l.5-9M6.5 6.5v4M9.5 6.5v4"
                      stroke="currentColor"
                      strokeWidth="1.2"
                      strokeLinecap="round"
                      fill="none"
                    />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedIds([]);
                    setEditingId(null);
                  }}
                  aria-label="Close element settings"
                  className="inline-flex h-6 w-6 items-center justify-center rounded text-muted hover:bg-paper-deep"
                >
                  <svg viewBox="0 0 16 16" className="h-3 w-3" aria-hidden="true">
                    <path
                      d="M4 4l8 8M12 4l-8 8"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              </div>
            )}

            {/* AI Cursor popover */}
            {activeTool === "ai_cursor" && selectedElements.length > 0 && (
              <div
                data-editor-chrome="1"
                style={{
                  left: Math.min(PAGE_WIDTH - 210, Math.max(16, selectedElements[0].x)),
                  top: Math.max(12, selectedElements[0].y - 44),
                }}
                onPointerDown={(event) => event.stopPropagation()}
                className="absolute z-40 flex items-center gap-1.5 rounded-[var(--radius-md)] border border-ai/40 bg-surface p-1 shadow-lift"
              >
                <button
                  type="button"
                  disabled={explaining}
                  onClick={() => void handleAiCursorExplain()}
                  className="rounded-[var(--radius-sm)] bg-ai px-2.5 py-1 text-xs font-medium text-white hover:opacity-95 disabled:opacity-60"
                >
                  {explaining ? "Explaining…" : "Explain"}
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

            {/* AI preview elements */}
            {activePreviewForPage.map((el) => (
              <div
                key={el.id}
                data-editor-chrome="1"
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
                  : `[AI preview: ${el.type}]`}
              </div>
            ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Sticky preview actions + zoom HUD stay outside the captured surface */}
      {activePreviewForPage.length > 0 && (
        <div
          data-editor-chrome="1"
          className="fixed bottom-24 left-1/2 z-50 flex w-fit -translate-x-1/2 items-center gap-2 rounded-full border border-ai/40 bg-surface px-3.5 py-1.5 shadow-lift"
        >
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

      <span className="sr-only" aria-live="polite">
        {editingId ? "Editing element" : ""}
      </span>
    </div>
  );
}

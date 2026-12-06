"use client";

import { useEffect, useRef, useState } from "react";
import { getStroke } from "perfect-freehand";
import { toast } from "sonner";
import { PAGE_HEIGHT, PAGE_WIDTH, pointInPolygon, type Point2D } from "@/lib/notebooks/geometry";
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
import { StaticElementBody } from "@/components/workspace/static-page-elements";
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

const INK_FALLBACK = "#1B1712";

type DragMode = "pan" | "move" | "resize" | "draw" | "lasso" | "shape" | "erase";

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
  moved: boolean;
  historyRecorded: boolean;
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
    addElement,
    updateElement,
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
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [panning, setPanning] = useState(false);
  const [livePoints, setLivePoints] = useState<StrokePoint[]>([]);
  const [lassoPoints, setLassoPoints] = useState<Point2D[]>([]);
  const [shapeDraft, setShapeDraft] = useState<{ x: number; y: number; w: number; h: number } | null>(
    null,
  );

  const orderedPages = [...pages].sort((a, b) => a.pageNumber - b.pageNumber);
  const activePage = orderedPages.find((p) => p.id === activePageId) ?? orderedPages[0];
  const elements = activePage ? elementsByPage[activePage.id] ?? [] : [];

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const dragRef = useRef<DragState | null>(null);
  const livePointsRef = useRef<StrokePoint[]>([]);
  const lassoRef = useRef<Point2D[]>([]);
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

  /* ── committed strokes + live preview on the canvas layer ── */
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

    const drawFreehand = (
      pts: readonly StrokePoint[],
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
    };

    for (const el of elements) {
      if (el.type === "stroke" && el.content.kind === "stroke") {
        drawFreehand(
          el.content.points,
          el.style.color ?? INK_FALLBACK,
          el.style.strokeWidth ?? 3,
          el.style.opacity ?? 1,
          el.style.tool ?? "pen",
        );
      }
    }

    if (livePoints.length > 0 && drawTool) {
      const cfg = toolSettings[drawTool];
      drawFreehand(livePoints, cfg.color, cfg.strokeWidth, cfg.opacity, drawTool);
    }
  }, [elements, livePoints, drawTool, toolSettings]);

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
      setLivePoints([[x, y, pressure]]);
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

    // Select / lasso / AI cursor click on empty page: clear selection.
    setSelectedIds([]);
    setEditingId(null);
  }

  function selectElement(el: CanvasElement, additive: boolean) {
    if (connectingFromId && activePage) {
      if (connectingFromId !== el.id) {
        const from = elements.find((item) => item.id === connectingFromId);
        if (from) {
          const fromRight = from.x + from.width;
          const toLeft = el.x;
          const x1 = fromRight <= toLeft ? fromRight : from.x + from.width / 2;
          const y1 = from.y + from.height / 2;
          const x2 = fromRight <= toLeft ? toLeft : el.x + el.width / 2;
          const y2 = el.y + el.height / 2;
          const left = Math.min(x1, x2);
          const top = Math.min(y1, y2) - 12;
          const width = Math.max(40, Math.abs(x2 - x1));
          const height = Math.max(24, Math.abs(y2 - y1) + 24);
          const arrowId = crypto.randomUUID();
          addElement({
            id: arrowId,
            pageId: activePage.id,
            type: "shape",
            x: left,
            y: top,
            width,
            height,
            rotation: 0,
            zIndex: maxZIndex + 1,
            content: { kind: "shape", shape: "arrow" },
            style: { color: readCanvasInk(), strokeWidth: 2 },
            createdBy: "user",
          });
          setSelectedIds([arrowId]);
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

  function beginMove(event: React.PointerEvent<HTMLElement>, el: CanvasElement) {
    event.preventDefault();
    event.stopPropagation();
    const captureEl = capturePointer(event);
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
      moved: false,
      historyRecorded: false,
    };
  }

  function beginResize(event: React.PointerEvent<HTMLElement>, el: CanvasElement) {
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
      beginMove(event, el);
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
      selectElement(el, false);
      beginMove(event, el);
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
    if (drag.mode === "shape") finalizeShape();
    if (drag.mode === "erase") eraserHistoryRef.current = false;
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
      livePointsRef.current = [...livePointsRef.current, [x, y, pressure]];
      setLivePoints(livePointsRef.current);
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
      updateElement(drag.id, { x: drag.origX + dx, y: drag.origY + dy });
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
      updateElement(drag.id, {
        width: Math.max(44, drag.origW + dx),
        height: Math.max(36, drag.origH + dy),
      });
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
    setLivePoints([]);
    lassoRef.current = [];
    setLassoPoints([]);
    shapeDraftRef.current = null;
    setShapeDraft(null);
  }

  /* ───────────────────── tool finalizers ───────────────────── */

  function finalizeStroke() {
    const points = livePointsRef.current;
    livePointsRef.current = [];
    setLivePoints([]);
    if (points.length < 2 || !drawTool) return;
    const cfg = toolSettings[drawTool];
    const bounds = strokeBounds(points);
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
      content: { kind: "stroke", points },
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
      .filter((el) =>
        pointInPolygon({ x: el.x + el.width / 2, y: el.y + el.height / 2 }, points),
      )
      .map((el) => el.id);
    setSelectedIds(matched);
  }

  function finalizeShape() {
    const draft = shapeDraftRef.current;
    shapeDraftRef.current = null;
    setShapeDraft(null);
    if (!draft) return;
    if (Math.abs(draft.w) < 8 && Math.abs(draft.h) < 8) return;
    const rect = normalizeDragRect(draft.x, draft.y, draft.x + draft.w, draft.y + draft.h, 8, 8);
    addElement({
      id: crypto.randomUUID(),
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
        opacity: 1,
      },
      createdBy: "user",
    });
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
        const isClosed = el.content.shape === "rectangle" || el.content.shape === "ellipse";
        const isEditingShape = editingId === el.id;
        const label = el.content.label ?? "";
        return (
          <div
            className="relative h-full w-full"
            onDoubleClick={(event) => {
              if (!isClosed) return;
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
              {el.content.shape === "rectangle" && (
                <rect
                  x={1}
                  y={1}
                  width={Math.max(4, el.width - 2)}
                  height={Math.max(4, el.height - 2)}
                  rx={6}
                  fill="none"
                  stroke={el.style.color ?? "var(--canvas-ink)"}
                  strokeWidth={el.style.strokeWidth ?? 2}
                />
              )}
              {el.content.shape === "ellipse" && (
                <ellipse
                  cx={el.width / 2}
                  cy={el.height / 2}
                  rx={Math.max(4, el.width / 2 - 1)}
                  ry={Math.max(4, el.height / 2 - 1)}
                  fill="none"
                  stroke={el.style.color ?? "var(--canvas-ink)"}
                  strokeWidth={el.style.strokeWidth ?? 2}
                />
              )}
              {el.content.shape === "line" && (
                <line
                  x1={0}
                  y1={el.height / 2}
                  x2={el.width}
                  y2={el.height / 2}
                  stroke={el.style.color ?? "var(--canvas-ink)"}
                  strokeWidth={el.style.strokeWidth ?? 2}
                />
              )}
              {el.content.shape === "arrow" && (
                <g>
                  <line
                    x1={0}
                    y1={el.height / 2}
                    x2={Math.max(8, el.width - 10)}
                    y2={el.height / 2}
                    stroke={el.style.color ?? "var(--canvas-ink)"}
                    strokeWidth={el.style.strokeWidth ?? 2}
                  />
                  <polygon
                    points={`${el.width},${el.height / 2} ${Math.max(2, el.width - 12)},${el.height / 2 - 6} ${Math.max(2, el.width - 12)},${el.height / 2 + 6}`}
                    fill={el.style.color ?? "var(--canvas-ink)"}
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
    ? Math.min(PAGE_WIDTH - 300, Math.max(8, singleSelected.x))
    : 0;
  const toolbarTop = singleSelected ? Math.max(8, singleSelected.y - 42) : 0;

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
      className={`desk-grid relative flex-1 overflow-auto bg-paper-deep/40 px-2 pb-28 pt-2 sm:p-8 sm:pb-32 ${cursorClass}`}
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
                style={{ width: PAGE_WIDTH * zoom, height: PAGE_HEIGHT * zoom }}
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
                    {pageStaticEls.map((el) => (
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
                    ))}
                  </div>
                </div>
                <span
                  data-editor-chrome="1"
                  className="pointer-events-none absolute right-2 top-2 rounded-full border border-line bg-surface/90 px-2.5 py-0.5 text-[11px] font-medium text-ink-soft shadow-xs backdrop-blur-sm"
                >
                  Page {pageItem.pageNumber} / {orderedPages.length} · Tap to edit
                </span>
              </div>
            );
          }

          return (
            <div
              key={pageItem.id}
              className="relative"
              style={{ width: PAGE_WIDTH * zoom, height: PAGE_HEIGHT * zoom }}
            >
              {orderedPages.length > 1 && (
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

            {/* Committed strokes + live stroke preview (exported, so not chrome) */}
            <canvas
              ref={canvasRef}
              className="pointer-events-none absolute inset-0 h-full w-full"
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
                  borderRadius: shapeKind === "ellipse" ? "9999px" : "4px",
                }}
              />
            )}

            {/* DOM elements */}
            {elements.map((el) => {
              if (el.type === "stroke") return null;
              return (
                <div
                  key={el.id}
                  data-element-id={el.id}
                  onPointerDown={(event) => handleElementPointerDown(event, el)}
                  onClick={(event) => {
                    // Only the select tool follows links/buttons; drawing tools
                    // must not navigate while the user is inking over a card.
                    if (activeTool !== "select") {
                      event.preventDefault();
                      event.stopPropagation();
                    }
                  }}
                  style={{
                    left: el.x,
                    top: el.y,
                    width: el.width,
                    height: el.height,
                    zIndex: el.zIndex,
                  }}
                  className={`absolute ${
                    activeTool === "select" || activeTool === "lasso" ? "cursor-default" : ""
                  }`}
                >
                  {renderElementBody(el)}
                </div>
              );
            })}

            {/* Selection outlines (hidden during export) */}
            {selectedElements.map((el) => (
              <div
                key={`outline-${el.id}`}
                data-editor-chrome="1"
                aria-hidden="true"
                className="pointer-events-none absolute rounded-[var(--radius-sm)] ring-2 ring-accent ring-offset-1 ring-offset-transparent"
                style={{
                  left: el.x - 1,
                  top: el.y - 1,
                  width: el.width + 2,
                  height: el.height + 2,
                  zIndex: el.zIndex + 1,
                }}
              />
            ))}

            {/* Move grip + resize handle for the selection */}
            {activeTool === "select" &&
              selectedElements.map((el) => (
                <div key={`handles-${el.id}`} data-editor-chrome="1">
                  <button
                    type="button"
                    aria-label="Move element"
                    title="Drag to move"
                    onPointerDown={(event) => beginMove(event, el)}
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
                className="absolute z-[60] flex flex-wrap items-center gap-1 rounded-[var(--radius-md)] border border-line bg-surface p-1 shadow-lift"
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

                {singleSelected.content.kind === "shape" && (
                  <>
                    <span className="text-[11px] font-medium text-muted">Shape</span>
                    {["rectangle", "ellipse", "line", "arrow"].map((kind) => (
                      <button
                        key={kind}
                        type="button"
                        onClick={() =>
                          updateElement(
                            singleSelected.id,
                            {
                              content: {
                                kind: "shape",
                                shape: kind as "rectangle" | "ellipse" | "line" | "arrow",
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
                        {kind[0].toUpperCase()}
                      </button>
                    ))}
                    {singleSelected.content.kind === "shape" &&
                      (singleSelected.content.shape === "rectangle" ||
                        singleSelected.content.shape === "ellipse") && (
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
                          className="h-6 rounded bg-ai-tint px-1.5 text-[11px] font-semibold text-ai hover:opacity-90"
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

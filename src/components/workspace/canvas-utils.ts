/**
 * Pure canvas helpers shared by the workspace canvas, dock, sidebar and tests.
 * No DOM access lives here so every function is unit-testable in node.
 */

import type { ElementContent } from "@/lib/notebooks/elements";

export const ZOOM_MIN = 0.25;
export const ZOOM_MAX = 4;
export const ZOOM_STEP = 0.1;
export const FIT_ZOOM_MIN = 0.35;
export const FIT_ZOOM_MAX = 1.9;

export type StrokePoint = [number, number, number?];

export function clampZoom(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, value));
}

/**
 * Computes a responsive full-width zoom factor so the notebook page fills the
 * available canvas container on phones, tablets, and desktop monitors alike.
 */
export function computeFitZoom(availableWidth: number, pageWidth = 794): number {
  if (!Number.isFinite(availableWidth) || availableWidth <= 0 || pageWidth <= 0) return 1;
  const raw = availableWidth / pageWidth;
  return Math.min(FIT_ZOOM_MAX, Math.max(FIT_ZOOM_MIN, Number(raw.toFixed(2))));
}

/** Steps the zoom level with buttons while keeping it inside 25–400%. */
export function stepZoom(current: number, direction: 1 | -1): number {
  const next = direction > 0 ? current + ZOOM_STEP : current - ZOOM_STEP;
  return clampZoom(Number(next.toFixed(2)));
}

export function formatZoom(zoom: number): string {
  return `${Math.round(zoom * 100)}%`;
}

export interface DragRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Normalises a drag from (x0,y0) to (x1,y1) into a positive-size rect. */
export function normalizeDragRect(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  minWidth = 32,
  minHeight = 32,
): DragRect {
  const x = Math.min(x0, x1);
  const y = Math.min(y0, y1);
  return {
    x,
    y,
    width: Math.max(minWidth, Math.abs(x1 - x0)),
    height: Math.max(minHeight, Math.abs(y1 - y0)),
  };
}

/**
 * Pixel-eraser: drops every stroke point inside `radius` of (px,py).
 * Returns a new array (never mutates), matching what the store must receive.
 */
export function eraseStrokePoints(
  points: readonly StrokePoint[],
  px: number,
  py: number,
  radius: number,
): StrokePoint[] {
  const r = Math.max(0, radius);
  return points.filter(([sx, sy]) => Math.hypot(sx - px, sy - py) > r);
}

/** Returns true when the eraser touched at least one point of the stroke. */
export function strokeHitByEraser(
  points: readonly StrokePoint[],
  px: number,
  py: number,
  radius: number,
): boolean {
  const r = Math.max(0, radius) + 4;
  return points.some(([sx, sy]) => Math.hypot(sx - px, sy - py) <= r);
}

export interface ListItem {
  text: string;
  checked?: boolean;
}

/**
 * Checklist toggle — always returns brand-new item objects so Immer/Zustand
 * never receives a draft reference (`structuredClone` on a draft throws).
 */
export function toggleListItem(
  items: readonly ListItem[],
  index: number,
  checked: boolean,
): ListItem[] {
  if (index < 0 || index >= items.length) return items.map((it) => ({ ...it }));
  return items.map((item, i) => (i === index ? { ...item, checked } : { ...item }));
}

/** Bounding box of freehand points; used for the committed element frame. */
export function strokeBounds(points: readonly StrokePoint[]): DragRect {
  if (points.length === 0) return { x: 0, y: 0, width: 8, height: 8 };
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const [x, y] of points) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return {
    x: minX,
    y: minY,
    width: Math.max(8, maxX - minX),
    height: Math.max(8, maxY - minY),
  };
}

/** Whether a pointer event target is a real editor control that must keep focus. */
export function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as HTMLElement).closest !== "function") return false;
  const el = target as HTMLElement;
  if (el.isContentEditable) return true;
  return Boolean(
    el.closest(
      "input, textarea, select, button, a, [contenteditable='true'], [data-no-drag]",
    ),
  );
}

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as HTMLElement).tagName !== "string") return false;
  const el = target as HTMLElement;
  return (
    el.tagName === "INPUT" ||
    el.tagName === "TEXTAREA" ||
    el.tagName === "SELECT" ||
    el.isContentEditable
  );
}

export type VideoProvider = "youtube" | "vimeo";

/** Detects a video provider from any YouTube/Vimeo URL shape. */
export function detectVideoProvider(url: string): VideoProvider | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be" || host.endsWith("youtube.com") || host === "youtube-nocookie.com") {
      return "youtube";
    }
    if (host === "vimeo.com" || host.endsWith(".vimeo.com")) return "vimeo";
  } catch {
    return null;
  }
  return null;
}

function extractYouTubeId(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be") return parsed.pathname.slice(1).split("/")[0] || null;
    if (host.endsWith("youtube.com")) {
      if (parsed.pathname.startsWith("/embed/")) {
        return parsed.pathname.split("/")[2] ?? null;
      }
      if (parsed.pathname.startsWith("/shorts/")) {
        return parsed.pathname.split("/")[2] ?? null;
      }
      return parsed.searchParams.get("v");
    }
  } catch {
    return null;
  }
  return null;
}

/** Privacy-friendly (youtube-nocookie) click-to-play embed URL. */
export function youtubeEmbedUrl(url: string): string | null {
  const id = extractYouTubeId(url);
  if (!id || !/^[A-Za-z0-9_-]{6,20}$/.test(id)) return null;
  return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
}

export function vimeoEmbedUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    const match = parsed.pathname.match(/\/(\d{5,})/);
    if (!match) return null;
    return `https://player.vimeo.com/video/${match[1]}?autoplay=1`;
  } catch {
    return null;
  }
}

/** True when a URL points at an image file (used for inline image link cards). */
export function isDirectImageUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return /\.(png|jpe?g|webp|gif|avif|svg)$/i.test(parsed.pathname);
  } catch {
    return false;
  }
}

export function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Copy shortcut only fires when something is selected on the current page. */
export function canCopySelection(selectedIds: readonly string[]): boolean {
  return selectedIds.length > 0;
}

/**
 * Keeps the page point under the cursor while zooming.
 * `delta` is the scroll-container adjustment for a wheel zoom.
 */
export function scrollDeltaForZoom(params: {
  pageX: number;
  pageY: number;
  previousZoom: number;
  nextZoom: number;
}): { dx: number; dy: number } {
  const ratio = params.nextZoom / (params.previousZoom || 1);
  return {
    dx: params.pageX * params.previousZoom * (ratio - 1),
    dy: params.pageY * params.previousZoom * (ratio - 1),
  };
}

/** Decides whether a pointer-down should start a pan instead of a draw. */
export function shouldPan(params: { tool: string; spaceHeld: boolean; button: number }): boolean {
  return params.button === 0 && (params.spaceHeld || params.tool === "hand");
}

/** True when an inserted block has no user content (Escape removes it). */
export function isElementContentEmpty(content: ElementContent): boolean {
  switch (content.kind) {
    case "text":
    case "sticky":
      return content.text.trim().length === 0;
    case "code":
      return content.code.trim().length === 0;
    case "equation":
      return content.latex.trim().length === 0;
    case "table":
      return content.rows.every((row) => row.every((cell) => cell.trim().length === 0));
    case "list":
      return content.items.every((item) => item.text.trim().length === 0);
    default:
      return false;
  }
}

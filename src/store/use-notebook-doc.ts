"use client";

import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { current, isDraft, type Draft } from "immer";
import type { ElementContent, ElementStyle, ElementType } from "@/lib/notebooks/elements";

function clonePlain<T>(val: T): T {
  const raw = isDraft(val) ? current(val as Draft<T>) : val;
  return JSON.parse(JSON.stringify(raw)) as T;
}

export interface CanvasElement {
  id: string;
  pageId: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
  content: ElementContent;
  style: ElementStyle;
  createdBy: "user" | "agent" | "voice" | "import";
}

export interface NotebookPageModel {
  id: string;
  notebookId: string;
  pageNumber: number;
  template: string;
  version: number;
}

export type ActiveTool =
  | "select"
  | "hand"
  | "lasso"
  | "ai_cursor"
  | "pen"
  | "pencil"
  | "highlighter"
  | "eraser"
  | "text"
  | "sticky"
  | "shape";

export type ShapeKind = "rectangle" | "ellipse" | "diamond" | "line" | "arrow";
export type EraserMode = "stroke" | "pixel";
export type DockPosition = "bottom" | "left" | "right";
export type StickyColorName = "yellow" | "pink" | "blue" | "green" | "purple" | "orange";

export interface DrawingToolConfig {
  color: string;
  strokeWidth: number;
  opacity: number;
}

export interface TextToolConfig {
  color: string;
  fontSize: number;
  fontFamily: "bn" | "sans";
}

/** Tools whose colour/thickness can be tuned from the dock. */
export type DrawingToolKey = "pen" | "pencil" | "highlighter" | "shape";

/**
 * Shape stored in `users.settings.toolSettings` (JSONB) and in localStorage.
 * Every field is optional so a partial payload always merges over defaults.
 */
export type PersistedToolSettings = Record<
  string,
  { color?: string; strokeWidth?: number; opacity?: number; fontSize?: number }
>;

export interface NotebookToolSettings {
  pen: DrawingToolConfig;
  pencil: DrawingToolConfig;
  highlighter: DrawingToolConfig;
  eraser: { strokeWidth: number };
  shape: DrawingToolConfig;
  text: TextToolConfig;
}

const ZOOM_MIN = 0.25;
const ZOOM_MAX = 4;

const STICKY_COLOR_NAMES: StickyColorName[] = [
  "yellow",
  "pink",
  "blue",
  "green",
  "purple",
  "orange",
];

function finiteNumber(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function colorString(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : fallback;
}

/** Validates + merges a persisted/local toolSettings blob over the defaults. */
export function mergePersistedToolSettings(
  defaults: NotebookToolSettings,
  persisted: PersistedToolSettings | null | undefined,
): NotebookToolSettings {
  if (!persisted || typeof persisted !== "object") return defaults;
  const next: NotebookToolSettings = {
    pen: { ...defaults.pen },
    pencil: { ...defaults.pencil },
    highlighter: { ...defaults.highlighter },
    eraser: { ...defaults.eraser },
    shape: { ...defaults.shape },
    text: { ...defaults.text },
  };

  for (const key of ["pen", "pencil", "highlighter", "shape"] as const) {
    const raw = persisted[key];
    if (!raw || typeof raw !== "object") continue;
    next[key] = {
      color: colorString(raw.color, next[key].color),
      strokeWidth: finiteNumber(raw.strokeWidth, next[key].strokeWidth, 1, 64),
      opacity: finiteNumber(raw.opacity, next[key].opacity, 0, 1),
    };
  }

  const eraser = persisted.eraser;
  if (eraser && typeof eraser === "object") {
    next.eraser.strokeWidth = finiteNumber(eraser.strokeWidth, next.eraser.strokeWidth, 6, 64);
  }

  const text = persisted.text;
  if (text && typeof text === "object") {
    next.text = {
      color: colorString(text.color, next.text.color),
      fontSize: finiteNumber(text.fontSize, next.text.fontSize, 10, 96),
      fontFamily: next.text.fontFamily,
    };
  }

  return next;
}

export function readPersistedStickyColor(
  persisted: PersistedToolSettings | null | undefined,
): StickyColorName | null {
  const raw = persisted?.sticky?.color;
  if (typeof raw !== "string") return null;
  return STICKY_COLOR_NAMES.includes(raw as StickyColorName) ? (raw as StickyColorName) : null;
}

interface HistorySnapshot {
  elementsByPage: Record<string, CanvasElement[]>;
  selectedIds: string[];
}

const MAX_HISTORY = 50;

export type AlignDirection = "left" | "center-h" | "right" | "top" | "center-v" | "bottom";

export interface ShapeDefaultsConfig {
  fillColor: string;
  fillStyle: "solid" | "hachure" | "cross-hatch";
  edgeStyle: "sharp" | "round";
  strokeStyle: "solid" | "dashed" | "dotted";
  roughness: number;
  curve: "straight" | "curved" | "elbow";
}

interface NotebookDocState {
  notebookId: string;
  notebookTitle: string;
  pages: NotebookPageModel[];
  activePageId: string;
  elementsByPage: Record<string, CanvasElement[]>;
  selectedIds: string[];
  clipboard: CanvasElement[];

  activeTool: ActiveTool;
  shapeKind: ShapeKind;
  eraserMode: EraserMode;
  stickyColor: StickyColorName;
  dockPosition: DockPosition;
  zoom: number;
  zoomMode: "fit" | "manual";
  gridSnap: boolean;
  zenMode: boolean;
  toolLocked: boolean;
  autoShape: boolean;
  shapeDefaults: ShapeDefaultsConfig;

  toolSettings: NotebookToolSettings;
  /** Last `--canvas-ink` value applied, so theme switches only re-tint defaults. */
  themeInk: string | null;

  /** Element ids last known to be persisted on the server, per page. */
  knownIds: Record<string, string[]>;
  dirtyUpserts: Record<string, Record<string, CanvasElement>>;
  dirtyDeletes: Record<string, string[]>;
  saveStatus: "idle" | "saving" | "saved" | "error";

  aiDrawerOpen: boolean;
  aiAttachedContext: string | null;
  previewElements: CanvasElement[];

  past: HistorySnapshot[];
  future: HistorySnapshot[];

  hydrate: (data: {
    notebookId: string;
    notebookTitle: string;
    pages: NotebookPageModel[];
    elements: CanvasElement[];
  }) => void;
  setNotebookTitle: (title: string) => void;
  setActivePage: (pageId: string) => void;
  addPageLocal: (page: NotebookPageModel, elements?: CanvasElement[]) => void;
  updatePageTemplateLocal: (pageId: string, template: string) => void;
  removePageLocal: (pageId: string) => void;

  setActiveTool: (tool: ActiveTool) => void;
  setShapeKind: (kind: ShapeKind) => void;
  setEraserMode: (mode: EraserMode) => void;
  setStickyColor: (color: StickyColorName) => void;
  setDockPosition: (pos: DockPosition) => void;
  setZoom: (zoom: number) => void;
  setAutoFitZoom: (zoom: number) => void;
  setZoomModeFit: () => void;
  toggleGridSnap: () => void;
  toggleZenMode: () => void;
  toggleToolLocked: () => void;
  toggleAutoShape: () => void;
  updateShapeDefaults: (patch: Partial<ShapeDefaultsConfig>) => void;
  updateToolSetting: (tool: DrawingToolKey, patch: Partial<DrawingToolConfig>) => void;
  updateTextSetting: (patch: Partial<TextToolConfig>) => void;
  setEraserWidth: (width: number) => void;
  hydrateToolSettings: (persisted: PersistedToolSettings | null | undefined) => void;
  /** Keeps default ink in sync with the active theme (dark mode visibility). */
  syncThemeInk: (ink: string) => void;

  setSelectedIds: (ids: string[]) => void;
  addElement: (el: CanvasElement) => void;
  addElementsBatch: (els: CanvasElement[]) => void;
  updateElement: (id: string, patch: Partial<CanvasElement>, recordHistory?: boolean) => void;
  updateElementsBatch: (
    updates: Array<{ id: string; patch: Partial<CanvasElement> }>,
    recordHistory?: boolean,
  ) => void;
  bringForward: (id: string) => void;
  sendBackward: (id: string) => void;
  bringToFront: (id: string) => void;
  sendToBack: (id: string) => void;
  alignSelected: (direction: AlignDirection) => void;
  toggleLock: (id: string) => void;
  duplicateSelected: () => void;
  commitHistorySnapshot: () => void;
  deleteSelected: () => void;
  deleteElementById: (pageId: string, id: string) => void;

  copySelected: () => void;
  pasteClipboard: () => void;
  undo: () => void;
  redo: () => void;

  setSaveStatus: (status: "idle" | "saving" | "saved" | "error") => void;
  clearDirtyForPage: (
    pageId: string,
    sentElements: CanvasElement[],
    deletedIds: string[],
  ) => void;

  setAiDrawerOpen: (open: boolean) => void;
  setAiAttachedContext: (ctx: string | null) => void;
  setPreviewElements: (els: CanvasElement[]) => void;
  commitPreview: () => void;
  discardPreview: () => void;
}

/**
 * Rewrites the dirty sets from scratch after undo/redo. Without this an undone
 * add would be re-upserted (and an undone delete re-deleted) on the next save.
 */
function resyncDirty(state: {
  elementsByPage: Record<string, CanvasElement[]>;
  knownIds: Record<string, string[]>;
  dirtyUpserts: Record<string, Record<string, CanvasElement>>;
  dirtyDeletes: Record<string, string[]>;
}) {
  const pages = new Set([
    ...Object.keys(state.elementsByPage),
    ...Object.keys(state.knownIds),
  ]);
  for (const pageId of pages) {
    const current = state.elementsByPage[pageId] ?? [];
    const currentIds = new Set(current.map((el) => el.id));
    const known = state.knownIds[pageId] ?? [];
    state.dirtyUpserts[pageId] = {};
    for (const el of current) state.dirtyUpserts[pageId][el.id] = el;
    state.dirtyDeletes[pageId] = known.filter((id) => !currentIds.has(id));
    state.knownIds[pageId] = [...currentIds];
  }
}

export const useNotebookDoc = create<NotebookDocState>()(
  immer((set, get) => ({
    notebookId: "",
    notebookTitle: "",
    pages: [],
    activePageId: "",
    elementsByPage: {},
    selectedIds: [],
    clipboard: [],

    activeTool: "select",
    shapeKind: "rectangle",
    eraserMode: "stroke",
    stickyColor: "yellow",
    dockPosition: "bottom",
    zoom: 1,
    zoomMode: "fit",
    gridSnap: false,
    zenMode: false,
    toolLocked: false,
    autoShape: true,
    shapeDefaults: {
      fillColor: "transparent",
      fillStyle: "hachure",
      edgeStyle: "round",
      strokeStyle: "solid",
      roughness: 1,
      curve: "curved",
    },

    toolSettings: {
      pen: { color: "#1B1712", strokeWidth: 3, opacity: 1 },
      pencil: { color: "#4A4239", strokeWidth: 2.5, opacity: 0.85 },
      highlighter: { color: "#FACC15", strokeWidth: 16, opacity: 0.35 },
      eraser: { strokeWidth: 18 },
      shape: { color: "#1B1712", strokeWidth: 2, opacity: 1 },
      text: { color: "#1B1712", fontSize: 16, fontFamily: "bn" },
    },
    themeInk: null,

    knownIds: {},
    dirtyUpserts: {},
    dirtyDeletes: {},
    saveStatus: "idle",

    aiDrawerOpen: false,
    aiAttachedContext: null,
    previewElements: [],

    past: [],
    future: [],

    hydrate: ({ notebookId, notebookTitle, pages, elements }) =>
      set((state) => {
        state.notebookId = notebookId;
        state.notebookTitle = notebookTitle;
        state.pages = pages;
        state.activePageId = pages[0]?.id ?? "";
        const map: Record<string, CanvasElement[]> = {};
        for (const p of pages) map[p.id] = [];
        for (const el of elements) {
          if (!map[el.pageId]) map[el.pageId] = [];
          map[el.pageId].push(el);
        }
        state.elementsByPage = map;
        state.knownIds = Object.fromEntries(
          Object.entries(map).map(([pageId, list]) => [pageId, list.map((el) => el.id)]),
        );
        state.selectedIds = [];
        state.dirtyUpserts = {};
        state.dirtyDeletes = {};
        state.past = [];
        state.future = [];
        state.saveStatus = "saved";
        state.zoomMode = "fit";
      }),

    setNotebookTitle: (title) =>
      set((state) => {
        state.notebookTitle = title;
      }),

    setActivePage: (pageId) =>
      set((state) => {
        state.activePageId = pageId;
        state.selectedIds = [];
      }),

    addPageLocal: (page, elements = []) =>
      set((state) => {
        if (!state.pages.some((existing) => existing.id === page.id)) {
          state.pages.push(page);
          state.elementsByPage[page.id] = elements;
          state.knownIds[page.id] = elements.map((el) => el.id);
        }
        state.activePageId = page.id;
      }),

    updatePageTemplateLocal: (pageId, template) =>
      set((state) => {
        const p = state.pages.find((x) => x.id === pageId);
        if (p) p.template = template;
      }),

    removePageLocal: (pageId) =>
      set((state) => {
        state.pages = state.pages
          .filter((p) => p.id !== pageId)
          .map((p, idx) => ({ ...p, pageNumber: idx + 1 }));
        delete state.elementsByPage[pageId];
        delete state.knownIds[pageId];
        delete state.dirtyUpserts[pageId];
        delete state.dirtyDeletes[pageId];
        if (state.activePageId === pageId) {
          state.activePageId = state.pages[0]?.id ?? "";
        }
        state.selectedIds = [];
      }),

    setActiveTool: (tool) =>
      set((state) => {
        state.activeTool = tool;
        if (
          tool === "pen" ||
          tool === "pencil" ||
          tool === "highlighter" ||
          tool === "eraser" ||
          tool === "shape" ||
          tool === "text" ||
          tool === "sticky"
        ) {
          state.selectedIds = [];
        }
      }),

    setShapeKind: (kind) =>
      set((state) => {
        state.shapeKind = kind;
      }),

    setEraserMode: (mode) =>
      set((state) => {
        state.eraserMode = mode;
      }),

    setStickyColor: (color) =>
      set((state) => {
        state.stickyColor = color;
      }),

    setDockPosition: (pos) =>
      set((state) => {
        state.dockPosition = pos;
      }),

    setZoom: (zoom) =>
      set((state) => {
        state.zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Number(zoom.toFixed(2))));
        state.zoomMode = "manual";
      }),

    setAutoFitZoom: (zoom) =>
      set((state) => {
        if (state.zoomMode !== "fit") return;
        state.zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Number(zoom.toFixed(2))));
      }),

    setZoomModeFit: () =>
      set((state) => {
        state.zoomMode = "fit";
      }),

    toggleGridSnap: () =>
      set((state) => {
        state.gridSnap = !state.gridSnap;
      }),

    toggleZenMode: () =>
      set((state) => {
        state.zenMode = !state.zenMode;
      }),

    toggleToolLocked: () =>
      set((state) => {
        state.toolLocked = !state.toolLocked;
      }),

    toggleAutoShape: () =>
      set((state) => {
        state.autoShape = !state.autoShape;
      }),

    updateShapeDefaults: (patch) =>
      set((state) => {
        Object.assign(state.shapeDefaults, patch);
      }),

    updateToolSetting: (tool, patch) =>
      set((state) => {
        Object.assign(state.toolSettings[tool], patch);
      }),

    updateTextSetting: (patch) =>
      set((state) => {
        Object.assign(state.toolSettings.text, patch);
      }),

    setEraserWidth: (width) =>
      set((state) => {
        state.toolSettings.eraser.strokeWidth = Math.min(64, Math.max(6, width));
      }),

    hydrateToolSettings: (persisted) =>
      set((state) => {
        if (!persisted || typeof persisted !== "object") return;
        const merged = mergePersistedToolSettings(state.toolSettings, persisted);
        // Saved colours are absolute; if a light-mode ink was persisted and the
        // canvas is now dark, swap the old default ink for the current one.
        const activeInk = state.themeInk;
        if (activeInk) {
          // Both token defaults (light paper ink / dark parchment ink) are
          // swapped for the current theme ink; user-picked colours survive.
          const normalize = (color: string) => {
            const lower = color.toLowerCase();
            return lower === "#1b1712" || lower === "#f4ede1" ? activeInk : color;
          };
          merged.pen.color = normalize(merged.pen.color);
          merged.pencil.color = normalize(merged.pencil.color);
          merged.shape.color = normalize(merged.shape.color);
          merged.text.color = normalize(merged.text.color);
        }
        state.toolSettings = merged;
        const sticky = readPersistedStickyColor(persisted);
        if (sticky) state.stickyColor = sticky;
      }),

    syncThemeInk: (ink) =>
      set((state) => {
        if (!ink) return;
        const previous = state.themeInk;
        if (previous === ink) return;
        const replace = (current: string) =>
          previous === null || current.toLowerCase() === previous.toLowerCase() ? ink : current;
        state.toolSettings.pen.color = replace(state.toolSettings.pen.color);
        state.toolSettings.pencil.color = replace(state.toolSettings.pencil.color);
        state.toolSettings.shape.color = replace(state.toolSettings.shape.color);
        state.toolSettings.text.color = replace(state.toolSettings.text.color);
        state.themeInk = ink;
      }),

    setSelectedIds: (ids) =>
      set((state) => {
        state.selectedIds = ids;
      }),

    commitHistorySnapshot: () =>
      set((state) => {
        state.past.push({
          elementsByPage: clonePlain(state.elementsByPage),
          selectedIds: [...state.selectedIds],
        });
        if (state.past.length > MAX_HISTORY) state.past.shift();
        state.future = [];
      }),

    addElement: (el) =>
      set((state) => {
        state.past.push({
          elementsByPage: clonePlain(state.elementsByPage),
          selectedIds: [...state.selectedIds],
        });
        if (state.past.length > MAX_HISTORY) state.past.shift();
        state.future = [];

        if (!state.elementsByPage[el.pageId]) state.elementsByPage[el.pageId] = [];
        state.elementsByPage[el.pageId].push(el);
        if (!state.knownIds[el.pageId]) state.knownIds[el.pageId] = [];
        if (!state.knownIds[el.pageId].includes(el.id)) state.knownIds[el.pageId].push(el.id);
        if (!state.dirtyUpserts[el.pageId]) state.dirtyUpserts[el.pageId] = {};
        state.dirtyUpserts[el.pageId][el.id] = el;
        state.saveStatus = "idle";
      }),

    addElementsBatch: (els) =>
      set((state) => {
        if (els.length === 0) return;
        state.past.push({
          elementsByPage: clonePlain(state.elementsByPage),
          selectedIds: [...state.selectedIds],
        });
        if (state.past.length > MAX_HISTORY) state.past.shift();
        state.future = [];

        for (const el of els) {
          if (!state.elementsByPage[el.pageId]) state.elementsByPage[el.pageId] = [];
          state.elementsByPage[el.pageId].push(el);
          if (!state.knownIds[el.pageId]) state.knownIds[el.pageId] = [];
          if (!state.knownIds[el.pageId].includes(el.id)) state.knownIds[el.pageId].push(el.id);
          if (!state.dirtyUpserts[el.pageId]) state.dirtyUpserts[el.pageId] = {};
          state.dirtyUpserts[el.pageId][el.id] = el;
        }
        state.saveStatus = "idle";
      }),

    updateElement: (id, patch, recordHistory = false) =>
      set((state) => {
        if (recordHistory) {
          state.past.push({
            elementsByPage: clonePlain(state.elementsByPage),
            selectedIds: [...state.selectedIds],
          });
          if (state.past.length > MAX_HISTORY) state.past.shift();
          state.future = [];
        }

        for (const [pageId, list] of Object.entries(state.elementsByPage)) {
          const idx = list.findIndex((e) => e.id === id);
          if (idx !== -1) {
            const updated = { ...list[idx], ...patch };
            list[idx] = updated;
            if (!state.dirtyUpserts[pageId]) state.dirtyUpserts[pageId] = {};
            state.dirtyUpserts[pageId][id] = updated;
            state.saveStatus = "idle";
            break;
          }
        }
      }),

    updateElementsBatch: (updates, recordHistory = false) =>
      set((state) => {
        if (updates.length === 0) return;
        if (recordHistory) {
          state.past.push({
            elementsByPage: clonePlain(state.elementsByPage),
            selectedIds: [...state.selectedIds],
          });
          if (state.past.length > MAX_HISTORY) state.past.shift();
          state.future = [];
        }

        let changed = false;
        for (const { id, patch } of updates) {
          for (const [pageId, list] of Object.entries(state.elementsByPage)) {
            const idx = list.findIndex((e) => e.id === id);
            if (idx !== -1) {
              const updated = { ...list[idx], ...patch };
              list[idx] = updated;
              if (!state.dirtyUpserts[pageId]) state.dirtyUpserts[pageId] = {};
              state.dirtyUpserts[pageId][id] = updated;
              changed = true;
              break;
            }
          }
        }
        if (changed) state.saveStatus = "idle";
      }),

    bringForward: (id) =>
      set((state) => {
        for (const [pageId, list] of Object.entries(state.elementsByPage)) {
          const exists = list.some((e) => e.id === id);
          if (!exists) continue;
          const ordered = list
            .map((el, idx) => ({ el, idx }))
            .sort((a, b) => a.el.zIndex - b.el.zIndex || a.idx - b.idx);
          const pos = ordered.findIndex((entry) => entry.el.id === id);
          if (pos === -1 || pos === ordered.length - 1) return;

          state.past.push({
            elementsByPage: clonePlain(state.elementsByPage),
            selectedIds: [...state.selectedIds],
          });
          if (state.past.length > MAX_HISTORY) state.past.shift();
          state.future = [];

          if (!state.dirtyUpserts[pageId]) state.dirtyUpserts[pageId] = {};
          const currentEntry = ordered[pos];
          const nextEntry = ordered[pos + 1];

          if (currentEntry.el.zIndex === nextEntry.el.zIndex) {
            const originalZ = new Map(ordered.map((entry) => [entry.el.id, entry.el.zIndex]));
            ordered.forEach((entry, index) => {
              entry.el.zIndex = index + 1;
            });
            const tmp = currentEntry.el.zIndex;
            currentEntry.el.zIndex = nextEntry.el.zIndex;
            nextEntry.el.zIndex = tmp;
            for (const entry of ordered) {
              if (originalZ.get(entry.el.id) !== entry.el.zIndex) {
                state.dirtyUpserts[pageId][entry.el.id] = entry.el;
              }
            }
          } else {
            const tmp = currentEntry.el.zIndex;
            currentEntry.el.zIndex = nextEntry.el.zIndex;
            nextEntry.el.zIndex = tmp;
            state.dirtyUpserts[pageId][currentEntry.el.id] = currentEntry.el;
            state.dirtyUpserts[pageId][nextEntry.el.id] = nextEntry.el;
          }

          state.saveStatus = "idle";
          return;
        }
      }),

    sendBackward: (id) =>
      set((state) => {
        for (const [pageId, list] of Object.entries(state.elementsByPage)) {
          const exists = list.some((e) => e.id === id);
          if (!exists) continue;
          const ordered = list
            .map((el, idx) => ({ el, idx }))
            .sort((a, b) => a.el.zIndex - b.el.zIndex || a.idx - b.idx);
          const pos = ordered.findIndex((entry) => entry.el.id === id);
          if (pos <= 0) return;

          state.past.push({
            elementsByPage: clonePlain(state.elementsByPage),
            selectedIds: [...state.selectedIds],
          });
          if (state.past.length > MAX_HISTORY) state.past.shift();
          state.future = [];

          if (!state.dirtyUpserts[pageId]) state.dirtyUpserts[pageId] = {};
          const currentEntry = ordered[pos];
          const prevEntry = ordered[pos - 1];

          if (currentEntry.el.zIndex === prevEntry.el.zIndex) {
            const originalZ = new Map(ordered.map((entry) => [entry.el.id, entry.el.zIndex]));
            ordered.forEach((entry, index) => {
              entry.el.zIndex = index + 1;
            });
            const tmp = currentEntry.el.zIndex;
            currentEntry.el.zIndex = prevEntry.el.zIndex;
            prevEntry.el.zIndex = tmp;
            for (const entry of ordered) {
              if (originalZ.get(entry.el.id) !== entry.el.zIndex) {
                state.dirtyUpserts[pageId][entry.el.id] = entry.el;
              }
            }
          } else {
            const tmp = currentEntry.el.zIndex;
            currentEntry.el.zIndex = prevEntry.el.zIndex;
            prevEntry.el.zIndex = tmp;
            state.dirtyUpserts[pageId][currentEntry.el.id] = currentEntry.el;
            state.dirtyUpserts[pageId][prevEntry.el.id] = prevEntry.el;
          }

          state.saveStatus = "idle";
          return;
        }
      }),

    bringToFront: (id) =>
      set((state) => {
        for (const [pageId, list] of Object.entries(state.elementsByPage)) {
          const target = list.find((e) => e.id === id);
          if (!target) continue;
          const maxZ = list.reduce((m, e) => Math.max(m, e.zIndex), 0);
          if (target.zIndex > maxZ) return;
          state.past.push({
            elementsByPage: clonePlain(state.elementsByPage),
            selectedIds: [...state.selectedIds],
          });
          if (state.past.length > MAX_HISTORY) state.past.shift();
          state.future = [];
          target.zIndex = maxZ + 1;
          if (!state.dirtyUpserts[pageId]) state.dirtyUpserts[pageId] = {};
          state.dirtyUpserts[pageId][id] = target;
          state.saveStatus = "idle";
          return;
        }
      }),

    sendToBack: (id) =>
      set((state) => {
        for (const [pageId, list] of Object.entries(state.elementsByPage)) {
          const target = list.find((e) => e.id === id);
          if (!target) continue;
          const minZ = list.reduce((m, e) => Math.min(m, e.zIndex), 1);
          state.past.push({
            elementsByPage: clonePlain(state.elementsByPage),
            selectedIds: [...state.selectedIds],
          });
          if (state.past.length > MAX_HISTORY) state.past.shift();
          state.future = [];
          target.zIndex = Math.max(0, minZ - 1);
          if (!state.dirtyUpserts[pageId]) state.dirtyUpserts[pageId] = {};
          state.dirtyUpserts[pageId][id] = target;
          state.saveStatus = "idle";
          return;
        }
      }),

    alignSelected: (direction) =>
      set((state) => {
        const pageId = state.activePageId;
        const list = state.elementsByPage[pageId] ?? [];
        const sel = list.filter((e) => state.selectedIds.includes(e.id) && !e.style.locked);
        if (sel.length < 2) return;

        state.past.push({
          elementsByPage: clonePlain(state.elementsByPage),
          selectedIds: [...state.selectedIds],
        });
        if (state.past.length > MAX_HISTORY) state.past.shift();
        state.future = [];

        const minX = Math.min(...sel.map((e) => e.x));
        const maxX = Math.max(...sel.map((e) => e.x + e.width));
        const minY = Math.min(...sel.map((e) => e.y));
        const maxY = Math.max(...sel.map((e) => e.y + e.height));
        const midX = (minX + maxX) / 2;
        const midY = (minY + maxY) / 2;

        if (!state.dirtyUpserts[pageId]) state.dirtyUpserts[pageId] = {};
        for (const el of sel) {
          if (direction === "left") el.x = minX;
          else if (direction === "center-h") el.x = Math.round(midX - el.width / 2);
          else if (direction === "right") el.x = maxX - el.width;
          else if (direction === "top") el.y = minY;
          else if (direction === "center-v") el.y = Math.round(midY - el.height / 2);
          else if (direction === "bottom") el.y = maxY - el.height;
          state.dirtyUpserts[pageId][el.id] = el;
        }
        state.saveStatus = "idle";
      }),

    toggleLock: (id) =>
      set((state) => {
        for (const [pageId, list] of Object.entries(state.elementsByPage)) {
          const idx = list.findIndex((e) => e.id === id);
          if (idx === -1) continue;

          state.past.push({
            elementsByPage: clonePlain(state.elementsByPage),
            selectedIds: [...state.selectedIds],
          });
          if (state.past.length > MAX_HISTORY) state.past.shift();
          state.future = [];

          const updated: CanvasElement = {
            ...list[idx],
            style: {
              ...list[idx].style,
              locked: !list[idx].style.locked,
            },
          };
          list[idx] = updated;
          if (!state.dirtyUpserts[pageId]) state.dirtyUpserts[pageId] = {};
          state.dirtyUpserts[pageId][id] = updated;
          state.saveStatus = "idle";
          return;
        }
      }),

    duplicateSelected: () =>
      set((state) => {
        const pageId = state.activePageId;
        if (!pageId || state.selectedIds.length === 0) return;
        const list = state.elementsByPage[pageId] ?? [];
        const sel = new Set(state.selectedIds);
        const targets = list.filter((e) => sel.has(e.id));
        if (targets.length === 0) return;

        state.past.push({
          elementsByPage: clonePlain(state.elementsByPage),
          selectedIds: [...state.selectedIds],
        });
        if (state.past.length > MAX_HISTORY) state.past.shift();
        state.future = [];

        if (!state.dirtyUpserts[pageId]) state.dirtyUpserts[pageId] = {};
        if (!state.knownIds[pageId]) state.knownIds[pageId] = [];

        const idMap = new Map<string, string>();
        for (const item of targets) {
          idMap.set(item.id, crypto.randomUUID());
        }

        let maxZ = list.reduce((max, el) => Math.max(max, el.zIndex), 0);
        const duplicatedIds: string[] = [];

        for (const item of targets) {
          const newId = idMap.get(item.id) ?? crypto.randomUUID();
          const cloned = clonePlain(item);
          if (cloned.content.kind === "shape" && cloned.content.shape === "arrow") {
            if (cloned.content.fromId && idMap.has(cloned.content.fromId)) {
              cloned.content.fromId = idMap.get(cloned.content.fromId);
            }
            if (cloned.content.toId && idMap.has(cloned.content.toId)) {
              cloned.content.toId = idMap.get(cloned.content.toId);
            }
          }
          maxZ += 1;
          const duplicate: CanvasElement = {
            ...cloned,
            id: newId,
            pageId,
            x: item.x + 24,
            y: item.y + 24,
            zIndex: maxZ,
          };
          list.push(duplicate);
          state.knownIds[pageId].push(newId);
          state.dirtyUpserts[pageId][newId] = duplicate;
          duplicatedIds.push(newId);
        }

        state.selectedIds = duplicatedIds;
        state.saveStatus = "idle";
      }),

    deleteElementById: (pageId, id) =>
      set((state) => {
        const list = state.elementsByPage[pageId];
        if (!list) return;
        const exists = list.some((e) => e.id === id);
        if (!exists) return;

        state.past.push({
          elementsByPage: clonePlain(state.elementsByPage),
          selectedIds: [...state.selectedIds],
        });
        if (state.past.length > MAX_HISTORY) state.past.shift();
        state.future = [];

        const delSet = new Set([id]);
        for (const candidate of list) {
          if (
            candidate.content.kind === "shape" &&
            candidate.content.shape === "arrow" &&
            (candidate.content.fromId === id || candidate.content.toId === id)
          ) {
            delSet.add(candidate.id);
          }
        }

        state.elementsByPage[pageId] = list.filter((e) => !delSet.has(e.id));
        if (state.knownIds[pageId]) {
          state.knownIds[pageId] = state.knownIds[pageId].filter((x) => !delSet.has(x));
        }
        if (!state.dirtyDeletes[pageId]) state.dirtyDeletes[pageId] = [];
        for (const delId of delSet) {
          if (state.dirtyUpserts[pageId]) delete state.dirtyUpserts[pageId][delId];
          if (!state.dirtyDeletes[pageId].includes(delId)) {
            state.dirtyDeletes[pageId].push(delId);
          }
        }
        state.selectedIds = state.selectedIds.filter((s) => !delSet.has(s));
        state.saveStatus = "idle";
      }),

    deleteSelected: () => {
      const { activePageId, selectedIds } = get();
      if (!activePageId || selectedIds.length === 0) return;
      set((state) => {
        state.past.push({
          elementsByPage: clonePlain(state.elementsByPage),
          selectedIds: [...state.selectedIds],
        });
        if (state.past.length > MAX_HISTORY) state.past.shift();
        state.future = [];

        const list = state.elementsByPage[activePageId] ?? [];
        const delSet = new Set(state.selectedIds);
        for (const candidate of list) {
          if (
            candidate.content.kind === "shape" &&
            candidate.content.shape === "arrow" &&
            ((candidate.content.fromId && delSet.has(candidate.content.fromId)) ||
              (candidate.content.toId && delSet.has(candidate.content.toId)))
          ) {
            delSet.add(candidate.id);
          }
        }
        state.elementsByPage[activePageId] = list.filter((e) => !delSet.has(e.id));
        if (!state.dirtyDeletes[activePageId]) state.dirtyDeletes[activePageId] = [];
        if (state.knownIds[activePageId]) {
          state.knownIds[activePageId] = state.knownIds[activePageId].filter(
            (x) => !delSet.has(x),
          );
        }
        for (const id of delSet) {
          if (state.dirtyUpserts[activePageId]) delete state.dirtyUpserts[activePageId][id];
          if (!state.dirtyDeletes[activePageId].includes(id)) {
            state.dirtyDeletes[activePageId].push(id);
          }
        }
        state.selectedIds = [];
        state.saveStatus = "idle";
      });
    },

    copySelected: () =>
      set((state) => {
        const list = state.elementsByPage[state.activePageId] ?? [];
        const sel = new Set(state.selectedIds);
        state.clipboard = clonePlain(list.filter((e) => sel.has(e.id)));
      }),

    pasteClipboard: () =>
      set((state) => {
        if (state.clipboard.length === 0 || !state.activePageId) return;
        state.past.push({
          elementsByPage: clonePlain(state.elementsByPage),
          selectedIds: [...state.selectedIds],
        });
        if (state.past.length > MAX_HISTORY) state.past.shift();
        state.future = [];

        const pageId = state.activePageId;
        if (!state.elementsByPage[pageId]) state.elementsByPage[pageId] = [];
        if (!state.dirtyUpserts[pageId]) state.dirtyUpserts[pageId] = {};

        const pastedIds: string[] = [];
        for (const item of state.clipboard) {
          const id = crypto.randomUUID();
          const clone: CanvasElement = {
            ...clonePlain(item),
            id,
            pageId,
            x: item.x + 24,
            y: item.y + 24,
            zIndex: (state.elementsByPage[pageId].at(-1)?.zIndex ?? 0) + 1,
          };
          state.elementsByPage[pageId].push(clone);
          if (!state.knownIds[pageId]) state.knownIds[pageId] = [];
          state.knownIds[pageId].push(id);
          state.dirtyUpserts[pageId][id] = clone;
          pastedIds.push(id);
        }
        state.selectedIds = pastedIds;
        state.saveStatus = "idle";
      }),

    undo: () =>
      set((state) => {
        const prev = state.past.pop();
        if (!prev) return;
        state.future.push({
          elementsByPage: clonePlain(state.elementsByPage),
          selectedIds: [...state.selectedIds],
        });
        state.elementsByPage = prev.elementsByPage;
        state.selectedIds = prev.selectedIds;
        resyncDirty(state);
        state.saveStatus = "idle";
      }),

    redo: () =>
      set((state) => {
        const next = state.future.pop();
        if (!next) return;
        state.past.push({
          elementsByPage: clonePlain(state.elementsByPage),
          selectedIds: [...state.selectedIds],
        });
        state.elementsByPage = next.elementsByPage;
        state.selectedIds = next.selectedIds;
        resyncDirty(state);
        state.saveStatus = "idle";
      }),

    setSaveStatus: (status) =>
      set((state) => {
        state.saveStatus = status;
      }),

    clearDirtyForPage: (pageId, sentElements, deletedIds) =>
      set((state) => {
        // Only clear an upsert when the current element is still byte-identical
        // to what we sent. Edits that landed during the request stay dirty.
        if (state.dirtyUpserts[pageId]) {
          for (const sent of sentElements) {
            const current = state.elementsByPage[pageId]?.find((el) => el.id === sent.id);
            if (!current) continue;
            if (JSON.stringify(current) === JSON.stringify(sent)) {
              delete state.dirtyUpserts[pageId][sent.id];
            }
          }
        }
        if (state.dirtyDeletes[pageId]) {
          const delSet = new Set(deletedIds);
          state.dirtyDeletes[pageId] = state.dirtyDeletes[pageId].filter((id) => !delSet.has(id));
        }
        // Track what the server now has so an undo can compute real deletions.
        const known = new Set(state.knownIds[pageId] ?? []);
        for (const sent of sentElements) known.add(sent.id);
        for (const id of deletedIds) known.delete(id);
        state.knownIds[pageId] = [...known];
      }),

    setAiDrawerOpen: (open) =>
      set((state) => {
        state.aiDrawerOpen = open;
      }),

    setAiAttachedContext: (ctx) =>
      set((state) => {
        state.aiAttachedContext = ctx;
      }),

    setPreviewElements: (els) =>
      set((state) => {
        state.previewElements = els;
      }),

    commitPreview: () =>
      set((state) => {
        if (state.previewElements.length === 0) return;
        state.past.push({
          elementsByPage: clonePlain(state.elementsByPage),
          selectedIds: [...state.selectedIds],
        });
        if (state.past.length > MAX_HISTORY) state.past.shift();
        state.future = [];

        const committedIds: string[] = [];
        for (const el of state.previewElements) {
          if (!state.elementsByPage[el.pageId]) state.elementsByPage[el.pageId] = [];
          const existing = state.elementsByPage[el.pageId].findIndex((x) => x.id === el.id);
          if (existing >= 0) state.elementsByPage[el.pageId][existing] = el;
          else state.elementsByPage[el.pageId].push(el);
          if (!state.knownIds[el.pageId]) state.knownIds[el.pageId] = [];
          if (!state.knownIds[el.pageId].includes(el.id)) state.knownIds[el.pageId].push(el.id);
          if (!state.dirtyUpserts[el.pageId]) state.dirtyUpserts[el.pageId] = {};
          state.dirtyUpserts[el.pageId][el.id] = el;
          committedIds.push(el.id);
        }
        state.previewElements = [];
        state.selectedIds = committedIds;
        state.saveStatus = "idle";
      }),

    discardPreview: () =>
      set((state) => {
        state.previewElements = [];
      }),
  })),
);

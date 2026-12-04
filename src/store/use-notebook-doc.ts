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

export type ShapeKind = "rectangle" | "ellipse" | "line" | "arrow";
export type EraserMode = "stroke" | "pixel";
export type DockPosition = "bottom" | "left" | "right";
export type StickyColorName = "yellow" | "pink" | "blue" | "green" | "purple" | "orange";

export interface DrawingToolConfig {
  color: string;
  strokeWidth: number;
  opacity: number;
}

interface HistorySnapshot {
  elementsByPage: Record<string, CanvasElement[]>;
  selectedIds: string[];
}

const MAX_HISTORY = 50;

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

  toolSettings: {
    pen: DrawingToolConfig;
    pencil: DrawingToolConfig;
    highlighter: DrawingToolConfig;
    eraser: { strokeWidth: number };
  };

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
  updateToolSetting: (
    tool: "pen" | "pencil" | "highlighter",
    patch: Partial<DrawingToolConfig>,
  ) => void;
  setEraserWidth: (width: number) => void;

  setSelectedIds: (ids: string[]) => void;
  addElement: (el: CanvasElement) => void;
  addElementsBatch: (els: CanvasElement[]) => void;
  updateElement: (id: string, patch: Partial<CanvasElement>, recordHistory?: boolean) => void;
  commitHistorySnapshot: () => void;
  deleteSelected: () => void;
  deleteElementById: (pageId: string, id: string) => void;

  copySelected: () => void;
  pasteClipboard: () => void;
  undo: () => void;
  redo: () => void;

  setSaveStatus: (status: "idle" | "saving" | "saved" | "error") => void;
  clearDirtyForPage: (pageId: string, upsertedIds: string[], deletedIds: string[]) => void;

  setAiDrawerOpen: (open: boolean) => void;
  setAiAttachedContext: (ctx: string | null) => void;
  setPreviewElements: (els: CanvasElement[]) => void;
  commitPreview: () => void;
  discardPreview: () => void;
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

    activeTool: "pen",
    shapeKind: "rectangle",
    eraserMode: "stroke",
    stickyColor: "yellow",
    dockPosition: "bottom",
    zoom: 1,

    toolSettings: {
      pen: { color: "#1B1712", strokeWidth: 3, opacity: 1 },
      pencil: { color: "#4A4239", strokeWidth: 2.5, opacity: 0.85 },
      highlighter: { color: "#FACC15", strokeWidth: 16, opacity: 0.35 },
      eraser: { strokeWidth: 18 },
    },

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
        state.selectedIds = [];
        state.dirtyUpserts = {};
        state.dirtyDeletes = {};
        state.past = [];
        state.future = [];
        state.saveStatus = "saved";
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
        state.pages.push(page);
        state.elementsByPage[page.id] = elements;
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
        if (state.activePageId === pageId) {
          state.activePageId = state.pages[0]?.id ?? "";
        }
        state.selectedIds = [];
      }),

    setActiveTool: (tool) =>
      set((state) => {
        state.activeTool = tool;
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
        state.zoom = Math.min(2, Math.max(0.5, Number(zoom.toFixed(2))));
      }),

    updateToolSetting: (tool, patch) =>
      set((state) => {
        Object.assign(state.toolSettings[tool], patch);
      }),

    setEraserWidth: (width) =>
      set((state) => {
        state.toolSettings.eraser.strokeWidth = width;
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
          if (!state.dirtyUpserts[el.pageId]) state.dirtyUpserts[el.pageId] = {};
          state.dirtyUpserts[el.pageId][el.id] = el;
        }
        state.saveStatus = "idle";
      }),

    updateElement: (id, patch, recordHistory = false) =>
      set((state) => {
        if (recordHistory) {
          state.past.push({
            elementsByPage: structuredClone(state.elementsByPage),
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

        state.elementsByPage[pageId] = list.filter((e) => e.id !== id);
        if (state.dirtyUpserts[pageId]) delete state.dirtyUpserts[pageId][id];
        if (!state.dirtyDeletes[pageId]) state.dirtyDeletes[pageId] = [];
        if (!state.dirtyDeletes[pageId].includes(id)) state.dirtyDeletes[pageId].push(id);
        state.selectedIds = state.selectedIds.filter((s) => s !== id);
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

        const delSet = new Set(state.selectedIds);
        state.elementsByPage[activePageId] = (state.elementsByPage[activePageId] ?? []).filter(
          (e) => !delSet.has(e.id),
        );
        if (!state.dirtyDeletes[activePageId]) state.dirtyDeletes[activePageId] = [];
        for (const id of state.selectedIds) {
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
        for (const pageId of Object.keys(state.elementsByPage)) {
          if (!state.dirtyUpserts[pageId]) state.dirtyUpserts[pageId] = {};
          for (const el of state.elementsByPage[pageId]) {
            state.dirtyUpserts[pageId][el.id] = el;
          }
        }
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
        for (const pageId of Object.keys(state.elementsByPage)) {
          if (!state.dirtyUpserts[pageId]) state.dirtyUpserts[pageId] = {};
          for (const el of state.elementsByPage[pageId]) {
            state.dirtyUpserts[pageId][el.id] = el;
          }
        }
        state.saveStatus = "idle";
      }),

    setSaveStatus: (status) =>
      set((state) => {
        state.saveStatus = status;
      }),

    clearDirtyForPage: (pageId, upsertedIds, deletedIds) =>
      set((state) => {
        if (state.dirtyUpserts[pageId]) {
          for (const id of upsertedIds) delete state.dirtyUpserts[pageId][id];
        }
        if (state.dirtyDeletes[pageId]) {
          const delSet = new Set(deletedIds);
          state.dirtyDeletes[pageId] = state.dirtyDeletes[pageId].filter((id) => !delSet.has(id));
        }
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
          state.elementsByPage[el.pageId].push(el);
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

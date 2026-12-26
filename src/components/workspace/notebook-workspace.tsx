"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Group, Panel, Separator } from "react-resizable-panels";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, Search01Icon } from "@hugeicons/core-free-icons";
import {
  useNotebookDoc,
  type CanvasElement,
  type NotebookPageModel,
  type PersistedToolSettings,
} from "@/store/use-notebook-doc";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { PageSidebar } from "@/components/workspace/page-sidebar";
import { CanvasStage } from "@/components/workspace/canvas-stage";
import { FloatingDrawingDock } from "@/components/workspace/floating-drawing-dock";
import { PropertiesPanel } from "@/components/workspace/properties-panel";

const AiAgentDrawer = dynamic(
  () => import("@/components/workspace/ai-agent-drawer").then((m) => m.AiAgentDrawer),
  { ssr: false },
);
const VoiceRecorderBar = dynamic(
  () => import("@/components/workspace/voice-recorder-bar").then((m) => m.VoiceRecorderBar),
  { ssr: false },
);
const ExportShareModal = dynamic(
  () => import("@/components/workspace/export-share-modal").then((m) => m.ExportShareModal),
  { ssr: false },
);
import type { InsertKind } from "@/components/workspace/insert-menu";
import {
  buildInsertLayoutElements,
  findNextSpaceY,
  positionLayoutInPageSpace,
} from "@/lib/notebooks/insert-layouts";
import type { GuidedUserProfile } from "@/lib/notebooks/layout-guides";
import { PAGE_HEIGHT } from "@/lib/notebooks/geometry";
import { detectVideoProvider } from "@/components/workspace/canvas-utils";
import { useToolSettingsPersistence } from "@/components/workspace/tool-settings-persistence";
import { useIsDesktop } from "@/components/workspace/use-workspace-preferences";

interface NotebookWorkspaceProps {
  notebookId: string;
  notebookTitle: string;
  defaultTemplate?: string;
  initialPages: NotebookPageModel[];
  initialElements: CanvasElement[];
  initialToolSettings?: PersistedToolSettings | null;
  userProfile?: GuidedUserProfile | null;
}

interface UploadResponse {
  assetId?: string;
  url?: string;
  kind?: string;
  mime?: string;
  name?: string;
  size?: number;
  error?: { messageBn?: string };
}

interface LinkPreviewResponse {
  url?: string;
  title?: string;
  description?: string;
  thumbnailUrl?: string;
  provider?: "youtube" | "vimeo" | "web";
}

export function NotebookWorkspace({
  notebookId,
  notebookTitle,
  defaultTemplate = "lined",
  initialPages,
  initialElements,
  initialToolSettings = null,
  userProfile = null,
}: NotebookWorkspaceProps) {
  const router = useRouter();
  const isDesktop = useIsDesktop();

  const {
    hydrate,
    setNotebookTitle,
    pages,
    activePageId,
    setActivePage,
    elementsByPage,
    dirtyUpserts,
    dirtyDeletes,
    addPageLocal,
    updatePageTemplateLocal,
    removePageLocal,
    addElement,
    addElementsBatch,
    setActiveTool,
    setSelectedIds,
    undo,
    redo,
    copySelected,
    pasteClipboard,
    duplicateSelected,
    deleteSelected,
    toggleGridSnap,
    toggleZenMode,
    zenMode,
    aiDrawerOpen,
  } = useNotebookDoc();

  useToolSettingsPersistence(initialToolSettings);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [quickFindOpen, setQuickFindOpen] = useState(false);
  const [quickFindQuery, setQuickFindQuery] = useState("");
  const [quickFindIndex, setQuickFindIndex] = useState(0);
  const quickFindInputRef = useRef<HTMLInputElement | null>(null);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savingRef = useRef(false);
  const flushDirtyRef = useRef<() => Promise<void>>(async () => {});
  const pendingPageCreatesRef = useRef<Map<string, Promise<boolean>>>(new Map());

  useEffect(() => {
    hydrate({
      notebookId,
      notebookTitle,
      pages: initialPages,
      elements: initialElements,
    });
  }, [hydrate, notebookId, notebookTitle, initialPages, initialElements]);

  // Keep Pages sidebar collapsed by default for a clean Excalidraw-style canvas.
  useEffect(() => {
    if (!isDesktop) setSidebarOpen(false);
  }, [isDesktop]);

  const flushDirty = useCallback(async () => {
    if (savingRef.current) {
      // A save is already in flight; make sure edits made during it get retried.
      if (!retryTimerRef.current) {
        retryTimerRef.current = setTimeout(() => {
          retryTimerRef.current = null;
          void flushDirtyRef.current();
        }, 400);
      }
      return;
    }
    const initialState = useNotebookDoc.getState();
    const livePageIds = new Set(initialState.pages.map((page) => page.id));
    const pendingPages = Array.from(
      new Set([
        ...Object.keys(initialState.dirtyUpserts),
        ...Object.keys(initialState.dirtyDeletes),
      ]),
    ).filter((pageId) => {
      if (!livePageIds.has(pageId)) return false;
      const upserts = Object.keys(initialState.dirtyUpserts[pageId] ?? {}).length;
      const deletes = (initialState.dirtyDeletes[pageId] ?? []).length;
      return upserts > 0 || deletes > 0;
    });

    if (pendingPages.length === 0) {
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
      // A failed save whose page was deleted can end here; never leave a stale
      // "Save failed" banner once there is nothing left to save.
      const stale = useNotebookDoc.getState();
      if (stale.saveStatus === "error") stale.setSaveStatus("saved");
      return;
    }

    savingRef.current = true;
    const store = useNotebookDoc.getState();
    store.setSaveStatus("saving");

    try {
      const MAX_BATCH = 100;
      for (const pageId of pendingPages) {
        const pendingCreate = pendingPageCreatesRef.current.get(pageId);
        if (pendingCreate) {
          const created = await pendingCreate;
          if (!created) continue;
        }
        const snapshot = useNotebookDoc.getState();
        const upserts = Object.values(snapshot.dirtyUpserts[pageId] ?? {});
        const deletes = [...(snapshot.dirtyDeletes[pageId] ?? [])];

        const sendBatch = async (batch: CanvasElement[], batchDeletes: string[]) => {
          const res = await fetch(`/api/notebooks/${notebookId}/elements`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ pageId, upserts: batch, deletes: batchDeletes }),
          });
          if (!res.ok) throw new Error("save failed");
          useNotebookDoc.getState().clearDirtyForPage(pageId, batch, batchDeletes);
        };

        // Both arrays are capped at 100 items by the API; batch both so a large
        // delete (or paste) can never wedge autosave with a 400 response.
        let deleteOffset = 0;
        for (let index = 0; index < upserts.length; index += MAX_BATCH) {
          const batch = upserts.slice(index, index + MAX_BATCH);
          const batchDeletes = index === 0 ? deletes.slice(0, MAX_BATCH) : [];
          await sendBatch(batch, batchDeletes);
          if (index === 0) deleteOffset = batchDeletes.length;
        }
        for (let index = deleteOffset; index < deletes.length; index += MAX_BATCH) {
          await sendBatch([], deletes.slice(index, index + MAX_BATCH));
        }
      }

      const after = useNotebookDoc.getState();
      const stillDirty =
        Object.entries(after.dirtyUpserts).some(
          ([pageId, map]) => livePageIds.has(pageId) && Object.keys(map).length > 0,
        ) ||
        Object.entries(after.dirtyDeletes).some(
          ([pageId, list]) => livePageIds.has(pageId) && list.length > 0,
        );

      after.setSaveStatus(stillDirty ? "idle" : "saved");
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
      if (stillDirty) {
        // Edits landed while the request was in flight — flush them next tick.
        retryTimerRef.current = setTimeout(() => {
          retryTimerRef.current = null;
          void flushDirtyRef.current();
        }, 300);
      }
    } catch {
      useNotebookDoc.getState().setSaveStatus("error");
      // Auto-retry once more shortly; the header also exposes a manual retry.
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      retryTimerRef.current = setTimeout(() => {
        retryTimerRef.current = null;
        void flushDirtyRef.current();
      }, 5000);
    } finally {
      savingRef.current = false;
    }
  }, [notebookId]);

  useEffect(() => {
    flushDirtyRef.current = flushDirty;
  }, [flushDirty]);

  // Debounced autosave.
  useEffect(() => {
    const hasDirty =
      Object.values(dirtyUpserts).some((map) => Object.keys(map).length > 0) ||
      Object.values(dirtyDeletes).some((list) => list.length > 0);

    if (!hasDirty) return;

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      void flushDirty();
    }, 1200);

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [dirtyUpserts, dirtyDeletes, flushDirty]);

  // Flush on tab hide.
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") void flushDirty();
    };
    window.addEventListener("visibilitychange", onVisibilityChange);
    return () => window.removeEventListener("visibilitychange", onVisibilityChange);
  }, [flushDirty]);

  // Warn before leaving with unsaved work.
  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      const state = useNotebookDoc.getState();
      const dirty =
        Object.values(state.dirtyUpserts).some((map) => Object.keys(map).length > 0) ||
        Object.values(state.dirtyDeletes).some((list) => list.length > 0);
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  useEffect(
    () => () => {
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    },
    [],
  );

  // Keyboard shortcuts (stable tool names: highlighter = H, hand = G).
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();

      if (mod && key === "s") {
        event.preventDefault();
        void flushDirtyRef.current();
        return;
      }

      if (mod && key === "k") {
        event.preventDefault();
        setQuickFindOpen((prev) => {
          const next = !prev;
          if (next) {
            setQuickFindQuery("");
            setQuickFindIndex(0);
          }
          return next;
        });
        return;
      }

      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.altKey && !mod) {
        if (event.code === "KeyG" || key === "g") {
          event.preventDefault();
          toggleGridSnap();
          return;
        }
        if (event.code === "KeyZ" || key === "z") {
          event.preventDefault();
          toggleZenMode();
          return;
        }
        return;
      }

      if (mod && key === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && key === "y") {
        event.preventDefault();
        redo();
        return;
      }
      if (mod && key === "c") {
        event.preventDefault();
        copySelected();
        return;
      }
      if (mod && key === "v") {
        event.preventDefault();
        pasteClipboard();
        return;
      }
      if (mod && key === "d") {
        event.preventDefault();
        duplicateSelected();
        return;
      }
      if (mod && key === "a") {
        event.preventDefault();
        const state = useNotebookDoc.getState();
        const pageId = state.activePageId;
        if (pageId) {
          const ids = (state.elementsByPage[pageId] ?? []).map((el) => el.id);
          setSelectedIds(ids);
        }
        return;
      }
      if (mod && key === "s") {
        event.preventDefault();
        void flushDirtyRef.current();
        return;
      }
      if (mod && (key === "=" || key === "+" || key === "-" || key === "0")) {
        event.preventDefault();
        const state = useNotebookDoc.getState();
        if (key === "0") {
          window.dispatchEvent(new CustomEvent("notebook:fit-zoom"));
        } else if (key === "-") state.setZoom(state.zoom - 0.15);
        else state.setZoom(state.zoom + 0.15);
        return;
      }

      if (mod || event.altKey) return;

      if (
        event.key === "ArrowUp" ||
        event.key === "ArrowDown" ||
        event.key === "ArrowLeft" ||
        event.key === "ArrowRight"
      ) {
        const state = useNotebookDoc.getState();
        const pageId = state.activePageId;
        if (pageId && state.selectedIds.length > 0) {
          event.preventDefault();
          const step = event.shiftKey ? 10 : 2;
          const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
          const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
          state.commitHistorySnapshot();
          const pageEls = state.elementsByPage[pageId] ?? [];
          for (const id of state.selectedIds) {
            const el = pageEls.find((item) => item.id === id);
            if (el) state.updateElement(id, { x: el.x + dx, y: el.y + dy });
          }
        }
        return;
      }

      if (event.key === "Delete" || event.key === "Backspace") {
        deleteSelected();
        return;
      }

      if (event.key === "Escape") {
        setActiveTool("select");
        setSelectedIds([]);
        return;
      }

      if (event.shiftKey && key === "x") {
        event.preventDefault();
        useNotebookDoc.getState().toggleAutoShape();
        return;
      }

      if (key === "v") setActiveTool("select");
      else if (key === "q") useNotebookDoc.getState().toggleToolLocked();
      else if (key === "g") setActiveTool("hand");
      else if (key === "l") {
        useNotebookDoc.getState().setShapeKind("line");
        setActiveTool("shape");
      } else if (key === "t") setActiveTool("text");
      else if (key === "n") setActiveTool("sticky");
      else if (key === "r") {
        useNotebookDoc.getState().setShapeKind("rectangle");
        setActiveTool("shape");
      } else if (key === "d") {
        useNotebookDoc.getState().setShapeKind("diamond");
        setActiveTool("shape");
      } else if (key === "o") {
        useNotebookDoc.getState().setShapeKind("ellipse");
        setActiveTool("shape");
      } else if (key === "a") {
        useNotebookDoc.getState().setShapeKind("arrow");
        setActiveTool("shape");
      } else if (key === "s") setActiveTool("shape");
      else if (key === "p") setActiveTool("pen");
      else if (key === "b") setActiveTool("pencil");
      else if (key === "h") setActiveTool("highlighter");
      else if (key === "e") setActiveTool("eraser");
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    undo,
    redo,
    copySelected,
    pasteClipboard,
    duplicateSelected,
    deleteSelected,
    toggleGridSnap,
    toggleZenMode,
    setActiveTool,
    setSelectedIds,
  ]);

  interface QuickFindResult {
    elementId: string;
    pageId: string;
    pageNumber: number;
    kind: "text" | "sticky" | "shape";
    snippet: string;
  }

  const quickFindResults = useMemo<QuickFindResult[]>(() => {
    if (!quickFindOpen) return [];
    const normalized = quickFindQuery.trim().toLowerCase();
    const matches: QuickFindResult[] = [];

    for (const page of pages) {
      const elements = elementsByPage[page.id] ?? [];
      for (const el of elements) {
        let searchable = "";
        let kind: QuickFindResult["kind"] | null = null;
        if (el.content.kind === "text") {
          searchable = el.content.text;
          kind = "text";
        } else if (el.content.kind === "sticky") {
          searchable = el.content.text;
          kind = "sticky";
        } else if (el.content.kind === "shape") {
          searchable = el.content.label ?? "";
          kind = "shape";
        }
        if (!kind) continue;
        const trimmed = searchable.trim();
        if (!trimmed) continue;
        if (normalized && !trimmed.toLowerCase().includes(normalized)) continue;
        matches.push({
          elementId: el.id,
          pageId: page.id,
          pageNumber: page.pageNumber,
          kind,
          snippet: trimmed.replace(/\s+/g, " ").slice(0, 120),
        });
      }
    }
    return matches;
  }, [quickFindOpen, quickFindQuery, pages, elementsByPage]);

  useEffect(() => {
    if (!quickFindOpen) return;
    quickFindInputRef.current?.focus({ preventScroll: true });
  }, [quickFindOpen]);

  const jumpToQuickFindResult = useCallback(
    (item: QuickFindResult) => {
      setActivePage(item.pageId);
      setActiveTool("select");
      setSelectedIds([item.elementId]);
      setQuickFindOpen(false);
    },
    [setActivePage, setActiveTool, setSelectedIds],
  );

  async function handleRenameNotebook(title: string) {
    setNotebookTitle(title);
    try {
      const res = await fetch(`/api/notebooks/${notebookId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      if (!res.ok) toast.error("নোটবুকের নাম সেভ করা যায়নি।");
    } catch {
      toast.error("নোটবুকের নাম সেভ করা যায়নি।");
    }
  }

  async function handleAddPage(duplicateFromPageId?: string): Promise<string | null> {
    if (!isDesktop) setSidebarOpen(false);
    setSelectedIds([]);

    if (!duplicateFromPageId) {
      const state = useNotebookDoc.getState();
      const pageId = crypto.randomUUID();
      const nextPageNumber =
        state.pages.reduce((maxNum, p) => Math.max(maxNum, p.pageNumber), 0) + 1;
      const template = defaultTemplate || state.pages.at(-1)?.template || "lined";
      const optimisticPage: NotebookPageModel = {
        id: pageId,
        notebookId,
        pageNumber: nextPageNumber,
        template,
        version: 1,
      };

      addPageLocal(optimisticPage, []);

      const syncPromise = (async (): Promise<boolean> => {
        try {
          const res = await fetch(`/api/notebooks/${notebookId}/pages`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: pageId, template }),
          });
          const data = (await res.json()) as {
            page?: NotebookPageModel;
          };
          if (!res.ok || !data.page) {
            const latest = useNotebookDoc.getState();
            const hasLocalContent = (latest.elementsByPage[pageId] ?? []).length > 0;
            if (!hasLocalContent && latest.pages.length > 1) {
              removePageLocal(pageId);
            }
            toast.error("নতুন পেজ তৈরি করা যায়নি।");
            return false;
          }
          const created = data.page;
          useNotebookDoc.setState((draft) => {
            const target = draft.pages.find((p) => p.id === pageId);
            if (target) {
              target.pageNumber = created.pageNumber;
              target.template = created.template;
              target.version = created.version;
            }
          });
          return true;
        } catch {
          const latest = useNotebookDoc.getState();
          const hasLocalContent = (latest.elementsByPage[pageId] ?? []).length > 0;
          if (!hasLocalContent && latest.pages.length > 1) {
            removePageLocal(pageId);
          }
          toast.error("নতুন পেজ তৈরি করা যায়নি।");
          return false;
        } finally {
          pendingPageCreatesRef.current.delete(pageId);
        }
      })();

      pendingPageCreatesRef.current.set(pageId, syncPromise);
      return pageId;
    }

    try {
      const pendingSourceCreate = pendingPageCreatesRef.current.get(duplicateFromPageId);
      if (pendingSourceCreate) {
        const ok = await pendingSourceCreate;
        if (!ok) {
          toast.error("মূল পেজটি সেভ হতে পারেনি, আবার চেষ্টা করুন।");
          return null;
        }
      }
      await flushDirtyRef.current();

      const res = await fetch(`/api/notebooks/${notebookId}/pages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ duplicateFromPageId }),
      });
      const data = (await res.json()) as {
        page?: NotebookPageModel;
        elements?: CanvasElement[];
      };
      if (!res.ok || !data.page) {
        toast.error("নতুন পেজ তৈরি করা যায়নি।");
        return null;
      }
      addPageLocal(data.page, data.elements ?? []);
      toast.success(`Page ${data.page.pageNumber} added`);
      return data.page.id;
    } catch {
      toast.error("নতুন পেজ তৈরি করা যায়নি।");
      return null;
    }
  }

  async function handleDeletePage(pageId: string) {
    if (pages.length <= 1) {
      toast.error("নোটবুকের শেষ পেজটি ডিলিট করা যাবে না।");
      return;
    }
    const pendingCreate = pendingPageCreatesRef.current.get(pageId);
    if (pendingCreate) {
      const ok = await pendingCreate;
      if (!ok) return;
    }
    try {
      const res = await fetch(`/api/notebooks/${notebookId}/pages`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pageId }),
      });
      if (!res.ok) {
        toast.error("পেজ ডিলিট করা যায়নি।");
        return;
      }
      removePageLocal(pageId);
      toast.success("Page deleted");
    } catch {
      toast.error("পেজ ডিলিট করা যায়নি।");
    }
  }

  async function handleChangeTemplate(pageId: string, template: string) {
    const previous = pages.find((page) => page.id === pageId)?.template ?? "lined";
    updatePageTemplateLocal(pageId, template);
    const pendingCreate = pendingPageCreatesRef.current.get(pageId);
    if (pendingCreate) {
      const ok = await pendingCreate;
      if (!ok) {
        updatePageTemplateLocal(pageId, previous);
        return;
      }
    }
    try {
      const res = await fetch(`/api/notebooks/${notebookId}/pages`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pageId, template }),
      });
      if (!res.ok) {
        updatePageTemplateLocal(pageId, previous);
        toast.error("টেমপ্লেট পরিবর্তন সেভ করা যায়নি।");
      }
    } catch {
      updatePageTemplateLocal(pageId, previous);
      toast.error("টেমপ্লেট পরিবর্তন সেভ করা যায়নি।");
    }
  }

  async function handleUploadMedia(file: File, kind: "image" | "file") {
    if (!activePageId) return;
    const form = new FormData();
    form.append("file", file);
    form.append("kind", kind);
    form.append("notebookId", notebookId);

    try {
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const data = (await res.json()) as UploadResponse;
      if (!res.ok || !data.url || !data.assetId) {
        toast.error(data.error?.messageBn ?? "আপলোড করা যায়নি।");
        return;
      }

      const pageElements = elementsByPage[activePageId] ?? [];
      const zIndex = (pageElements.at(-1)?.zIndex ?? 0) + 1;

      if (data.kind === "image") {
        addElement({
          id: crypto.randomUUID(),
          pageId: activePageId,
          type: "image",
          x: 96,
          y: 120,
          width: 320,
          height: 220,
          rotation: 0,
          zIndex,
          content: {
            kind: "image",
            assetId: data.assetId,
            url: data.url,
            alt: data.name ?? file.name,
          },
          style: {},
          createdBy: "user",
        });
      } else {
        addElement({
          id: crypto.randomUUID(),
          pageId: activePageId,
          type: "file",
          x: 96,
          y: 120,
          width: 300,
          height: 64,
          rotation: 0,
          zIndex,
          content: {
            kind: "file",
            assetId: data.assetId,
            url: data.url,
            fileName: data.name ?? file.name,
            mimeType: data.mime ?? file.type,
            sizeBytes: data.size ?? file.size,
          },
          style: {},
          createdBy: "user",
        });
      }
      setActiveTool("select");
    } catch {
      toast.error("আপলোড করা যায়নি।");
    }
  }

  async function handleInsertBlock(kind: InsertKind, url?: string) {
    if (!activePageId) return;
    const pageElements = elementsByPage[activePageId] ?? [];

    const heightByKind: Record<InsertKind, number> = {
      text: 84,
      sticky: 180,
      table: 156,
      code: 168,
      equation: 92,
      diagram: 220,
      bullet: 148,
      ordered: 148,
      checklist: 148,
      link: url && detectVideoProvider(url) ? 240 : 112,
    };

    const blockHeight = heightByKind[kind];
    let targetPageId = activePageId;
    let nextY = findNextSpaceY(pageElements, 64, 24);
    let zIndex = (pageElements.at(-1)?.zIndex ?? 0) + 1;

    if (pageElements.length > 0 && nextY + blockHeight > PAGE_HEIGHT - 44) {
      const newPageId = await handleAddPage();
      if (!newPageId) return;
      targetPageId = newPageId;
      nextY = 64;
      zIndex = 1;
      toast.success("পেজে জায়গা না থাকায় নতুন পেজে যুক্ত হয়েছে");
    }

    const base = {
      id: crypto.randomUUID(),
      pageId: targetPageId,
      x: 56,
      y: nextY,
      rotation: 0,
      zIndex,
      style: {},
      createdBy: "user" as const,
    };

    if (kind === "text") {
      addElement({
        ...base,
        type: "text",
        width: 360,
        height: 84,
        style: { fontSize: 18, fontFamily: "bn", color: "#1B1712" },
        content: {
          kind: "text",
          text: "এখানে লিখুন / Write here…",
          lang: "bn",
        },
      });
    } else if (kind === "sticky") {
      addElement({
        ...base,
        type: "sticky",
        width: 240,
        height: 180,
        style: { stickyColor: "yellow", fontSize: 15 },
        content: {
          kind: "sticky",
          text: "গুরুত্বপূর্ণ নোট / Note…",
          lang: "bn",
        },
      });
    } else if (kind === "table") {
      addElement({
        ...base,
        type: "table",
        width: 440,
        height: 156,
        content: {
          kind: "table",
          hasHeader: true,
          rows: [
            ["Topic", "Key idea", "Status"],
            ["Lesson 1", "Summary note", ""],
            ["Lesson 2", "Practice CQ", ""],
          ],
        },
      });
    } else if (kind === "code") {
      addElement({
        ...base,
        type: "code",
        width: 420,
        height: 168,
        content: {
          kind: "code",
          language: "typescript",
          code: 'function greet(name: string) {\n  return `Hello, ${name}!`;\n}',
        },
      });
    } else if (kind === "equation") {
      addElement({
        ...base,
        type: "equation",
        width: 360,
        height: 92,
        content: {
          kind: "equation",
          latex: "E = mc^2 + \\frac{1}{2}mv^2",
          displayMode: true,
        },
      });
    } else if (kind === "diagram") {
      addElement({
        ...base,
        type: "diagram",
        width: 580,
        height: 220,
        content: {
          kind: "diagram",
          title: "Flowchart / ডায়াগ্রাম",
          nodes: [
            { id: "n1", label: "শুরু / Start", x: 16, y: 24, width: 156, height: 54 },
            { id: "n2", label: "প্রক্রিয়া / Process", x: 204, y: 24, width: 156, height: 54 },
            { id: "n3", label: "ফলাফল / Result", x: 392, y: 24, width: 156, height: 54 },
          ],
          edges: [
            { from: "n1", to: "n2" },
            { from: "n2", to: "n3" },
          ],
        },
      });
    } else if (kind === "bullet" || kind === "ordered" || kind === "checklist") {
      addElement({
        ...base,
        type: "list",
        width: 340,
        height: 148,
        content: {
          kind: "list",
          variant: kind,
          items: [
            { text: "First point / প্রথম পয়েন্ট", checked: false },
            { text: "Second point / দ্বিতীয় পয়েন্ট", checked: false },
          ],
        },
      });
    } else if (kind === "link" && url) {
      let preview: LinkPreviewResponse | null = null;
      try {
        const res = await fetch("/api/links/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url }),
        });
        if (res.ok) preview = (await res.json()) as LinkPreviewResponse;
      } catch {
        preview = null;
      }

      // The route only reports youtube|web; detect Vimeo from the URL itself.
      const provider =
        detectVideoProvider(url) ??
        (preview?.provider === "youtube" || preview?.provider === "vimeo"
          ? preview.provider
          : "web");

      addElement({
        ...base,
        type: "link",
        width: 440,
        height: detectVideoProvider(url) ? 240 : 112,
        content: {
          kind: "link",
          url: preview?.url ?? url,
          title: preview?.title,
          description: preview?.description,
          thumbnailUrl: preview?.thumbnailUrl,
          provider,
        },
      });
    } else {
      return;
    }
    setActiveTool("select");
  }

  async function handleInsertLayout(layoutId: string) {
    if (!activePageId) return;
    const pageElements = elementsByPage[activePageId] ?? [];
    const startZIndex = (pageElements.at(-1)?.zIndex ?? 0) + 1;
    const built = buildInsertLayoutElements(layoutId, activePageId, startZIndex);
    const { placed, needsNewPage } = positionLayoutInPageSpace(built, pageElements);

    if (needsNewPage) {
      const newPageId = await handleAddPage();
      if (!newPageId) return;
      const freshLayout = buildInsertLayoutElements(layoutId, newPageId, 1);
      addElementsBatch(freshLayout);
      toast.success("পেজে জায়গা না থাকায় নতুন পেজে লেআউট যুক্ত হয়েছে");
    } else {
      addElementsBatch(placed);
    }
    setActiveTool("select");
  }

  async function handleDeleteNotebook() {
    try {
      const res = await fetch(`/api/notebooks/${notebookId}`, { method: "DELETE" });
      if (!res.ok) {
        toast.error("নোটবুক ডিলিট করা যায়নি।");
        return;
      }
      toast.success("Notebook deleted");
      router.push("/dashboard");
    } catch {
      toast.error("নোটবুক ডিলিট করা যায়নি।");
    }
  }

  const handleRetrySave = useCallback(() => {
    if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    retryTimerRef.current = null;
    void flushDirty();
  }, [flushDirty]);

  const drawerVisible = aiDrawerOpen;
  const showDesktopSplit = drawerVisible && isDesktop;

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-paper text-ink">
      <WorkspaceHeader
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((previous) => !previous)}
        voiceOpen={voiceOpen}
        onToggleVoice={() => setVoiceOpen((previous) => !previous)}
        onOpenShareExport={() => setShareOpen(true)}
        onRenameNotebook={handleRenameNotebook}
        onAddPage={handleAddPage}
        onUploadMedia={handleUploadMedia}
        onInsertBlock={handleInsertBlock}
        onInsertLayout={handleInsertLayout}
        onChangePageTemplate={handleChangeTemplate}
        onRetrySave={handleRetrySave}
        onDeleteNotebook={handleDeleteNotebook}
      />

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <PageSidebar
          open={sidebarOpen && !zenMode}
          onClose={() => setSidebarOpen(false)}
          onAddPage={handleAddPage}
          onDeletePage={handleDeletePage}
          onChangeTemplate={handleChangeTemplate}
        />

        {showDesktopSplit && !zenMode ? (
          <Group orientation="horizontal" className="flex min-w-0 flex-1 overflow-hidden">
            <Panel defaultSize="72" minSize="45" maxSize="80" className="relative flex overflow-hidden">
              <CanvasStage />
              <PropertiesPanel />
              <FloatingDrawingDock />
            </Panel>
            <Separator className="w-1.5 cursor-col-resize bg-line transition-colors hover:bg-ai" />
            <Panel defaultSize="28" minSize="20" maxSize="55" className="flex overflow-hidden">
              <AiAgentDrawer userProfile={userProfile} />
            </Panel>
          </Group>
        ) : (
          <div className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden">
            <CanvasStage />
            <PropertiesPanel />
            <FloatingDrawingDock />
          </div>
        )}

        {voiceOpen && <VoiceRecorderBar open={voiceOpen} onClose={() => setVoiceOpen(false)} />}
        {shareOpen && <ExportShareModal open={shareOpen} onClose={() => setShareOpen(false)} />}

        {quickFindOpen && (
          <div
            className="fixed inset-0 z-[70] flex items-start justify-center bg-black/45 p-4 pt-[12vh]"
            role="presentation"
            onPointerDown={(event) => {
              if (event.target === event.currentTarget) setQuickFindOpen(false);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Quick Find across notebook pages"
              className="w-full max-w-md overflow-hidden rounded-[var(--radius-lg)] border border-line bg-surface shadow-lift"
            >
              <div className="flex items-center gap-2 border-b border-line px-3 py-2.5">
                <HugeiconsIcon icon={Search01Icon} size={16} className="shrink-0 text-muted" />
                <input
                  ref={quickFindInputRef}
                  type="text"
                  value={quickFindQuery}
                  onChange={(event) => {
                    setQuickFindQuery(event.target.value);
                    setQuickFindIndex(0);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      event.preventDefault();
                      setQuickFindOpen(false);
                    } else if (event.key === "ArrowDown") {
                      event.preventDefault();
                      setQuickFindIndex((prev) =>
                        quickFindResults.length > 0 ? (prev + 1) % quickFindResults.length : 0,
                      );
                    } else if (event.key === "ArrowUp") {
                      event.preventDefault();
                      setQuickFindIndex((prev) =>
                        quickFindResults.length > 0
                          ? (prev - 1 + quickFindResults.length) % quickFindResults.length
                          : 0,
                      );
                    } else if (event.key === "Enter" && quickFindResults.length > 0) {
                      event.preventDefault();
                      const chosen =
                        quickFindResults[Math.min(quickFindIndex, quickFindResults.length - 1)];
                      if (chosen) jumpToQuickFindResult(chosen);
                    }
                  }}
                  placeholder="Find text, shapes, or sticky notes…"
                  aria-label="Search text, shapes, and sticky notes across pages"
                  className="w-full bg-transparent text-sm text-ink placeholder:text-muted focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setQuickFindOpen(false)}
                  aria-label="Close Quick Find"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep"
                >
                  <HugeiconsIcon icon={Cancel01Icon} size={15} />
                </button>
              </div>

              <div className="max-h-72 overflow-y-auto p-1.5">
                {quickFindResults.length === 0 ? (
                  <div className="px-3 py-6 text-center">
                    <p className="text-xs font-medium text-ink-soft">No matching items</p>
                    <p lang="bn" className="mt-1 text-[11px] leading-relaxed text-muted">
                      নোটবুকের কোনো পেজে মিল পাওয়া যায়নি।
                    </p>
                  </div>
                ) : (
                  <ul role="listbox" aria-label="Search results" className="space-y-0.5">
                    {quickFindResults.map((item, idx) => {
                      const active = idx === Math.min(quickFindIndex, quickFindResults.length - 1);
                      return (
                        <li key={`${item.pageId}-${item.elementId}`} role="option" aria-selected={active}>
                          <button
                            type="button"
                            onMouseEnter={() => setQuickFindIndex(idx)}
                            onClick={() => jumpToQuickFindResult(item)}
                            className={`flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-xs transition-colors ${
                              active ? "bg-accent/15 text-ink" : "text-ink-soft hover:bg-paper-deep"
                            }`}
                          >
                            <span className="min-w-0 flex-1 truncate font-medium text-ink">
                              {item.snippet}
                            </span>
                            <span className="shrink-0 rounded bg-paper-deep px-1.5 py-0.5 text-[10px] font-medium capitalize text-muted">
                              {item.kind} · P{item.pageNumber}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-line px-3 py-1.5 text-[11px] text-muted">
                <span lang="bn">সব পেজের টেক্সট, শেপ ও স্টিকি নোট খুঁজুন</span>
                <span>↑↓ · Enter · Esc</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Phones/tablets: the AI panel is a full-width overlay, not a split pane. */}
      {drawerVisible && !isDesktop && !zenMode && (
        <div
          className="fixed inset-x-0 bottom-0 top-[calc(3rem+env(safe-area-inset-top))] z-40 flex border-t border-line bg-surface md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="AI agent"
        >
          <AiAgentDrawer userProfile={userProfile} />
        </div>
      )}
    </div>
  );
}

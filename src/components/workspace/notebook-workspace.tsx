"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Group, Panel, Separator } from "react-resizable-panels";
import { toast } from "sonner";
import {
  useNotebookDoc,
  type CanvasElement,
  type NotebookPageModel,
} from "@/store/use-notebook-doc";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { PageSidebar } from "@/components/workspace/page-sidebar";
import { CanvasStage } from "@/components/workspace/canvas-stage";
import { FloatingDrawingDock } from "@/components/workspace/floating-drawing-dock";
import { AiAgentDrawer } from "@/components/workspace/ai-agent-drawer";
import { VoiceRecorderBar } from "@/components/workspace/voice-recorder-bar";
import { ExportShareModal } from "@/components/workspace/export-share-modal";

interface NotebookWorkspaceProps {
  notebookId: string;
  notebookTitle: string;
  initialPages: NotebookPageModel[];
  initialElements: CanvasElement[];
}

export function NotebookWorkspace({
  notebookId,
  notebookTitle,
  initialPages,
  initialElements,
}: NotebookWorkspaceProps) {
  const {
    hydrate,
    setNotebookTitle,
    activePageId,
    elementsByPage,
    dirtyUpserts,
    dirtyDeletes,
    setSaveStatus,
    clearDirtyForPage,
    addPageLocal,
    updatePageTemplateLocal,
    removePageLocal,
    addElement,
    setActiveTool,
    undo,
    redo,
    copySelected,
    pasteClipboard,
    deleteSelected,
    aiDrawerOpen,
  } = useNotebookDoc();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    hydrate({
      notebookId,
      notebookTitle,
      pages: initialPages,
      elements: initialElements,
    });
  }, [hydrate, notebookId, notebookTitle, initialPages, initialElements]);

  const flushDirty = useCallback(async () => {
    const state = useNotebookDoc.getState();
    const pageIds = new Set([
      ...Object.keys(state.dirtyUpserts),
      ...Object.keys(state.dirtyDeletes),
    ]);

    const pendingPages = Array.from(pageIds).filter((pid) => {
      const ups = Object.keys(state.dirtyUpserts[pid] ?? {}).length;
      const dels = (state.dirtyDeletes[pid] ?? []).length;
      return ups > 0 || dels > 0;
    });

    if (pendingPages.length === 0) return;

    setSaveStatus("saving");
    try {
      for (const pid of pendingPages) {
        const upserts = Object.values(state.dirtyUpserts[pid] ?? {});
        const deletes = state.dirtyDeletes[pid] ?? [];
        const res = await fetch(`/api/notebooks/${notebookId}/elements`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pageId: pid, upserts, deletes }),
        });
        if (!res.ok) throw new Error("Failed to save");
        clearDirtyForPage(
          pid,
          upserts.map((u) => u.id),
          deletes,
        );
      }
      setSaveStatus("saved");
    } catch {
      setSaveStatus("error");
    }
  }, [notebookId, clearDirtyForPage, setSaveStatus]);

  // 1.5s Debounced Autosave
  useEffect(() => {
    const hasDirty =
      Object.values(dirtyUpserts).some((m) => Object.keys(m).length > 0) ||
      Object.values(dirtyDeletes).some((d) => d.length > 0);

    if (!hasDirty) return;

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      void flushDirty();
    }, 1500);

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [dirtyUpserts, dirtyDeletes, flushDirty]);

  // Flush on page hide / blur
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") void flushDirty();
    };
    window.addEventListener("visibilitychange", onHide);
    return () => window.removeEventListener("visibilitychange", onHide);
  }, [flushDirty]);

  // Keyboard shortcuts
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }

      if (isTyping) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "c") {
        e.preventDefault();
        copySelected();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "v") {
        e.preventDefault();
        pasteClipboard();
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        deleteSelected();
        return;
      }

      const k = e.key.toLowerCase();
      if (k === "v" || k === "escape") setActiveTool("select");
      else if (k === "h") setActiveTool("hand");
      else if (k === "l") setActiveTool("lasso");
      else if (k === "t") setActiveTool("text");
      else if (k === "n") setActiveTool("sticky");
      else if (k === "s") setActiveTool("shape");
      else if (k === "p") setActiveTool("pen");
      else if (k === "b") setActiveTool("pencil");
      else if (k === "e") setActiveTool("eraser");
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [undo, redo, copySelected, pasteClipboard, deleteSelected, setActiveTool]);

  async function handleRenameNotebook(title: string) {
    setNotebookTitle(title);
    await fetch(`/api/notebooks/${notebookId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
  }

  async function handleAddPage(duplicateFromPageId?: string) {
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
      toast.error("নতুন পেজ তৈরি করা যায়নি।");
      return;
    }
    addPageLocal(data.page, data.elements ?? []);
    toast.success(`Page ${data.page.pageNumber} added`);
  }

  async function handleDeletePage(pageId: string) {
    const res = await fetch(`/api/notebooks/${notebookId}/pages`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pageId }),
    });
    if (!res.ok) {
      toast.error("পেজ ডিলিট করা যায়নি।");
      return;
    }
    removePageLocal(pageId);
    toast.success("Page deleted");
  }

  async function handleChangeTemplate(pageId: string, template: string) {
    updatePageTemplateLocal(pageId, template);
    await fetch(`/api/notebooks/${notebookId}/pages`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pageId, template }),
    });
  }

  async function handleUploadMedia(file: File, kind: "image" | "file") {
    if (!activePageId) return;
    const form = new FormData();
    form.append("file", file);
    form.append("kind", kind);
    const res = await fetch("/api/upload", { method: "POST", body: form });
    const data = (await res.json()) as {
      assetId?: string;
      url?: string;
      fileName?: string;
      mimeType?: string;
      sizeBytes?: number;
      error?: { messageBn?: string };
    };
    if (!res.ok || !data.url || !data.assetId) {
      toast.error(data.error?.messageBn ?? "আপলোড করা যায়নি।");
      return;
    }

    const zIndex = (elementsByPage[activePageId]?.length ?? 0) + 1;
    if (kind === "image") {
      addElement({
        id: crypto.randomUUID(),
        pageId: activePageId,
        type: "image",
        x: 80,
        y: 80,
        width: 320,
        height: 220,
        rotation: 0,
        zIndex,
        content: { kind: "image", assetId: data.assetId, url: data.url, alt: file.name },
        style: {},
        createdBy: "user",
      });
    } else {
      addElement({
        id: crypto.randomUUID(),
        pageId: activePageId,
        type: "file",
        x: 80,
        y: 80,
        width: 280,
        height: 64,
        rotation: 0,
        zIndex,
        content: {
          kind: "file",
          assetId: data.assetId,
          url: data.url,
          fileName: data.fileName ?? file.name,
          mimeType: data.mimeType ?? file.type,
          sizeBytes: data.sizeBytes ?? file.size,
        },
        style: {},
        createdBy: "user",
      });
    }
    setActiveTool("select");
  }

  async function handleInsertBlock(
    kind: "table" | "link" | "code" | "equation" | "bullet" | "ordered" | "checklist",
    url?: string,
  ) {
    if (!activePageId) return;
    const zIndex = (elementsByPage[activePageId]?.length ?? 0) + 1;
    const base = {
      id: crypto.randomUUID(),
      pageId: activePageId,
      x: 72,
      y: 96 + (zIndex % 5) * 28,
      rotation: 0,
      zIndex,
      style: {},
      createdBy: "user" as const,
    };

    if (kind === "table") {
      addElement({
        ...base,
        type: "table",
        width: 420,
        height: 150,
        content: {
          kind: "table",
          hasHeader: true,
          rows: [
            ["Topic", "Key Idea", "Status"],
            ["Lesson 1", "Summary note", "Done"],
            ["Lesson 2", "Practice CQ", "Pending"],
          ],
        },
      });
    } else if (kind === "code") {
      addElement({
        ...base,
        type: "code",
        width: 400,
        height: 160,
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
        width: 340,
        height: 84,
        content: {
          kind: "equation",
          latex: "E = mc^2 + \\frac{1}{2}mv^2",
          displayMode: true,
        },
      });
    } else if (kind === "bullet" || kind === "ordered" || kind === "checklist") {
      addElement({
        ...base,
        type: "list",
        width: 320,
        height: 140,
        content: {
          kind: "list",
          variant: kind,
          items: [
            { text: "First point / প্রথম পয়েন্ট", checked: false },
            { text: "Second point / দ্বিতীয় পয়েন্ট", checked: false },
          ],
        },
      });
    } else if (kind === "link" && url) {
      const res = await fetch("/api/links/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const preview = (await res.json()) as {
        url: string;
        title?: string;
        description?: string;
        thumbnailUrl?: string;
        provider?: "youtube" | "vimeo" | "web";
      };
      addElement({
        ...base,
        type: "link",
        width: 420,
        height: 100,
        content: {
          kind: "link",
          url: preview.url ?? url,
          title: preview.title,
          description: preview.description,
          thumbnailUrl: preview.thumbnailUrl,
          provider: preview.provider,
        },
      });
    }
    setActiveTool("select");
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-paper text-ink">
      <WorkspaceHeader
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((p) => !p)}
        voiceOpen={voiceOpen}
        onToggleVoice={() => setVoiceOpen((p) => !p)}
        onOpenShareExport={() => setShareOpen(true)}
        onRenameNotebook={handleRenameNotebook}
        onAddPage={() => handleAddPage()}
        onUploadMedia={handleUploadMedia}
        onInsertBlock={handleInsertBlock}
      />

      <div className="relative flex flex-1 overflow-hidden">
        <PageSidebar
          open={sidebarOpen}
          onAddPage={handleAddPage}
          onDeletePage={handleDeletePage}
          onChangeTemplate={handleChangeTemplate}
        />
        {aiDrawerOpen ? (
          <Group orientation="horizontal" className="flex-1 overflow-hidden">
            <Panel defaultSize={68} minSize={40} className="flex overflow-hidden">
              <CanvasStage />
            </Panel>
            <Separator className="w-1.5 cursor-col-resize bg-line transition-colors hover:bg-ai" />
            <Panel defaultSize={32} minSize={22} maxSize={55} className="flex overflow-hidden">
              <AiAgentDrawer />
            </Panel>
          </Group>
        ) : (
          <CanvasStage />
        )}
        <FloatingDrawingDock />
        <VoiceRecorderBar open={voiceOpen} onClose={() => setVoiceOpen(false)} />
        <ExportShareModal open={shareOpen} onClose={() => setShareOpen(false)} />
      </div>
    </div>
  );
}

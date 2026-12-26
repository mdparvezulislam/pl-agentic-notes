"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useTheme } from "next-themes";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  ArrowLeft01Icon,
  CheckmarkCircle02Icon,
  Copy01Icon,
  Delete02Icon,
  Download01Icon,
  FileAttachmentIcon,
  FileExportIcon,
  FileImportIcon,
  FullScreenIcon,
  GridIcon,
  Image01Icon,
  KeyboardIcon,
  Mic01Icon,
  MinimizeScreenIcon,
  MoreHorizontalIcon,
  PanelLeftIcon,
  PencilEdit02Icon,
  RefreshIcon,
  Share08Icon,
  SparklesIcon,
  ZoomInAreaIcon,
  ZoomOutAreaIcon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { ThemeToggle } from "@/components/common/theme-toggle";
import type { InsertKind } from "@/components/workspace/insert-menu";
import {
  exportPageSceneJson,
  exportPageSvg,
  parseSceneJson,
} from "@/lib/notebooks/scene-io";

const InsertMenu = dynamic(
  () => import("@/components/workspace/insert-menu").then((m) => m.InsertMenu),
  { ssr: false },
);
const KeyboardShortcutsDialog = dynamic(
  () =>
    import("@/components/workspace/keyboard-shortcuts-dialog").then(
      (m) => m.KeyboardShortcutsDialog,
    ),
  { ssr: false },
);
import {
  MenuItem,
  MenuLabel,
  MenuPanel,
  MenuSeparator,
} from "@/components/workspace/menu-panel";
import { stepZoom } from "@/components/workspace/canvas-utils";
import { useNotebookDoc, type CanvasElement } from "@/store/use-notebook-doc";

interface WorkspaceHeaderProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  voiceOpen: boolean;
  onToggleVoice: () => void;
  onOpenShareExport: () => void;
  onRenameNotebook: (title: string) => Promise<void>;
  onAddPage: (duplicateFromPageId?: string) => Promise<unknown>;
  onUploadMedia: (file: File, kind: "image" | "file") => Promise<void>;
  onInsertBlock: (kind: InsertKind, url?: string) => Promise<void>;
  onInsertLayout: (layoutId: string) => Promise<void> | void;
  onChangePageTemplate: (pageId: string, templateId: string) => Promise<void>;
  onRetrySave: () => void;
  onDeleteNotebook: () => Promise<void>;
}

export function WorkspaceHeader({
  sidebarOpen,
  onToggleSidebar,
  voiceOpen,
  onToggleVoice,
  onOpenShareExport,
  onRenameNotebook,
  onAddPage,
  onUploadMedia,
  onInsertBlock,
  onInsertLayout,
  onChangePageTemplate,
  onRetrySave,
  onDeleteNotebook,
}: WorkspaceHeaderProps) {
  const {
    notebookTitle,
    pages,
    activePageId,
    elementsByPage,
    setActivePage,
    zoom,
    setZoom,
    saveStatus,
    aiDrawerOpen,
    setAiDrawerOpen,
    gridSnap,
    toggleGridSnap,
    zenMode,
    toggleZenMode,
    addElementsBatch,
    setSelectedIds,
    setActiveTool,
  } = useNotebookDoc();

  const { resolvedTheme, setTheme } = useTheme();
  const activePage = pages.find((page) => page.id === activePageId) ?? null;
  const activePageIndex = pages.findIndex((page) => page.id === activePageId);
  const activePageNumber = activePage?.pageNumber ?? 1;
  const activeTemplateId = activePage?.template;

  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(notebookTitle);
  const [insertMenuOpen, setInsertMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sceneImportInputRef = useRef<HTMLInputElement | null>(null);

  function triggerDownload(content: string, mimeType: string, filename: string) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function buildSceneFilename(ext: "json" | "svg"): string {
    const slug =
      notebookTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "notebook";
    return `${slug}-page-${activePageNumber}.${ext}`;
  }

  function handleExportSceneJson() {
    setMoreMenuOpen(false);
    if (!activePage) return;
    const elements = elementsByPage[activePage.id] ?? [];
    const json = exportPageSceneJson(activePage, elements);
    triggerDownload(json, "application/json;charset=utf-8", buildSceneFilename("json"));
    toast.success("Scene JSON exported");
  }

  function handleExportSceneSvg() {
    setMoreMenuOpen(false);
    if (!activePage) return;
    const elements = elementsByPage[activePage.id] ?? [];
    const svg = exportPageSvg(activePage, elements);
    triggerDownload(svg, "image/svg+xml;charset=utf-8", buildSceneFilename("svg"));
    toast.success("SVG exported");
  }

  async function handleImportSceneJson(file: File) {
    if (!activePage) return;
    try {
      const raw = await file.text();
      const parsed = parseSceneJson(raw);
      if (!parsed.ok) {
        toast.error(parsed.error);
        return;
      }

      const existing = elementsByPage[activePage.id] ?? [];
      const baseZ = existing.reduce((maxZ, el) => Math.max(maxZ, el.zIndex), 0);
      const idMap = new Map<string, string>();
      for (const el of parsed.scene.elements) {
        idMap.set(el.id, crypto.randomUUID());
      }

      const importedElements: CanvasElement[] = parsed.scene.elements.map((el, index) => {
        const nextId = idMap.get(el.id) ?? crypto.randomUUID();
        let nextContent = el.content;
        if (nextContent.kind === "shape") {
          const fromId = nextContent.fromId
            ? (idMap.get(nextContent.fromId) ?? nextContent.fromId)
            : undefined;
          const toId = nextContent.toId
            ? (idMap.get(nextContent.toId) ?? nextContent.toId)
            : undefined;
          nextContent = {
            ...nextContent,
            ...(fromId !== undefined ? { fromId } : {}),
            ...(toId !== undefined ? { toId } : {}),
          };
        }
        return {
          ...el,
          id: nextId,
          pageId: activePage.id,
          zIndex: baseZ + index + 1,
          content: nextContent,
          createdBy: "import",
        };
      });

      if (importedElements.length === 0) {
        toast.info("No elements in imported scene");
        return;
      }

      addElementsBatch(importedElements);
      setSelectedIds(importedElements.map((el) => el.id));
      setActiveTool("select");
      toast.success(`Imported ${importedElements.length} elements`);
    } catch {
      toast.error("Failed to import scene JSON");
    }
  }

  async function submitTitle() {
    setEditingTitle(false);
    const next = draftTitle.trim();
    if (next && next !== notebookTitle) await onRenameNotebook(next);
  }

  function beginRename() {
    setDraftTitle(notebookTitle);
    setEditingTitle(true);
    setMoreMenuOpen(false);
  }

  const saveIndicator = (
    <span className="flex items-center" aria-live="polite" aria-atomic="true">
      {saveStatus === "saving" && (
        <span className="flex items-center gap-1.5 text-xs text-muted" title="Saving…">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" aria-hidden="true" />
          <span className="hidden sm:inline">Saving…</span>
        </span>
      )}
      {saveStatus === "saved" && (
        <span className="flex items-center gap-1 text-xs text-success" title="All changes saved">
          <HugeiconsIcon icon={CheckmarkCircle02Icon} size={13} />
          <span className="hidden sm:inline">Saved</span>
        </span>
      )}
      {saveStatus === "error" && (
        <button
          type="button"
          onClick={onRetrySave}
          title="Save failed — retry"
          className="flex items-center gap-1 rounded-[var(--radius-sm)] px-1 text-xs font-medium text-danger hover:bg-danger/10"
        >
          <HugeiconsIcon icon={RefreshIcon} size={13} />
          <span className="hidden sm:inline">Retry save</span>
        </button>
      )}
    </span>
  );

  if (zenMode) {
    return (
      <>
        <button
          type="button"
          onClick={toggleZenMode}
          title="Exit Zen Mode (Alt+Z)"
          aria-label="Exit Zen Mode (Alt+Z)"
          className="fixed right-3 top-[calc(0.75rem+env(safe-area-inset-top))] z-40 inline-flex h-8 items-center gap-1.5 rounded-full border border-line-strong bg-surface/85 px-3 text-xs font-medium text-ink-soft shadow-lift backdrop-blur-md transition-colors hover:bg-surface hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <HugeiconsIcon icon={MinimizeScreenIcon} size={14} />
          <span>Exit Zen</span>
        </button>
        {shortcutsOpen && (
          <KeyboardShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
        )}
      </>
    );
  }

  return (
    <header className="sticky top-0 z-30 shrink-0 border-b border-line/80 bg-surface/90 pt-safe backdrop-blur-md">
      <div className="flex h-12 items-center justify-between gap-2 px-2 sm:px-3">
        {/* Left: Back, pages rail, editable title, save status */}
        <div className="flex min-w-0 flex-1 items-center gap-1 sm:gap-1.5">
          <Link
            href="/dashboard"
            aria-label="Back to dashboard"
            title="Back to dashboard"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep"
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} size={17} />
          </Link>
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={sidebarOpen ? "Hide pages sidebar" : "Show pages sidebar"}
            aria-pressed={sidebarOpen}
            aria-expanded={sidebarOpen}
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] hover:bg-paper-deep ${
              sidebarOpen ? "bg-paper-deep text-ink" : "text-ink-soft"
            }`}
          >
            <HugeiconsIcon icon={PanelLeftIcon} size={17} />
          </button>

          <h1 className="min-w-0 max-w-[240px]">
            {editingTitle ? (
              <input
                type="text"
                autoFocus
                value={draftTitle}
                aria-label="Notebook title"
                onChange={(event) => setDraftTitle(event.target.value)}
                onBlur={() => void submitTitle()}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void submitTitle();
                  if (event.key === "Escape") {
                    setEditingTitle(false);
                    setDraftTitle(notebookTitle);
                  }
                }}
                className="h-8 w-full max-w-[220px] rounded-[var(--radius-sm)] border border-accent bg-paper px-2 text-sm font-semibold text-ink focus:outline-none"
              />
            ) : (
              <button
                type="button"
                onClick={beginRename}
                title="Rename notebook"
                className="block max-w-full truncate rounded-[var(--radius-sm)] px-1.5 py-1 text-left text-sm font-semibold text-ink hover:bg-paper-deep"
              >
                {notebookTitle}
              </button>
            )}
          </h1>

          <span className="hidden shrink-0 items-center pl-1 sm:flex">{saveIndicator}</span>
        </div>

        {/* Center: compact page switcher when multi-page */}
        {pages.length > 1 && (
          <div className="hidden items-center gap-0.5 rounded-[var(--radius-sm)] border border-line/80 bg-paper/70 px-1 py-0.5 md:flex">
            <button
              type="button"
              disabled={activePageIndex <= 0}
              onClick={() => setActivePage(pages[Math.max(0, activePageIndex - 1)].id)}
              aria-label="Previous page"
              className="inline-flex h-6 w-6 items-center justify-center rounded text-sm text-ink-soft hover:bg-paper-deep disabled:opacity-35"
            >
              ‹
            </button>
            <span className="tnum px-1.5 text-xs font-medium text-ink-soft">
              {activePageNumber} / {pages.length}
            </span>
            <button
              type="button"
              disabled={activePageIndex >= pages.length - 1}
              onClick={() =>
                setActivePage(pages[Math.min(pages.length - 1, activePageIndex + 1)].id)
              }
              aria-label="Next page"
              className="inline-flex h-6 w-6 items-center justify-center rounded text-sm text-ink-soft hover:bg-paper-deep disabled:opacity-35"
            >
              ›
            </button>
          </div>
        )}

        {/* Right: Insert, zoom, +Page, Share, Theme, More */}
        <div className="flex shrink-0 items-center gap-1">
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setInsertMenuOpen((prev) => !prev);
                setMoreMenuOpen(false);
              }}
              title="Insert block or page template"
              aria-label="Insert block menu"
              aria-haspopup="menu"
              aria-expanded={insertMenuOpen}
              className={`inline-flex h-8 items-center gap-1 rounded-[var(--radius-sm)] px-2 text-xs font-medium transition-colors ${
                insertMenuOpen
                  ? "bg-accent text-white"
                  : "text-ink-soft hover:bg-paper-deep hover:text-ink"
              }`}
            >
              <HugeiconsIcon icon={Add01Icon} size={14} />
              <span className="hidden sm:inline">Insert</span>
            </button>
            {insertMenuOpen && (
              <InsertMenu
                open={insertMenuOpen}
                onClose={() => setInsertMenuOpen(false)}
                onInsert={(kind, url) => void onInsertBlock(kind, url)}
                onInsertLayout={onInsertLayout}
                onChangePageTemplate={(templateId) => {
                  if (activePageId) void onChangePageTemplate(activePageId, templateId);
                }}
                activeTemplateId={activeTemplateId}
                align="right"
              />
            )}
          </div>

          <div className="hidden items-center gap-0.5 rounded-[var(--radius-sm)] border border-line/80 bg-paper/70 px-0.5 py-0.5 lg:flex">
            <button
              type="button"
              onClick={() => setZoom(stepZoom(zoom, -1))}
              aria-label="Zoom out"
              title="Zoom out"
              className="inline-flex h-6 w-6 items-center justify-center rounded text-ink-soft hover:bg-paper-deep"
            >
              <HugeiconsIcon icon={ZoomOutAreaIcon} size={14} />
            </button>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("notebook:fit-zoom"))}
              aria-label={`Zoom ${Math.round(zoom * 100)} percent, fit page to screen`}
              title="Fit page to screen"
              className="tnum min-w-[40px] rounded px-1 text-center text-xs font-medium text-ink hover:bg-paper-deep"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom(stepZoom(zoom, 1))}
              aria-label="Zoom in"
              title="Zoom in"
              className="inline-flex h-6 w-6 items-center justify-center rounded text-ink-soft hover:bg-paper-deep"
            >
              <HugeiconsIcon icon={ZoomInAreaIcon} size={14} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => void onAddPage()}
            title="Add new page"
            aria-label="Add new page"
            className="inline-flex h-8 items-center gap-1 rounded-[var(--radius-sm)] border border-line bg-surface px-2 text-xs font-medium text-ink hover:bg-paper-deep"
          >
            <HugeiconsIcon icon={Add01Icon} size={14} />
            <span className="hidden sm:inline">Page</span>
          </button>

          <button
            type="button"
            onClick={onOpenShareExport}
            title="Share or export"
            aria-label="Share or export notebook"
            className="hidden h-8 items-center gap-1 rounded-[var(--radius-sm)] border border-line bg-surface px-2 text-xs font-medium text-ink hover:bg-paper-deep sm:inline-flex"
          >
            <HugeiconsIcon icon={Share08Icon} size={14} />
            <span className="hidden md:inline">Share</span>
          </button>

          <div className="hidden sm:flex">
            <ThemeToggle />
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen((prev) => !prev);
                setInsertMenuOpen(false);
                setConfirmDelete(false);
              }}
              aria-label="More notebook actions"
              aria-haspopup="menu"
              aria-expanded={moreMenuOpen}
              title="More actions"
              className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border border-line bg-surface text-ink-soft hover:bg-paper-deep"
            >
              <HugeiconsIcon icon={MoreHorizontalIcon} size={16} />
            </button>

            <MenuPanel
              open={moreMenuOpen}
              onClose={() => {
                setMoreMenuOpen(false);
                setConfirmDelete(false);
              }}
              align="right"
              label="Notebook actions"
              className="w-56"
            >
              <MenuLabel>Media</MenuLabel>
              <MenuItem
                icon={Image01Icon}
                onSelect={() => {
                  setMoreMenuOpen(false);
                  imageInputRef.current?.click();
                }}
              >
                Upload image
              </MenuItem>
              <MenuItem
                icon={FileAttachmentIcon}
                onSelect={() => {
                  setMoreMenuOpen(false);
                  fileInputRef.current?.click();
                }}
              >
                Upload file
              </MenuItem>
              <MenuItem
                icon={Mic01Icon}
                onSelect={() => {
                  setMoreMenuOpen(false);
                  onToggleVoice();
                }}
              >
                {voiceOpen ? "Hide voice note" : "Voice note"}
              </MenuItem>

              <MenuSeparator />
              <MenuLabel>Notebook</MenuLabel>
              <MenuItem icon={PencilEdit02Icon} onSelect={beginRename}>
                Rename
              </MenuItem>
              <MenuItem
                icon={Copy01Icon}
                onSelect={() => {
                  setMoreMenuOpen(false);
                  if (activePageId) void onAddPage(activePageId);
                }}
              >
                Duplicate page
              </MenuItem>
              <MenuItem
                icon={Download01Icon}
                onSelect={() => {
                  setMoreMenuOpen(false);
                  onOpenShareExport();
                }}
              >
                Export / Share
              </MenuItem>
              <MenuItem icon={FileExportIcon} onSelect={handleExportSceneJson}>
                Export JSON backup
              </MenuItem>
              <MenuItem
                icon={FileImportIcon}
                onSelect={() => {
                  setMoreMenuOpen(false);
                  sceneImportInputRef.current?.click();
                }}
              >
                Import JSON scene
              </MenuItem>
              <MenuItem icon={Download01Icon} onSelect={handleExportSceneSvg}>
                Export SVG
              </MenuItem>
              <MenuItem
                icon={SparklesIcon}
                onSelect={() => {
                  setMoreMenuOpen(false);
                  setAiDrawerOpen(!aiDrawerOpen);
                }}
              >
                {aiDrawerOpen ? "Hide AI panel" : "AI Assistant"}
              </MenuItem>

              <MenuSeparator />
              <MenuLabel>View</MenuLabel>
              <MenuItem
                icon={GridIcon}
                onSelect={() => {
                  toggleGridSnap();
                  setMoreMenuOpen(false);
                }}
                shortcut={gridSnap ? "On · Alt+G" : "Alt+G"}
              >
                Grid snap
              </MenuItem>
              <MenuItem
                icon={FullScreenIcon}
                onSelect={() => {
                  setMoreMenuOpen(false);
                  toggleZenMode();
                }}
                shortcut="Alt+Z"
              >
                Zen mode
              </MenuItem>
              <MenuItem
                icon={RefreshIcon}
                onSelect={() => window.dispatchEvent(new CustomEvent("notebook:fit-zoom"))}
                shortcut={`${Math.round(zoom * 100)}%`}
              >
                Fit to screen
              </MenuItem>
              <MenuItem onSelect={() => setZoom(1)} shortcut="100%">
                Actual size (100%)
              </MenuItem>
              <MenuItem
                onSelect={() => {
                  setTheme(resolvedTheme === "dark" ? "light" : "dark");
                }}
              >
                Toggle dark mode
              </MenuItem>
              <MenuItem
                icon={KeyboardIcon}
                onSelect={() => {
                  setMoreMenuOpen(false);
                  setShortcutsOpen(true);
                }}
                shortcut="?"
              >
                Keyboard shortcuts
              </MenuItem>

              <MenuSeparator />
              {confirmDelete ? (
                <div className="space-y-1.5 px-1 pb-1 pt-1">
                  <p className="px-1.5 text-[11px] font-medium text-danger">
                    Delete this notebook and all pages?
                  </p>
                  <p lang="bn" className="px-1.5 text-[11px] text-muted">
                    এটি ফিরিয়ে আনা যাবে না।
                  </p>
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="h-7 rounded-[var(--radius-sm)] border border-line px-2 text-[11px] font-medium text-ink-soft hover:bg-paper-deep"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => {
                        setDeleting(true);
                        void onDeleteNotebook().finally(() => setDeleting(false));
                      }}
                      className="h-7 rounded-[var(--radius-sm)] bg-danger px-2.5 text-[11px] font-medium text-white disabled:opacity-60"
                    >
                      {deleting ? "Deleting…" : "Delete"}
                    </button>
                  </div>
                </div>
              ) : (
                <MenuItem
                  icon={Delete02Icon}
                  danger
                  onSelect={() => setConfirmDelete(true)}
                >
                  Delete notebook
                </MenuItem>
              )}
            </MenuPanel>
          </div>
        </div>
      </div>

      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="sr-only"
        aria-hidden="true"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void onUploadMedia(file, "image");
          event.target.value = "";
        }}
      />
      <input
        ref={fileInputRef}
        type="file"
        className="sr-only"
        aria-hidden="true"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void onUploadMedia(file, "file");
          event.target.value = "";
        }}
      />
      <input
        ref={sceneImportInputRef}
        type="file"
        accept="application/json,.json"
        className="sr-only"
        aria-hidden="true"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void handleImportSceneJson(file);
          event.target.value = "";
        }}
      />

      {shortcutsOpen && (
        <KeyboardShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      )}
    </header>
  );
}

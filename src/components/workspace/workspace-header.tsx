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
  Cursor01Icon,
  Delete02Icon,
  Download01Icon,
  FileAttachmentIcon,
  HandGripIcon,
  Image01Icon,
  KeyboardIcon,
  Menu01Icon,
  Mic01Icon,
  MoreHorizontalIcon,
  Note01Icon,
  PanelLeftIcon,
  PencilEdit02Icon,
  RefreshIcon,
  Share08Icon,
  ShapesIcon,
  SparklesIcon,
  TextIcon,
  ZoomInAreaIcon,
  ZoomOutAreaIcon,
} from "@hugeicons/core-free-icons";
import { ThemeToggle } from "@/components/common/theme-toggle";
import type { InsertKind } from "@/components/workspace/insert-menu";
import { useIsDesktop } from "@/components/workspace/use-workspace-preferences";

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
import {
  useNotebookDoc,
  type ActiveTool,
  type ShapeKind,
} from "@/store/use-notebook-doc";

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

const SHAPE_COLORS = ["#1B1712", "#D98324", "#0F766E", "#DC2626", "#2563EB", "#7C3AED"];

const TOOL_BUTTONS: {
  tool: ActiveTool;
  label: string;
  shortcut: string;
  icon: typeof Cursor01Icon;
  tone?: "ai";
}[] = [
  { tool: "select", label: "Select", shortcut: "V", icon: Cursor01Icon },
  { tool: "hand", label: "Hand / Pan", shortcut: "G", icon: HandGripIcon },
  { tool: "ai_cursor", label: "AI Cursor", shortcut: "", icon: SparklesIcon, tone: "ai" },
  { tool: "text", label: "Text box", shortcut: "T", icon: TextIcon },
  { tool: "sticky", label: "Sticky note", shortcut: "N", icon: Note01Icon },
  { tool: "shape", label: "Shapes", shortcut: "S", icon: ShapesIcon },
];

const DRAW_TOOL_BUTTONS: {
  tool: ActiveTool;
  label: string;
  shortcut: string;
  icon: typeof Cursor01Icon;
}[] = [
  { tool: "lasso", label: "Lasso select", shortcut: "L", icon: Cursor01Icon },
  { tool: "pen", label: "Pen", shortcut: "P", icon: PencilEdit02Icon },
  { tool: "pencil", label: "Pencil", shortcut: "B", icon: PencilEdit02Icon },
  { tool: "highlighter", label: "Highlighter", shortcut: "H", icon: PencilEdit02Icon },
  { tool: "eraser", label: "Eraser", shortcut: "E", icon: Delete02Icon },
];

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
    activeTool,
    setActiveTool,
    shapeKind,
    setShapeKind,
    zoom,
    setZoom,
    saveStatus,
    aiDrawerOpen,
    setAiDrawerOpen,
    toolSettings,
    updateToolSetting,
  } = useNotebookDoc();

  const { resolvedTheme, setTheme } = useTheme();
  const isDesktop = useIsDesktop();
  const activeTemplateId = pages.find((page) => page.id === activePageId)?.template;

  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(notebookTitle);
  const [shapeMenuOpen, setShapeMenuOpen] = useState(false);
  const [insertMenuOpen, setInsertMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  function selectTool(tool: ActiveTool) {
    setActiveTool(tool);
    setToolsMenuOpen(false);
    if (tool === "shape") setShapeMenuOpen(true);
  }

  const saveIndicator = (
    <span className="flex items-center" aria-live="polite" aria-atomic="true">
      {saveStatus === "saving" && (
        <span className="flex items-center gap-1.5 text-xs text-muted" title="Saving…">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" aria-hidden="true" />
          <span className="hidden sm:inline">Saving…</span>
          <span className="sr-only sm:hidden">Saving</span>
        </span>
      )}
      {saveStatus === "saved" && (
        <span className="flex items-center gap-1 text-xs text-success" title="All changes saved">
          <HugeiconsIcon icon={CheckmarkCircle02Icon} size={13} />
          <span className="hidden sm:inline">Saved</span>
          <span className="sr-only sm:hidden">Saved</span>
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
          <span className="hidden sm:inline">Save failed — retry</span>
          <span className="sr-only sm:hidden">Save failed — retry</span>
        </button>
      )}
      {saveStatus === "idle" && null}
    </span>
  );

  return (
    <header className="sticky top-0 z-30 flex min-h-14 shrink-0 items-center justify-between gap-1.5 border-b border-line bg-surface/95 px-2 pt-safe backdrop-blur-md sm:gap-2 sm:px-3 supports-[backdrop-filter]:bg-surface/85">
      {/* Left: nav + editable title + save status */}
      <div className="flex min-w-0 flex-1 items-center gap-1 sm:flex-initial sm:gap-1.5">
        <Link
          href="/dashboard"
          aria-label="Back to dashboard"
          title="Back to dashboard"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep sm:h-9 sm:w-9"
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} size={18} />
        </Link>
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={sidebarOpen ? "Hide pages sidebar" : "Show pages sidebar"}
          aria-pressed={sidebarOpen}
          aria-expanded={sidebarOpen}
          className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-sm)] hover:bg-paper-deep sm:h-9 sm:w-9 ${
            sidebarOpen ? "bg-paper-deep text-ink" : "text-ink-soft"
          }`}
        >
          <HugeiconsIcon icon={PanelLeftIcon} size={18} />
        </button>

        <h1 className="min-w-0 flex-1 sm:flex-initial">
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
            className="h-9 w-full max-w-[140px] rounded-[var(--radius-sm)] border border-accent bg-paper px-2 text-base font-semibold text-ink focus:outline-none sm:h-8 sm:w-48 sm:max-w-none sm:text-sm"
          />
        ) : (
          <button
            type="button"
            onClick={beginRename}
            title="Rename notebook"
            className="block min-h-[40px] w-full max-w-full truncate rounded-[var(--radius-sm)] px-1.5 py-2 text-left text-sm font-semibold text-ink hover:bg-paper-deep sm:min-h-0 sm:max-w-[210px] sm:py-1.5"
          >
            {notebookTitle}
          </button>
        )}
        </h1>

        <span className="flex shrink-0 items-center gap-2 pl-0.5 sm:pl-1">{saveIndicator}</span>
      </div>

      {/* Center: desktop tool row */}
      {isDesktop && (
      <div className="relative flex shrink-0 items-center gap-0.5 rounded-[var(--radius-md)] border border-line bg-paper px-1.5 py-1 lg:gap-1">
        {TOOL_BUTTONS.map((item) => (
          <div key={item.tool} className="relative">
            <button
              type="button"
              onClick={() => {
                setActiveTool(item.tool);
                setShapeMenuOpen(item.tool === "shape" ? (prev) => !prev : false);
              }}
              title={`${item.label}${item.shortcut ? ` (${item.shortcut})` : ""}`}
              aria-label={`${item.label}${item.shortcut ? ` (${item.shortcut})` : ""}`}
              aria-pressed={activeTool === item.tool}
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] ${
                activeTool === item.tool
                  ? item.tone === "ai"
                    ? "bg-ai text-white"
                    : "bg-accent text-white"
                  : item.tone === "ai"
                    ? "text-ai hover:bg-ai-tint"
                    : "text-ink-soft hover:bg-paper-deep"
              }`}
            >
              <HugeiconsIcon icon={item.icon} size={17} />
            </button>

            {item.tool === "shape" && shapeMenuOpen && (
              <MenuPanel
                open={shapeMenuOpen}
                onClose={() => setShapeMenuOpen(false)}
                align="left"
                label="Shape settings"
                className="w-48"
              >
                <MenuLabel>Shape</MenuLabel>
                {(["rectangle", "ellipse", "line", "arrow"] as ShapeKind[]).map((kind) => (
                  <MenuItem
                    key={kind}
                    onSelect={() => {
                      setShapeKind(kind);
                      setActiveTool("shape");
                      setShapeMenuOpen(false);
                    }}
                  >
                    <span className="capitalize">{kind}</span>
                    {shapeKind === kind && <span className="text-[11px] text-accent">●</span>}
                  </MenuItem>
                ))}
                <MenuSeparator />
                <MenuLabel>Colour</MenuLabel>
                <div className="flex flex-wrap gap-1.5 px-2.5 pb-1.5">
                  {SHAPE_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => updateToolSetting("shape", { color: hex })}
                      aria-label={`Shape colour ${hex}`}
                      aria-pressed={
                        toolSettings.shape.color.toLowerCase() === hex.toLowerCase()
                      }
                      className={`h-5 w-5 rounded-full border-2 ${
                        toolSettings.shape.color.toLowerCase() === hex.toLowerCase()
                          ? "scale-110 border-ink"
                          : "border-line"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </MenuPanel>
            )}
          </div>
        ))}

        <div className="mx-0.5 h-5 w-px bg-line" />

        <button
          type="button"
          onClick={() => imageInputRef.current?.click()}
          title="Upload image"
          aria-label="Upload image"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep"
        >
          <HugeiconsIcon icon={Image01Icon} size={17} />
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          title="Upload file"
          aria-label="Upload file"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep"
        >
          <HugeiconsIcon icon={FileAttachmentIcon} size={17} />
        </button>
        <button
          type="button"
          onClick={onToggleVoice}
          aria-pressed={voiceOpen}
          title="Voice note (Bangla / English)"
          aria-label="Toggle voice note"
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] ${
            voiceOpen ? "bg-ai text-white" : "text-ink-soft hover:bg-paper-deep"
          }`}
        >
          <HugeiconsIcon icon={Mic01Icon} size={17} />
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
            setInsertMenuOpen((prev) => !prev);
            setShapeMenuOpen(false);
          }}
            title="Insert block"
            aria-label="Insert block menu"
            aria-haspopup="menu"
            aria-expanded={insertMenuOpen}
            className={`inline-flex h-8 items-center gap-1 rounded-[var(--radius-sm)] px-2 text-xs font-medium transition-colors ${
              insertMenuOpen
                ? "bg-accent text-white"
                : "text-ink-soft hover:bg-paper-deep"
            }`}
          >
            <HugeiconsIcon icon={Add01Icon} size={15} />
            <span>Insert</span>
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
      </div>
      )}

      {/* Center: mobile tools + insert */}
      {!isDesktop && (
      <div className="flex items-center gap-1">
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setToolsMenuOpen((prev) => !prev);
              setShapeMenuOpen(false);
              setInsertMenuOpen(false);
            }}
            aria-label="Drawing tools"
            aria-haspopup="menu"
            aria-expanded={toolsMenuOpen}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-sm)] sm:h-9 sm:w-9 ${
              toolsMenuOpen ? "bg-paper-deep text-ink" : "text-ink-soft hover:bg-paper-deep"
            }`}
          >
            <HugeiconsIcon icon={Menu01Icon} size={18} />
          </button>
          <MenuPanel
            open={toolsMenuOpen}
            onClose={() => setToolsMenuOpen(false)}
            align="left"
            label="Drawing tools"
            className="w-56"
          >
            <MenuLabel>Tools</MenuLabel>
            {[...TOOL_BUTTONS, ...DRAW_TOOL_BUTTONS].map((item) => (
              <MenuItem
                key={item.tool}
                icon={item.icon}
                shortcut={item.shortcut}
                onSelect={() => selectTool(item.tool)}
              >
                {item.label}
              </MenuItem>
            ))}
            <MenuSeparator />
            <MenuLabel>Media</MenuLabel>
            <MenuItem icon={Image01Icon} onSelect={() => imageInputRef.current?.click()}>
              Upload image
            </MenuItem>
            <MenuItem icon={FileAttachmentIcon} onSelect={() => fileInputRef.current?.click()}>
              Upload file
            </MenuItem>
            <MenuItem icon={Mic01Icon} onSelect={onToggleVoice}>
              Voice note
            </MenuItem>
          </MenuPanel>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
            setInsertMenuOpen((prev) => !prev);
            setShapeMenuOpen(false);
          }}
            aria-label="Insert block"
            aria-haspopup="menu"
            aria-expanded={insertMenuOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep sm:h-9 sm:w-9"
          >
            <HugeiconsIcon icon={Add01Icon} size={18} />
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
      </div>
      )}

      {/* Right: zoom, page, share, AI, more */}
      <div className="flex shrink-0 items-center gap-1">
        <div className="hidden items-center gap-0.5 rounded-[var(--radius-sm)] border border-line bg-paper px-1 py-0.5 lg:flex">
          <button
            type="button"
            onClick={() => setZoom(stepZoom(zoom, -1))}
            aria-label="Zoom out"
            title="Zoom out"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep"
          >
            <HugeiconsIcon icon={ZoomOutAreaIcon} size={15} />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            aria-label={`Zoom ${Math.round(zoom * 100)} percent, reset to 100%`}
            title="Reset zoom to 100%"
            className="min-w-[44px] rounded px-1 text-center text-xs font-medium text-ink hover:bg-paper-deep"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom(stepZoom(zoom, 1))}
            aria-label="Zoom in"
            title="Zoom in"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep"
          >
            <HugeiconsIcon icon={ZoomInAreaIcon} size={15} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => void onAddPage()}
          title="Add page"
          aria-label="Add page"
          className="hidden h-9 items-center gap-1 rounded-[var(--radius-md)] border border-line bg-surface px-2.5 text-xs font-medium text-ink hover:bg-paper-deep sm:inline-flex"
        >
          <HugeiconsIcon icon={Add01Icon} size={14} />
          <span className="hidden lg:inline">Page</span>
        </button>

        <button
          type="button"
          onClick={onOpenShareExport}
          title="Share or export"
          aria-label="Share or export notebook"
          className="hidden h-9 items-center gap-1 rounded-[var(--radius-md)] border border-line bg-surface px-2.5 text-xs font-medium text-ink hover:bg-paper-deep sm:inline-flex"
        >
          <HugeiconsIcon icon={Share08Icon} size={14} />
          <span className="hidden lg:inline">Share</span>
        </button>

        <button
          type="button"
          onClick={() => setAiDrawerOpen(!aiDrawerOpen)}
          aria-pressed={aiDrawerOpen}
          title="AI Agent"
          aria-label={aiDrawerOpen ? "Close AI agent" : "Open AI agent"}
          className="inline-flex h-10 min-w-[40px] items-center justify-center gap-1.5 rounded-[var(--radius-md)] bg-ai px-3 text-xs font-medium text-white hover:opacity-95 sm:h-9"
        >
          <HugeiconsIcon icon={SparklesIcon} size={15} />
          <span className="hidden sm:inline">AI Agent</span>
        </button>

        <div className="hidden sm:flex">
          <ThemeToggle />
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setMoreMenuOpen((prev) => !prev);
              setConfirmDelete(false);
              setShapeMenuOpen(false);
              setInsertMenuOpen(false);
              setToolsMenuOpen(false);
            }}
            aria-label="More notebook actions"
            aria-haspopup="menu"
            aria-expanded={moreMenuOpen}
            title="More actions"
            className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] border border-line bg-surface text-ink-soft hover:bg-paper-deep sm:h-9 sm:w-9"
          >
            <HugeiconsIcon icon={MoreHorizontalIcon} size={17} />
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
            <MenuLabel>Notebook</MenuLabel>
            <MenuItem icon={PencilEdit02Icon} onSelect={beginRename} shortcut="✎">
              Rename
            </MenuItem>
            <MenuItem
              icon={Add01Icon}
              onSelect={() => {
                setMoreMenuOpen(false);
                void onAddPage();
              }}
            >
              Add page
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

            <MenuSeparator />
            <MenuLabel>View</MenuLabel>
            <MenuItem
              icon={RefreshIcon}
              onSelect={() => setZoom(1)}
              shortcut={`${Math.round(zoom * 100)}%`}
            >
              Reset zoom
            </MenuItem>
            <MenuItem icon={ZoomInAreaIcon} onSelect={() => setZoom(stepZoom(zoom, 1))} shortcut="+">
              Zoom in
            </MenuItem>
            <MenuItem icon={ZoomOutAreaIcon} onSelect={() => setZoom(stepZoom(zoom, -1))} shortcut="−">
              Zoom out
            </MenuItem>
            <MenuItem
              icon={SparklesIcon}
              onSelect={() => {
                setTheme(resolvedTheme === "dark" ? "light" : "dark");
              }}
            >
              Toggle dark mode
            </MenuItem>

            <MenuSeparator />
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

      {shortcutsOpen && (
        <KeyboardShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      )}
    </header>
  );
}

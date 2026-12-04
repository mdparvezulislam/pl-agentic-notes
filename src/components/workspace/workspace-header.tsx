"use client";

import { useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  ArrowLeft01Icon,
  Cursor01Icon,
  FileAttachmentIcon,
  HandGripIcon,
  Image01Icon,
  Mic01Icon,
  Note01Icon,
  PanelLeftIcon,
  Share08Icon,
  ShapesIcon,
  SparklesIcon,
  TextIcon,
  ZoomInAreaIcon,
  ZoomOutAreaIcon,
} from "@hugeicons/core-free-icons";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { useNotebookDoc, type ShapeKind } from "@/store/use-notebook-doc";

interface WorkspaceHeaderProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  voiceOpen: boolean;
  onToggleVoice: () => void;
  onOpenShareExport: () => void;
  onRenameNotebook: (title: string) => Promise<void>;
  onAddPage: () => Promise<void>;
  onUploadMedia: (file: File, kind: "image" | "file") => Promise<void>;
  onInsertBlock: (
    kind: "table" | "link" | "code" | "equation" | "bullet" | "ordered" | "checklist",
    url?: string,
  ) => Promise<void>;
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
}: WorkspaceHeaderProps) {
  const {
    notebookTitle,
    activeTool,
    setActiveTool,
    shapeKind,
    setShapeKind,
    zoom,
    setZoom,
    saveStatus,
    aiDrawerOpen,
    setAiDrawerOpen,
  } = useNotebookDoc();

  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(notebookTitle);
  const [shapeMenuOpen, setShapeMenuOpen] = useState(false);
  const [insertMenuOpen, setInsertMenuOpen] = useState(false);
  const [linkPromptOpen, setLinkPromptOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");

  async function submitTitle() {
    setEditingTitle(false);
    if (draftTitle.trim() && draftTitle.trim() !== notebookTitle) {
      await onRenameNotebook(draftTitle.trim());
    }
  }

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-line bg-surface/95 px-3 backdrop-blur-sm">
      {/* Left */}
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
        <Link
          href="/dashboard"
          aria-label="Back to Dashboard"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep"
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} size={18} />
        </Link>
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Toggle pages sidebar"
          aria-pressed={sidebarOpen}
          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] hover:bg-paper-deep ${
            sidebarOpen ? "bg-paper-deep text-ink" : "text-ink-soft"
          }`}
        >
          <HugeiconsIcon icon={PanelLeftIcon} size={18} />
        </button>

        {editingTitle ? (
          <input
            type="text"
            autoFocus
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            onBlur={submitTitle}
            onKeyDown={(e) => e.key === "Enter" && submitTitle()}
            className="h-8 w-40 rounded-[var(--radius-sm)] border border-accent bg-paper px-2 text-sm font-semibold text-ink focus:outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              setDraftTitle(notebookTitle);
              setEditingTitle(true);
            }}
            className="max-w-[140px] truncate rounded-[var(--radius-sm)] px-1.5 py-1 text-sm font-semibold text-ink hover:bg-paper-deep sm:max-w-[200px]"
          >
            {notebookTitle}
          </button>
        )}

        <span className="hidden text-xs text-muted md:inline">
          {saveStatus === "saving"
            ? "Saving…"
            : saveStatus === "error"
              ? "Save failed"
              : "Saved"}
        </span>
      </div>

      {/* Center Tools */}
      <div className="flex items-center gap-1 overflow-x-auto rounded-[var(--radius-md)] border border-line bg-paper px-1.5 py-1">
        <button
          type="button"
          onClick={() => setActiveTool("select")}
          title="Select (V)"
          aria-label="Select tool (V)"
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] ${
            activeTool === "select" ? "bg-accent text-white" : "text-ink-soft hover:bg-paper-deep"
          }`}
        >
          <HugeiconsIcon icon={Cursor01Icon} size={17} />
        </button>

        <button
          type="button"
          onClick={() => setActiveTool("hand")}
          title="Hand / Pan (H)"
          aria-label="Hand pan tool (H)"
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] ${
            activeTool === "hand" ? "bg-accent text-white" : "text-ink-soft hover:bg-paper-deep"
          }`}
        >
          <HugeiconsIcon icon={HandGripIcon} size={17} />
        </button>

        <button
          type="button"
          onClick={() => setActiveTool("ai_cursor")}
          title="AI Cursor"
          aria-label="AI Cursor tool"
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] ${
            activeTool === "ai_cursor" ? "bg-ai text-white" : "text-ai hover:bg-ai-tint"
          }`}
        >
          <HugeiconsIcon icon={SparklesIcon} size={17} />
        </button>

        <div className="mx-0.5 h-5 w-px bg-line" />

        <button
          type="button"
          onClick={() => setActiveTool("text")}
          title="Text Box (T)"
          aria-label="Text box tool (T)"
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] ${
            activeTool === "text" ? "bg-accent text-white" : "text-ink-soft hover:bg-paper-deep"
          }`}
        >
          <HugeiconsIcon icon={TextIcon} size={17} />
        </button>

        <button
          type="button"
          onClick={() => setActiveTool("sticky")}
          title="Sticky Note (N)"
          aria-label="Sticky note tool (N)"
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] ${
            activeTool === "sticky" ? "bg-accent text-white" : "text-ink-soft hover:bg-paper-deep"
          }`}
        >
          <HugeiconsIcon icon={Note01Icon} size={17} />
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setActiveTool("shape");
              setShapeMenuOpen((p) => !p);
              setInsertMenuOpen(false);
            }}
            title="Shapes (S)"
            aria-label="Shapes tool (S)"
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] ${
              activeTool === "shape" ? "bg-accent text-white" : "text-ink-soft hover:bg-paper-deep"
            }`}
          >
            <HugeiconsIcon icon={ShapesIcon} size={17} />
          </button>

          {shapeMenuOpen && (
            <div className="absolute left-0 top-10 z-40 w-36 rounded-[var(--radius-md)] border border-line bg-surface p-1 shadow-lift">
              {(["rectangle", "ellipse", "line", "arrow"] as ShapeKind[]).map((sk) => (
                <button
                  key={sk}
                  type="button"
                  onClick={() => {
                    setShapeKind(sk);
                    setActiveTool("shape");
                    setShapeMenuOpen(false);
                  }}
                  className={`flex w-full items-center rounded-[var(--radius-sm)] px-2.5 py-1.5 text-left text-xs capitalize ${
                    shapeKind === sk ? "bg-accent-tint text-accent-ink font-medium" : "text-ink hover:bg-paper-deep"
                  }`}
                >
                  {sk}
                </button>
              ))}
            </div>
          )}
        </div>

        <label
          title="Upload Image"
          className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep"
        >
          <HugeiconsIcon icon={Image01Icon} size={17} />
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onUploadMedia(f, "image");
              e.target.value = "";
            }}
          />
        </label>

        <label
          title="Upload File"
          className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep"
        >
          <HugeiconsIcon icon={FileAttachmentIcon} size={17} />
          <input
            type="file"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onUploadMedia(f, "file");
              e.target.value = "";
            }}
          />
        </label>

        <button
          type="button"
          onClick={onToggleVoice}
          aria-pressed={voiceOpen}
          title="Voice Note (Bangla / English)"
          aria-label="Toggle Voice Note"
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] ${
            voiceOpen ? "bg-ai text-white" : "text-ink-soft hover:bg-paper-deep"
          }`}
        >
          <HugeiconsIcon icon={Mic01Icon} size={17} />
        </button>

        {/* Insert (+) Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setInsertMenuOpen((p) => !p);
              setShapeMenuOpen(false);
            }}
            title="Insert Block (+)"
            aria-label="Insert block menu"
            className="inline-flex h-8 items-center gap-1 rounded-[var(--radius-sm)] px-2 text-xs font-medium text-ink-soft hover:bg-paper-deep"
          >
            <HugeiconsIcon icon={Add01Icon} size={15} />
            <span className="hidden sm:inline">Insert</span>
          </button>

          {insertMenuOpen && (
            <div className="absolute right-0 top-10 z-40 w-48 rounded-[var(--radius-md)] border border-line bg-surface p-1.5 shadow-lift">
              {[
                { id: "table", label: "Table" },
                { id: "code", label: "Code Block" },
                { id: "equation", label: "Equation (KaTeX)" },
                { id: "bullet", label: "Bullet List" },
                { id: "ordered", label: "Ordered List" },
                { id: "checklist", label: "Checklist" },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setInsertMenuOpen(false);
                    void onInsertBlock(
                      item.id as "table" | "code" | "equation" | "bullet" | "ordered" | "checklist",
                    );
                  }}
                  className="flex w-full items-center rounded-[var(--radius-sm)] px-2.5 py-1.5 text-left text-xs text-ink hover:bg-paper-deep"
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setInsertMenuOpen(false);
                  setLinkPromptOpen(true);
                }}
                className="flex w-full items-center rounded-[var(--radius-sm)] px-2.5 py-1.5 text-left text-xs text-ink hover:bg-paper-deep"
              >
                Link / Video Card
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Right */}
      <div className="flex shrink-0 items-center gap-1.5">
        <div className="hidden items-center gap-0.5 rounded-[var(--radius-sm)] border border-line bg-paper px-1 py-0.5 md:flex">
          <button
            type="button"
            onClick={() => setZoom(zoom - 0.1)}
            aria-label="Zoom out"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep"
          >
            <HugeiconsIcon icon={ZoomOutAreaIcon} size={15} />
          </button>
          <span className="min-w-[40px] text-center text-xs font-medium text-ink">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom(zoom + 0.1)}
            aria-label="Zoom in"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep"
          >
            <HugeiconsIcon icon={ZoomInAreaIcon} size={15} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => void onAddPage()}
          className="hidden h-9 items-center gap-1 rounded-[var(--radius-md)] border border-line bg-surface px-2.5 text-xs font-medium text-ink hover:bg-paper-deep sm:inline-flex"
        >
          <HugeiconsIcon icon={Add01Icon} size={14} />
          <span>Page</span>
        </button>

        <button
          type="button"
          onClick={onOpenShareExport}
          aria-label="Share or Export notebook"
          className="hidden h-9 items-center gap-1 rounded-[var(--radius-md)] border border-line bg-surface px-2.5 text-xs font-medium text-ink hover:bg-paper-deep sm:inline-flex"
        >
          <HugeiconsIcon icon={Share08Icon} size={14} />
          <span>Share</span>
        </button>

        <button
          type="button"
          onClick={() => setAiDrawerOpen(!aiDrawerOpen)}
          aria-pressed={aiDrawerOpen}
          className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] bg-ai px-3 text-xs font-medium text-white hover:opacity-95"
        >
          <HugeiconsIcon icon={SparklesIcon} size={15} />
          <span className="hidden sm:inline">AI Agent</span>
        </button>

        <ThemeToggle />
      </div>

      {/* Inline Link URL Prompt Modal */}
      {linkPromptOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!linkUrl.trim()) return;
              setLinkPromptOpen(false);
              const u = linkUrl.trim();
              setLinkUrl("");
              await onInsertBlock("link", u);
            }}
            className="w-full max-w-md space-y-3 rounded-[var(--radius-lg)] border border-line bg-surface p-4 shadow-lift"
          >
            <h3 className="text-sm font-semibold text-ink">Insert Link or YouTube Video</h3>
            <input
              type="url"
              required
              autoFocus
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://youtube.com/watch?v=... or https://..."
              className="h-10 w-full rounded-[var(--radius-md)] border border-line-strong bg-paper px-3 text-sm text-ink focus:border-accent focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLinkPromptOpen(false)}
                className="h-9 rounded-[var(--radius-sm)] border border-line px-3 text-xs font-medium text-ink-soft"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 rounded-[var(--radius-sm)] bg-accent px-4 text-xs font-medium text-white"
              >
                Add Card
              </button>
            </div>
          </form>
        </div>
      )}
    </header>
  );
}

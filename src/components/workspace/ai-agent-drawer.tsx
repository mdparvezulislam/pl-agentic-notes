"use client";

import { useMemo, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  Cancel01Icon,
  FileAttachmentIcon,
  Loading03Icon,
  SentIcon,
  SparklesIcon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { buildPageSummary, getContextualSuggestions } from "@/lib/ai/context";
import { markdownToElements } from "@/lib/notebooks/element-factory";
import { placeElementsNonOverlapping } from "@/lib/notebooks/placement";
import { CloudBrowserViewer, type BrowserSessionView } from "@/components/ai/cloud-browser-viewer";
import { useNotebookDoc, type CanvasElement } from "@/store/use-notebook-doc";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

interface AttachedFile {
  name: string;
  mimeType: string;
  base64: string;
}

export function AiAgentDrawer() {
  const {
    notebookId,
    pages,
    activePageId,
    elementsByPage,
    aiDrawerOpen,
    setAiDrawerOpen,
    aiAttachedContext,
    setAiAttachedContext,
    previewElements,
    setPreviewElements,
  } = useNotebookDoc();

  const activePage = pages.find((p) => p.id === activePageId) ?? pages[0];
  const pageElements = useMemo(
    () => (activePage ? elementsByPage[activePage.id] ?? [] : []),
    [activePage, elementsByPage],
  );
  const suggestions = useMemo(() => getContextualSuggestions(pageElements), [pageElements]);

  const [mode, setMode] = useState<"chat" | "write">("write");
  const [provider, setProvider] = useState<"google" | "anthropic" | "openai">("google");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [attachment, setAttachment] = useState<AttachedFile | null>(null);
  const [browserView, setBrowserView] = useState<BrowserSessionView | null>(null);
  const [selectionPopover, setSelectionPopover] = useState<{
    text: string;
    x: number;
    y: number;
  } | null>(null);

  const listRef = useRef<HTMLDivElement | null>(null);

  if (!aiDrawerOpen || !activePage) return null;

  async function handleAttachFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("ফাইলের সাইজ সর্বোচ্চ ৫ মেগাবাইট হতে পারবে।");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(",")[1] ?? "";
      setAttachment({
        name: file.name,
        mimeType: file.type || "application/pdf",
        base64,
      });
      toast.success(`${file.name} attached`);
    };
    reader.readAsDataURL(file);
  }

  function addMarkdownAsPreview(markdown: string) {
    if (!activePage) return;
    const { placed, overflowed } = markdownToElements({
      markdown,
      pageId: activePage.id,
      existing: [...pageElements, ...previewElements],
      template: activePage.template,
    });
    if (placed.length > 0) {
      setPreviewElements([...previewElements, ...placed]);
    }
    if (overflowed.length > 0) {
      toast.info("কিছু কনটেন্ট পেজের নিচে চলে গেছে — নতুন পেজ যোগ করে Keep করুন।");
    }
  }

  function addDiagramAsPreview(spec: {
    title: string;
    nodes: { id: string; label: string; color?: string }[];
    edges: { from: string; to: string; label?: string }[];
  }) {
    if (!activePage) return;
    const positionedNodes = spec.nodes.map((n, idx) => ({
      id: n.id,
      label: n.label,
      color: n.color,
      x: 24 + (idx % 3) * 190,
      y: 44 + Math.floor(idx / 3) * 100,
      width: 150,
      height: 54,
    }));
    const rows = Math.max(1, Math.ceil(spec.nodes.length / 3));
    const diagramEl: CanvasElement = {
      id: crypto.randomUUID(),
      pageId: activePage.id,
      type: "diagram",
      x: 56,
      y: 56,
      width: 580,
      height: rows * 105 + 64,
      rotation: 0,
      zIndex: pageElements.length + previewElements.length + 1,
      content: {
        kind: "diagram",
        title: spec.title,
        nodes: positionedNodes,
        edges: spec.edges,
      },
      style: {},
      createdBy: "agent",
    };

    const { placed } = placeElementsNonOverlapping({
      existing: [...pageElements, ...previewElements],
      incoming: [diagramEl],
      template: activePage.template,
    });
    if (placed.length > 0) {
      setPreviewElements([...previewElements, ...placed]);
    }
  }

  async function sendPrompt(promptText: string) {
    if (!promptText.trim() || streaming || !activePage) return;

    const fullUserText = aiAttachedContext
      ? `[Selected Notebook Context]\n${aiAttachedContext}\n\n[Question]\n${promptText.trim()}`
      : promptText.trim();

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: promptText.trim(),
    };
    const assistantMsgId = crypto.randomUUID();
    const nextHistory = [...messages, userMsg];

    setMessages([...nextHistory, { id: assistantMsgId, role: "assistant", content: "" }]);
    setInput("");
    setAiAttachedContext(null);
    setStreaming(true);

    try {
      const freshSummary = buildPageSummary(pageElements);
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notebookId,
          pageId: activePage.id,
          mode,
          provider,
          pageSummary: freshSummary,
          messages: nextHistory.map((m, idx) => ({
            role: m.role,
            content: idx === nextHistory.length - 1 ? fullUserText : m.content,
          })),
          attachment: attachment ?? undefined,
        }),
      });

      if (!res.ok || !res.body) {
        const errData = (await res.json().catch(() => ({}))) as {
          error?: { messageBn?: string; message?: string };
        };
        throw new Error(errData.error?.messageBn ?? errData.error?.message ?? "Agent failed");
      }

      setAttachment(null);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as {
            type: string;
            delta?: string;
            toolName?: string;
            output?: {
              kind?: string;
              markdown?: string;
              sessionId?: string;
              liveViewUrl?: string;
              url?: string;
              needsTakeControl?: boolean;
              spec?: {
                title: string;
                nodes: { id: string; label: string; color?: string }[];
                edges: { from: string; to: string; label?: string }[];
              };
            };
            message?: string;
          };

          if (event.type === "text" && event.delta) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId ? { ...m, content: m.content + event.delta } : m,
              ),
            );
          } else if (event.type === "tool_result" && event.output) {
            if (event.output.kind === "notes" && event.output.markdown) {
              addMarkdownAsPreview(event.output.markdown);
            } else if (event.output.kind === "diagram" && event.output.spec) {
              addDiagramAsPreview(event.output.spec);
            } else if (
              event.output.kind === "browser" &&
              event.output.sessionId &&
              event.output.liveViewUrl
            ) {
              setBrowserView({
                sessionId: event.output.sessionId,
                liveViewUrl: event.output.liveViewUrl,
                targetUrl: event.output.url,
                needsTakeControl: event.output.needsTakeControl,
              });
            }
          } else if (event.type === "error") {
            toast.error(event.message ?? "AI Agent error");
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "AI Agent failed";
      toast.error(msg);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId && !m.content ? { ...m, content: `⚠️ ${msg}` } : m,
        ),
      );
    } finally {
      setStreaming(false);
    }
  }

  function handleReplyMouseUp(e: React.MouseEvent) {
    const sel = window.getSelection()?.toString().trim();
    if (!sel || sel.length < 3) {
      setSelectionPopover(null);
      return;
    }
    setSelectionPopover({ text: sel, x: e.clientX, y: e.clientY });
  }

  return (
    <aside className="flex h-full w-full flex-col border-l border-line bg-surface">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-line px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] bg-ai-tint text-ai">
            <HugeiconsIcon icon={SparklesIcon} size={16} />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-ink">AI Agent</h2>
            <p lang="bn" className="text-[11px] text-muted">
              নোট, ডায়াগ্রাম ও PDF অ্যাসিস্ট্যান্ট
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setAiDrawerOpen(false)}
          aria-label="Close AI Agent"
          className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep"
        >
          <HugeiconsIcon icon={Cancel01Icon} size={18} />
        </button>
      </div>

      {/* Mode & Model Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-line bg-paper/60 px-3 py-2">
        <div className="flex rounded-[var(--radius-sm)] border border-line bg-surface p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMode("chat")}
            className={`rounded-[4px] px-2 py-1 font-medium ${
              mode === "chat" ? "bg-ai text-white" : "text-ink-soft"
            }`}
          >
            Reply in chat
          </button>
          <button
            type="button"
            onClick={() => setMode("write")}
            className={`rounded-[4px] px-2 py-1 font-medium ${
              mode === "write" ? "bg-ai text-white" : "text-ink-soft"
            }`}
          >
            Write to notebook
          </button>
        </div>

        <select
          value={provider}
          onChange={(e) => setProvider(e.target.value as "google" | "anthropic" | "openai")}
          aria-label="AI Model Provider"
          className="h-7 rounded-[var(--radius-sm)] border border-line bg-surface px-1.5 text-xs text-ink"
        >
          <option value="google">Gemini Flash</option>
          <option value="anthropic">Claude Haiku</option>
          <option value="openai">GPT-4o Mini</option>
        </select>
      </div>

      {/* Messages */}
      <div
        ref={listRef}
        onMouseUp={handleReplyMouseUp}
        className="flex-1 space-y-3 overflow-y-auto p-3.5"
      >
        {messages.length === 0 && (
          <div className="space-y-3 pt-2">
            <p lang="bn" className="text-xs text-ink-soft">
              যেকোনো টপিক লিখুন অথবা নিচের সাজেশন থেকে শুরু করুন:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => void sendPrompt(chip.prompt)}
                  className="rounded-full border border-ai/30 bg-ai-tint/60 px-3 py-1.5 text-xs font-medium text-ai hover:bg-ai-tint"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) => (
          <div
            key={m.id}
            className={`rounded-[var(--radius-md)] p-3 text-sm ${
              m.role === "user"
                ? "ml-6 bg-accent-tint/60 text-ink"
                : "mr-2 border border-line bg-paper text-ink"
            }`}
          >
            <div className="whitespace-pre-wrap leading-relaxed">
              {m.content || (streaming ? "Thinking..." : "")}
            </div>
            {m.role === "assistant" && m.content && !streaming && (
              <div className="mt-2 flex items-center gap-2 border-t border-line pt-2">
                <button
                  type="button"
                  onClick={() => addMarkdownAsPreview(m.content)}
                  className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-ai-tint px-2 py-1 text-[11px] font-medium text-ai hover:opacity-90"
                >
                  <HugeiconsIcon icon={Add01Icon} size={12} />
                  <span>Add to notebook</span>
                </button>
              </div>
            )}
          </div>
        ))}

        {browserView && (
          <CloudBrowserViewer session={browserView} onClose={() => setBrowserView(null)} />
        )}
      </div>

      {/* Text Selection Popover */}
      {selectionPopover && (
        <div
          style={{ left: Math.max(16, selectionPopover.x - 120), top: Math.max(16, selectionPopover.y - 44) }}
          className="fixed z-50 flex items-center gap-1 rounded-[var(--radius-md)] border border-line bg-surface p-1 shadow-lift"
        >
          <button
            type="button"
            onClick={() => {
              addMarkdownAsPreview(selectionPopover.text);
              setSelectionPopover(null);
            }}
            className="rounded-[var(--radius-sm)] px-2 py-1 text-xs font-medium text-ink hover:bg-paper-deep"
          >
            Add selection
          </button>
          <button
            type="button"
            onClick={() => {
              const stickyEl: CanvasElement = {
                id: crypto.randomUUID(),
                pageId: activePage.id,
                type: "sticky",
                x: 56,
                y: 56,
                width: 240,
                height: 160,
                rotation: 0,
                zIndex: pageElements.length + previewElements.length + 1,
                content: { kind: "sticky", text: selectionPopover.text, lang: "bn" },
                style: { stickyColor: "yellow" },
                createdBy: "agent",
              };
              const { placed } = placeElementsNonOverlapping({
                existing: [...pageElements, ...previewElements],
                incoming: [stickyEl],
                template: activePage.template,
              });
              if (placed.length > 0) setPreviewElements([...previewElements, ...placed]);
              setSelectionPopover(null);
            }}
            className="rounded-[var(--radius-sm)] px-2 py-1 text-xs font-medium text-ink hover:bg-paper-deep"
          >
            Add as sticky
          </button>
          <button
            type="button"
            onClick={() => {
              setInput(`Explain more about: "${selectionPopover.text.slice(0, 120)}"`);
              setSelectionPopover(null);
            }}
            className="rounded-[var(--radius-sm)] px-2 py-1 text-xs font-medium text-ai hover:bg-ai-tint"
          >
            Ask follow-up
          </button>
        </div>
      )}

      {/* Attachments & Context Chips */}
      {(attachment || aiAttachedContext) && (
        <div className="flex flex-wrap gap-1.5 border-t border-line bg-paper/50 px-3 py-1.5">
          {attachment && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-ai-tint px-2.5 py-0.5 text-xs font-medium text-ai">
              <span>{attachment.name}</span>
              <button
                type="button"
                aria-label="Remove attachment"
                onClick={() => setAttachment(null)}
              >
                ×
              </button>
            </span>
          )}
          {aiAttachedContext && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-tint px-2.5 py-0.5 text-xs font-medium text-accent-ink">
              <span>Selected element attached</span>
              <button
                type="button"
                aria-label="Remove attached context"
                onClick={() => setAiAttachedContext(null)}
              >
                ×
              </button>
            </span>
          )}
        </div>
      )}

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendPrompt(input);
        }}
        className="flex items-end gap-2 border-t border-line p-3"
      >
        <label
          title="Upload PDF or Doc (max 5 MB)"
          className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius-md)] border border-line bg-paper text-ink-soft hover:bg-paper-deep"
        >
          <HugeiconsIcon icon={FileAttachmentIcon} size={18} />
          <input
            type="file"
            accept=".pdf,.txt,.md,.doc,.docx,application/pdf,text/plain,text/markdown"
            className="sr-only"
            onChange={handleAttachFile}
          />
        </label>

        <textarea
          rows={2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void sendPrompt(input);
            }
          }}
          placeholder="Ask AI or describe notes to write..."
          className="flex-1 resize-none rounded-[var(--radius-md)] border border-line-strong bg-paper px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-ai focus:outline-none"
        />

        <button
          type="submit"
          disabled={streaming || !input.trim()}
          aria-label="Send message"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-ai text-white hover:opacity-95 disabled:opacity-50"
        >
          {streaming ? (
            <HugeiconsIcon icon={Loading03Icon} size={18} className="animate-spin" />
          ) : (
            <HugeiconsIcon icon={SentIcon} size={18} />
          )}
        </button>
      </form>
    </aside>
  );
}

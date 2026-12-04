"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  Calendar03Icon,
  Cancel01Icon,
  Loading03Icon,
  Notebook01Icon,
  Send01Icon,
  SparklesIcon,
  StopIcon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { useDialog } from "@/components/dashboard/use-dialog";
import {
  ScheduleFormCard,
  type NotebookOption,
  type ScheduleDraft,
  type ScheduledTaskSummary,
} from "@/components/dashboard/schedule-form-card";

type ToolPayload =
  | {
      kind: "created_notebook";
      notebook: { id: string; title: string; category: string };
    }
  | {
      kind: "schedule_proposal";
      proposal: ScheduleDraft;
      nextRunAt: string | null;
    }
  | {
      kind: "notebook_list";
      notebooks: Array<{ id: string; title: string; category: string; pageCount: number }>;
    }
  | { kind: "unknown"; toolName: string };

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  tools: ToolPayload[];
  error: string | null;
  createdTasks: ScheduledTaskSummary[];
}

interface DashboardAgentDrawerProps {
  open: boolean;
  onClose: () => void;
  notebooks: NotebookOption[];
  onNotebooksChanged: () => void;
  onScheduleCreated: (task: ScheduledTaskSummary) => void;
  onLimitReached: (code: string) => void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function parseToolPayload(toolName: string, output: unknown): ToolPayload | null {
  if (!isRecord(output)) return null;

  if (toolName === "create_notebook") {
    const notebook = output.notebook;
    if (!isRecord(notebook)) return null;
    const id = asString(notebook.id);
    const title = asString(notebook.title);
    if (!id || !title) return null;
    return {
      kind: "created_notebook",
      notebook: { id, title, category: asString(notebook.category) ?? "study" },
    };
  }

  if (toolName === "list_notebooks") {
    const rows = output.notebooks;
    if (!Array.isArray(rows)) return null;
    const notebooks = rows.flatMap((row) => {
      if (!isRecord(row)) return [];
      const id = asString(row.id);
      const title = asString(row.title);
      if (!id || !title) return [];
      return [
        {
          id,
          title,
          category: asString(row.category) ?? "study",
          pageCount: typeof row.pageCount === "number" ? row.pageCount : 0,
        },
      ];
    });
    return { kind: "notebook_list", notebooks };
  }

  if (toolName === "propose_schedule") {
    const proposal = output.proposal;
    if (!isRecord(proposal)) return null;
    const title = asString(proposal.title);
    const prompt = asString(proposal.prompt);
    const cron = asString(proposal.cron);
    const timezone = asString(proposal.timezone) ?? "Asia/Dhaka";
    if (!title || !prompt || !cron) return null;
    const rawLanguage = asString(proposal.language);
    const language: ScheduleDraft["language"] =
      rawLanguage === "bn" || rawLanguage === "en" ? rawLanguage : "mixed";
    return {
      kind: "schedule_proposal",
      proposal: {
        title,
        prompt,
        cron,
        timezone,
        language,
        createNewNotebook: proposal.createNewNotebook !== false,
        targetNotebookId: asString(proposal.targetNotebookId),
        browserEnabled: proposal.browserEnabled !== false,
      },
      nextRunAt: asString(output.nextRunAt),
    };
  }

  return { kind: "unknown", toolName };
}

let messageCounter = 0;
function nextMessageId(prefix: string): string {
  messageCounter += 1;
  return `${prefix}-${messageCounter}-${Date.now()}`;
}

const SUGGESTIONS = [
  "Create a notebook for HSC Physics 1st paper",
  "Schedule a daily AI news digest at 8 am",
  "Show my notebooks",
];

/** Streaming dashboard chat that can create notebooks and propose schedules. */
export function DashboardAgentDrawer({
  open,
  onClose,
  notebooks,
  onNotebooksChanged,
  onScheduleCreated,
  onLimitReached,
}: DashboardAgentDrawerProps) {
  const panelRef = useDialog(open, onClose);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = useCallback(() => {
    const container = scrollRef.current;
    if (container) container.scrollTop = container.scrollHeight;
  }, []);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
      scrollToBottom();
    }, 40);
    return () => {
      window.clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [open, scrollToBottom]);

  useEffect(() => {
    if (open) scrollToBottom();
  }, [messages, open, scrollToBottom]);

  async function sendMessage(content: string) {
    const trimmed = content.trim();
    if (!trimmed || sending) return;

    const userMessage: ChatMessage = {
      id: nextMessageId("user"),
      role: "user",
      text: trimmed,
      tools: [],
      error: null,
      createdTasks: [],
    };
    const assistantId = nextMessageId("assistant");
    const history = [...messages, userMessage]
      .filter((message) => message.role === "user" || message.text.trim().length > 0)
      .slice(-20)
      .map((message) => ({ role: message.role, content: message.text || "…" }));

    setMessages((previous) => [
      ...previous,
      userMessage,
      {
        id: assistantId,
        role: "assistant",
        text: "",
        tools: [],
        error: null,
        createdTasks: [],
      },
    ]);
    setInput("");
    setSending(true);

    const controller = new AbortController();
    abortRef.current = controller;
    let createdNotebook = false;

    try {
      const response = await fetch("/api/dashboard-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const data: unknown = await response.json().catch(() => null);
        let message = "এজেন্টে সংযোগ করা যায়নি।";
        if (isRecord(data) && isRecord(data.error)) {
          const error = data.error;
          if (error.code === "QUOTA_EXCEEDED" || error.code === "AI_PAGE_LIMIT") {
            onLimitReached(String(error.code));
          }
          message =
            asString(error.messageBn) ?? asString(error.message) ?? message;
        }
        setMessages((previous) =>
          previous.map((item) =>
            item.id === assistantId ? { ...item, error: message } : item,
          ),
        );
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        setMessages((previous) =>
          previous.map((item) =>
            item.id === assistantId
              ? { ...item, error: "স্ট্রিম শুরু করা যায়নি।" }
              : item,
          ),
        );
        return;
      }

      const decoder = new TextDecoder();
      let buffer = "";

      const applyDelta = (delta: string) => {
        setMessages((previous) =>
          previous.map((item) =>
            item.id === assistantId ? { ...item, text: item.text + delta } : item,
          ),
        );
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const trimmedLine = line.trim();
          if (!trimmedLine) continue;
          let event: unknown;
          try {
            event = JSON.parse(trimmedLine);
          } catch {
            continue;
          }
          if (!isRecord(event)) continue;

          if (event.type === "text" && typeof event.delta === "string") {
            applyDelta(event.delta);
            continue;
          }
          if (event.type === "tool" && typeof event.toolName === "string") {
            const payload = parseToolPayload(event.toolName, event.output);
            if (payload?.kind === "created_notebook") createdNotebook = true;
            if (payload) {
              setMessages((previous) =>
                previous.map((item) =>
                  item.id === assistantId
                    ? { ...item, tools: [...item.tools, payload] }
                    : item,
                ),
              );
            }
            continue;
          }
          if (event.type === "error" && typeof event.message === "string") {
            const message = event.message;
            setMessages((previous) =>
              previous.map((item) =>
                item.id === assistantId ? { ...item, error: message } : item,
              ),
            );
          }
        }
      }
    } catch (err) {
      const aborted = err instanceof DOMException && err.name === "AbortError";
      setMessages((previous) =>
        previous.map((item) =>
          item.id === assistantId
            ? { ...item, error: aborted ? "Stopped." : "নেটওয়ার্ক সমস্যা হয়েছে।" }
            : item,
        ),
      );
    } finally {
      abortRef.current = null;
      setSending(false);
      if (createdNotebook) onNotebooksChanged();
    }
  }

  function handleStop() {
    abortRef.current?.abort();
    abortRef.current = null;
    setSending(false);
  }

  function handleCreatedSchedule(messageId: string, task: ScheduledTaskSummary) {
    setMessages((previous) =>
      previous.map((item) =>
        item.id === messageId
          ? { ...item, createdTasks: [...item.createdTasks, task] }
          : item,
      ),
    );
    onScheduleCreated(task);
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="Close AI agent"
        onClick={onClose}
        className="absolute inset-0 bg-black/40"
        tabIndex={-1}
      />
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Dashboard AI agent"
        className="relative flex h-full w-[380px] max-w-[90vw] flex-col border-l border-line bg-surface text-ink shadow-lift motion-safe:animate-[slideIn_180ms_ease-out]"
      >
        <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-ai-tint text-ai">
              <HugeiconsIcon icon={SparklesIcon} size={17} />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-ink">AI Agent</h2>
              <p lang="bn" className="text-[11px] leading-relaxed text-muted">
                নোটবুক তৈরি করুন বা অটোমেটেড রিসার্চ শিডিউল করুন
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI agent"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep focus-visible:outline-2 focus-visible:outline-accent"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={18} />
          </button>
        </header>

        <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-3.5 py-4">
          {messages.length === 0 ? (
            <div className="space-y-3">
              <div className="rounded-[var(--radius-md)] border border-ai/30 bg-ai-tint/40 p-3 text-xs leading-relaxed text-ink-soft">
                <p className="font-semibold text-ai">How can I help?</p>
                <p lang="bn" className="mt-1">
                  উদাহরণ: “HSC পদার্থবিজ্ঞানের জন্য একটি নোটবুক খুলে দাও” অথবা “প্রতিদিন সকাল ৮টায় AI
                  নিউজ ডাইজেস্টের শিডিউল বানাও”।
                </p>
              </div>
              <div className="space-y-1.5">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => void sendMessage(suggestion)}
                    className="flex w-full items-center justify-between gap-2 rounded-[var(--radius-md)] border border-line bg-paper px-3 py-2 text-left text-xs text-ink transition-colors hover:bg-paper-deep"
                  >
                    <span>{suggestion}</span>
                    <HugeiconsIcon icon={ArrowRight01Icon} size={14} className="shrink-0 text-muted" />
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {messages.map((message) =>
            message.role === "user" ? (
              <div key={message.id} className="flex justify-end">
                <p className="max-w-[85%] rounded-[var(--radius-md)] rounded-br-sm bg-accent px-3 py-2 text-sm text-white">
                  {message.text}
                </p>
              </div>
            ) : (
              <div key={message.id} className="space-y-2" aria-live="polite">
                {message.text ? (
                  <p className="whitespace-pre-wrap break-words rounded-[var(--radius-md)] rounded-bl-sm bg-paper px-3 py-2 text-sm leading-relaxed text-ink">
                    {message.text}
                  </p>
                ) : sending ? (
                  <p className="flex items-center gap-1.5 text-xs text-muted">
                    <HugeiconsIcon icon={Loading03Icon} size={13} className="animate-spin" />
                    Thinking…
                  </p>
                ) : null}

                {message.tools.map((tool, index) => {
                  const toolKey = `${message.id}-tool-${index}`;
                  if (tool.kind === "created_notebook") {
                    return (
                      <div
                        key={toolKey}
                        className="rounded-[var(--radius-md)] border border-success/30 bg-success/10 p-3"
                      >
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-success">
                          <HugeiconsIcon icon={Notebook01Icon} size={14} />
                          Notebook created
                        </p>
                        <p className="mt-1 text-sm font-medium text-ink">{tool.notebook.title}</p>
                        <Link
                          href={`/notebook/${tool.notebook.id}`}
                          className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                        >
                          Open notebook
                          <HugeiconsIcon icon={ArrowRight01Icon} size={13} />
                        </Link>
                      </div>
                    );
                  }

                  if (tool.kind === "notebook_list") {
                    return (
                      <div
                        key={toolKey}
                        className="rounded-[var(--radius-md)] border border-line bg-paper p-2.5"
                      >
                        <p className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-soft">
                          <HugeiconsIcon icon={Notebook01Icon} size={13} />
                          Your notebooks ({tool.notebooks.length})
                        </p>
                        <ul className="mt-1.5 space-y-1">
                          {tool.notebooks.map((notebook) => (
                            <li key={notebook.id} className="flex items-center justify-between gap-2 text-xs">
                              <Link
                                href={`/notebook/${notebook.id}`}
                                className="truncate text-ink hover:underline"
                              >
                                {notebook.title}
                              </Link>
                              <span className="shrink-0 text-[10px] capitalize text-muted">
                                {notebook.category}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  }

                  if (tool.kind === "schedule_proposal") {
                    if (dismissed.has(toolKey)) return null;
                    return (
                      <div key={toolKey} className="rounded-[var(--radius-md)] border border-ai/40 bg-ai-tint/20 p-3">
                        <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-ai">
                          <HugeiconsIcon icon={Calendar03Icon} size={14} />
                          Proposed schedule — confirm to activate
                        </p>
                        <ScheduleFormCard
                          compact
                          initial={tool.proposal}
                          notebooks={notebooks}
                          onCreated={(task) => handleCreatedSchedule(message.id, task)}
                          onCancel={() =>
                            setDismissed((previous) => new Set(previous).add(toolKey))
                          }
                          onLimit={onLimitReached}
                        />
                      </div>
                    );
                  }

                  return (
                    <p key={toolKey} className="text-[11px] text-muted">
                      Tool: {tool.toolName}
                    </p>
                  );
                })}

                {message.createdTasks.map((task) => (
                  <div
                    key={task.id}
                    className="rounded-[var(--radius-md)] border border-success/30 bg-success/10 p-2.5 text-xs text-ink"
                  >
                    <p className="flex items-center gap-1.5 font-semibold text-success">
                      <HugeiconsIcon icon={Calendar03Icon} size={13} />
                      Schedule created
                    </p>
                    <p className="mt-0.5 font-medium">{task.title}</p>
                  </div>
                ))}

                {message.error ? (
                  <p
                    role="alert"
                    className="rounded-[var(--radius-md)] border border-danger/30 bg-danger/10 p-2.5 text-xs text-danger"
                  >
                    {message.error}
                  </p>
                ) : null}
              </div>
            ),
          )}
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void sendMessage(input);
          }}
          className="border-t border-line p-3"
        >
          <label htmlFor="dashboard-agent-input" className="sr-only">
            Message the dashboard AI agent
          </label>
          <div className="flex items-end gap-2">
            <textarea
              ref={inputRef}
              id="dashboard-agent-input"
              rows={2}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void sendMessage(input);
                }
              }}
              placeholder="Ask the agent… / এজেন্টকে বলুন…"
              disabled={sending}
              className="max-h-28 min-h-[44px] flex-1 resize-none rounded-[var(--radius-md)] border border-line-strong bg-paper px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-ai focus:outline-none disabled:opacity-60"
            />
            {sending ? (
              <button
                type="button"
                onClick={handleStop}
                className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-danger text-white"
                aria-label="Stop generating"
              >
                <HugeiconsIcon icon={StopIcon} size={17} />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-ai text-white disabled:opacity-40"
                aria-label="Send message"
              >
                <HugeiconsIcon icon={Send01Icon} size={17} />
              </button>
            )}
          </div>
          <p className="mt-1.5 text-[10px] text-muted">
            Enter to send · Shift+Enter for a new line · Uses one AI action per message.
          </p>
        </form>
      </aside>
    </div>
  );
}

/** Small helper for pages that only need a toast when the agent is limited. */
export function notifyAgentLimit(code: string) {
  toast.warning(
    code === "AI_PAGE_LIMIT"
      ? "AI page limit reached — upgrade for more AI-generated pages."
      : "Plan limit reached — upgrade or connect your own backend.",
  );
}

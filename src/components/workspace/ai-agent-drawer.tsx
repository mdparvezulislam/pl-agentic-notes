"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  Cancel01Icon,
  File02Icon,
  FileAttachmentIcon,
  Loading03Icon,
  Mic01Icon,
  RefreshIcon,
  SentIcon,
  SparklesIcon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import {
  buildPageSummary,
  getContextualSuggestions,
  type SuggestionChip,
} from "@/lib/ai/context";
import {
  INSERT_LAYOUT_PRESETS,
  type InsertLayoutPreset,
} from "@/lib/notebooks/insert-layouts";
import {
  buildGuidedSuperPrompt,
  fillDemoGuidedValues,
  getInitialGuidedValues,
  getLayoutGuide,
  type GuidedUserProfile,
} from "@/lib/notebooks/layout-guides";
import { markdownToElements } from "@/lib/notebooks/element-factory";
import {
  deduplicateCanvasElements,
  placeElementsNonOverlapping,
} from "@/lib/notebooks/placement";
import {
  CloudBrowserViewer,
  type BrowserSessionView,
  type BrowserViewerStatus,
} from "@/components/ai/cloud-browser-viewer";
import { useNotebookDoc, type CanvasElement } from "@/store/use-notebook-doc";
import { useLiveSpeech } from "@/components/workspace/use-live-speech";

type AgentMode = "chat" | "write" | "browser";
type AssistantCallStatus = "idle" | "streaming" | "done";

interface Citation {
  documentId?: string;
  title: string;
  page: number;
  snippet?: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  status?: AssistantCallStatus;
  wroteToPage?: boolean;
  caseStoryMarkdown?: string;
  caseStoryTitle?: string;
  presentationDeck?: {
    title: string;
    slideCount: number;
    pptxBase64: string;
    htmlDeck: string;
    notesMarkdown: string;
  };
}

interface AttachedDocument {
  id: string;
  assetId: string;
  title: string;
  status: string;
  pageCount: number;
  totalPages: number;
  error?: string;
}

interface PreviewInfo {
  runId: string;
  count: number;
  pageIds: string[];
}

interface SelectionPopoverState {
  text: string;
  x: number;
  y: number;
}

/** CanvasElement plus the run id the server stamped on the DB row. */
type PreviewCanvasElement = CanvasElement & { agentRunId?: string };

interface AgentStreamEvent {
  type: string;
  delta?: string;
  runId?: string;
  status?: string;
  toolName?: string;
  message?: string;
  messageBn?: string;
  citations?: Citation[];
  documents?: { id: string; title: string; pageCount: number }[];
  sessionId?: string;
  liveViewUrl?: string;
  needsTakeControl?: boolean;
  goal?: string;
  url?: string;
  page?: {
    id: string;
    notebookId: string;
    pageNumber: number;
    template: string;
    version: number;
  };
  elements?: (CanvasElement & { agentRunId?: string | null })[];
  element?: CanvasElement & { agentRunId?: string | null };
  pageIds?: string[];
  output?: {
    kind?: string;
    sessionId?: string;
    liveViewUrl?: string;
    status?: string;
    needsTakeControl?: boolean;
    runId?: string;
    url?: string;
    excerpt?: string;
  };
}

const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;

type TemplateTabKey = "career" | "office" | "study" | "plan" | "all";

const TEMPLATE_CATEGORY_TABS: Array<{
  key: TemplateTabKey;
  label: string;
  categories?: InsertLayoutPreset["category"][];
}> = [
  { key: "career", label: "Career", categories: ["Career"] },
  { key: "office", label: "Office & Biz", categories: ["Office", "Business"] },
  { key: "study", label: "Study", categories: ["Study", "Teacher"] },
  { key: "plan", label: "Plan & Dev", categories: ["Planning", "Analysis", "Tech", "Daily"] },
  { key: "all", label: "All" },
];

/**
 * The workspace unmounts the drawer when it closes, so the conversation and the
 * attached document ids live in a module-level cache keyed by notebook. That is
 * what keeps follow-up questions (and the PDF chips) working after close/open.
 */
interface ConversationSnapshot {
  messages: ChatMessage[];
  documents: AttachedDocument[];
}
const conversationCache = new Map<string, ConversationSnapshot>();

const ALLOWED_DOCUMENT_EXTENSIONS = /\.(pdf|txt|md|markdown|doc|docx)$/i;
const ALLOWED_DOCUMENT_MIMES =
  /^(application\/pdf|text\/plain|text\/markdown|text\/x-markdown|application\/msword|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document)$/;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isExtracting(status: string): boolean {
  return status === "extracting" || status === "uploaded";
}

function statusLabel(document: AttachedDocument): string {
  if (isExtracting(document.status)) {
    const page = Math.max(1, document.pageCount || 1);
    const total = document.totalPages > 0 ? document.totalPages : "…";
    return `Reading PDF… p.${page}/${total}`;
  }
  if (document.status === "ready") {
    return `${document.pageCount} page${document.pageCount === 1 ? "" : "s"}`;
  }
  if (document.status === "needs_ocr") return "Scanned PDF — no text layer";
  if (document.status === "unsupported") return "Unsupported file";
  if (document.status === "failed") return "Extraction failed";
  return document.status;
}

export function AiAgentDrawer({ userProfile = null }: { userProfile?: GuidedUserProfile | null } = {}) {
  const {
    notebookId,
    notebookTitle,
    pages,
    activePageId,
    elementsByPage,
    aiDrawerOpen,
    setAiDrawerOpen,
    aiAttachedContext,
    setAiAttachedContext,
    commitPreview,
    discardPreview,
  } = useNotebookDoc();

  const activePage = pages.find((page) => page.id === activePageId) ?? pages[0];
  const pageElements = useMemo(
    () => (activePage ? elementsByPage[activePage.id] ?? [] : []),
    [activePage, elementsByPage],
  );

  const initialSnapshot = notebookId ? conversationCache.get(notebookId) : undefined;

  const [mode, setMode] = useState<AgentMode>("write");
  const [messages, setMessages] = useState<ChatMessage[]>(() => initialSnapshot?.messages ?? []);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [streamElapsedSec, setStreamElapsedSec] = useState(0);
  const [streamStage, setStreamStage] = useState<"thinking" | "tool">("thinking");
  const clientTimedOutRef = useRef(false);
  const [documents, setDocuments] = useState<AttachedDocument[]>(
    () => initialSnapshot?.documents ?? [],
  );
  const [uploading, setUploading] = useState(false);
  const [browserView, setBrowserView] = useState<BrowserSessionView | null>(null);
  const [previewInfo, setPreviewInfo] = useState<PreviewInfo | null>(null);
  const [selectionPopover, setSelectionPopover] = useState<SelectionPopoverState | null>(null);
  const [aiSuggestions, setAiSuggestions] = useState<SuggestionChip[] | null>(null);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [showAllSuggestions, setShowAllSuggestions] = useState(false);
  const [templateTab, setTemplateTab] = useState<TemplateTabKey>("career");
  const [templateQuery, setTemplateQuery] = useState("");
  const [guidedLayoutId, setGuidedLayoutId] = useState<string | null>(null);
  const [guidedValues, setGuidedValues] = useState<Record<string, string>>({});
  const [speechFieldKey, setSpeechFieldKey] = useState<string | null>(null);
  const speechTargetRef = useRef<string | null>(null);

  const aiSpeech = useLiveSpeech({
    lang: "bn-BD",
    onFinalText: (spoken) => {
      const targetKey = speechTargetRef.current;
      if (targetKey) {
        setGuidedValues((prev) => {
          const existing = prev[targetKey]?.trim() ?? "";
          return { ...prev, [targetKey]: existing ? `${existing} ${spoken}` : spoken };
        });
      } else {
        setInput((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken));
      }
    },
    onError: (msg) => toast.error(msg),
  });

  const toggleSpeechFor = useCallback(
    (targetKey: string | null) => {
      if (aiSpeech.listening && speechTargetRef.current === targetKey) {
        aiSpeech.stop();
        speechTargetRef.current = null;
        setSpeechFieldKey(null);
        return;
      }
      if (aiSpeech.listening) {
        aiSpeech.stop();
      }
      speechTargetRef.current = targetKey;
      setSpeechFieldKey(targetKey);
      aiSpeech.start();
    },
    [aiSpeech],
  );

  const listRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const uncommittedRunRef = useRef<{ runId: string; ids: string[] } | null>(null);

  const readyDocuments = documents.filter((doc) => doc.status === "ready");

  const suggestions = useMemo(
    () =>
      getContextualSuggestions(pageElements, {
        notebookTitle,
        mode,
        hasDocuments: documents.length > 0,
      }),
    [documents.length, mode, notebookTitle, pageElements],
  );

  const activeSuggestions = aiSuggestions ?? suggestions;
  const categorizedPresets = useMemo(() => {
    const q = templateQuery.trim().toLowerCase();
    if (q) {
      return INSERT_LAYOUT_PRESETS.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.nameBn.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.badge.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q),
      );
    }
    const activeTab = TEMPLATE_CATEGORY_TABS.find((t) => t.key === templateTab);
    if (!activeTab?.categories) return INSERT_LAYOUT_PRESETS;
    const allowed = new Set(activeTab.categories);
    return INSERT_LAYOUT_PRESETS.filter((p) => allowed.has(p.category));
  }, [templateQuery, templateTab]);

  const activeGuide = useMemo(
    () => (guidedLayoutId ? getLayoutGuide(guidedLayoutId) ?? null : null),
    [guidedLayoutId],
  );
  const activePreset = useMemo(
    () => (guidedLayoutId ? INSERT_LAYOUT_PRESETS.find((p) => p.id === guidedLayoutId) ?? null : null),
    [guidedLayoutId],
  );

  const openGuidedTemplate = useCallback(
    (layoutId: string) => {
      const guide = getLayoutGuide(layoutId);
      if (!guide) return;
      if (mode === "chat") setMode("write");
      setShowAllSuggestions(false);
      setGuidedLayoutId(layoutId);
      setGuidedValues(getInitialGuidedValues(layoutId, userProfile));
    },
    [mode, userProfile],
  );

  useEffect(() => {
    setAiSuggestions(null);
  }, [activePageId, mode]);

  const handleRefreshAiSuggestions = useCallback(async () => {
    if (!notebookId || loadingSuggestions) return;
    setLoadingSuggestions(true);
    try {
      const res = await fetch(`/api/notebooks/${notebookId}/suggestions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          pageSummary: buildPageSummary(pageElements),
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { suggestions?: SuggestionChip[] };
        if (Array.isArray(data.suggestions) && data.suggestions.length > 0) {
          setAiSuggestions(data.suggestions);
        }
      }
    } catch {
      // Keep local contextual suggestions on network error
    } finally {
      setLoadingSuggestions(false);
    }
  }, [loadingSuggestions, mode, notebookId, pageElements]);

  /* ────────────────────────── lifecycle ────────────────────────── */

  const abortStreaming = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  const handleResetConversation = useCallback(() => {
    abortStreaming();
    const previousRun = uncommittedRunRef.current;
    if (previousRun) {
      void fetch(`/api/agent?runId=${encodeURIComponent(previousRun.runId)}`, {
        method: "DELETE",
      }).catch(() => null);
      uncommittedRunRef.current = null;
    }
    discardPreview();
    setPreviewInfo(null);
    setShowAllSuggestions(false);
    setMessages([]);
    if (notebookId) {
      conversationCache.set(notebookId, { messages: [], documents });
    }
  }, [abortStreaming, discardPreview, documents, notebookId]);

  useEffect(() => {
    if (!aiDrawerOpen) {
      abortStreaming();
      setSelectionPopover(null);
    }
  }, [aiDrawerOpen, abortStreaming]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const node = listRef.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
  }, [messages, streaming, browserView]);

  // Restore when the active notebook changes (drawer remounts on close).
  const restoredNotebookRef = useRef<string>("");
  useEffect(() => {
    if (!notebookId || restoredNotebookRef.current === notebookId) return;
    restoredNotebookRef.current = notebookId;
    const snapshot = conversationCache.get(notebookId);
    if (!snapshot) return;
    setMessages((previous) => (previous.length === 0 ? snapshot.messages : previous));
    setDocuments((previous) => (previous.length === 0 ? snapshot.documents : previous));
  }, [notebookId]);

  useEffect(() => {
    if (!notebookId) return;
    conversationCache.set(notebookId, { messages, documents });
  }, [notebookId, messages, documents]);

  // Outside click + Escape dismiss for the selection popover.
  useEffect(() => {
    if (!selectionPopover) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (popoverRef.current && event.target instanceof Node) {
        if (popoverRef.current.contains(event.target)) return;
      }
      setSelectionPopover(null);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectionPopover(null);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectionPopover]);

  /* ────────────────────────── document pipeline ────────────────────────── */

  const updateDocumentState = useCallback((id: string, patch: Partial<AttachedDocument>) => {
    setDocuments((previous) =>
      previous.map((doc) => (doc.id === id ? { ...doc, ...patch } : doc)),
    );
  }, []);

  const pollDocument = useCallback(
    async (documentId: string): Promise<void> => {
      for (let attempt = 0; attempt < 150; attempt++) {
        await sleep(700);
        try {
          const response = await fetch(`/api/documents/${encodeURIComponent(documentId)}`, {
            cache: "no-store",
          });
          if (response.status === 404) {
            updateDocumentState(documentId, {
              status: "failed",
              error: "ডকুমেন্টটি পাওয়া যায়নি। (Document not found.)",
            });
            return;
          }
          if (!response.ok) continue;
          const data = (await response.json()) as { document: AttachedDocument };
          const document = data.document;
          updateDocumentState(documentId, {
            status: document.status,
            pageCount: document.pageCount,
            totalPages: document.totalPages,
            error: document.error,
            title: document.title,
          });
          if (!isExtracting(document.status)) return;
        } catch {
          // transient — keep polling
        }
      }
      updateDocumentState(documentId, {
        status: "failed",
        error: "সময় শেষ — আবার চেষ্টা করুন। (Timed out — retry.)",
      });
    },
    [updateDocumentState],
  );

  const runExtraction = useCallback(
    async (documentId: string): Promise<void> => {
      const poll = pollDocument(documentId);
      try {
        const response = await fetch(`/api/documents/${encodeURIComponent(documentId)}`, {
          method: "POST",
        });
        const data = (await response.json().catch(() => ({}))) as {
          document?: AttachedDocument;
          error?: { message?: string; messageBn?: string };
        };
        if (!response.ok) {
          toast.error(
            data.error?.messageBn ?? data.error?.message ?? "Extraction failed. Try again.",
          );
        } else if (data.document) {
          updateDocumentState(documentId, {
            status: data.document.status,
            pageCount: data.document.pageCount,
            totalPages: data.document.totalPages,
            error: data.document.error,
            title: data.document.title,
          });
          if (data.document.status === "ready") {
            toast.success(
              `ডকুমেন্ট প্রস্তুত — ${data.document.pageCount} পেজ (${data.document.title})`,
            );
          } else if (data.document.error) {
            toast.error(data.document.error);
          }
        }
      } catch {
        toast.error("ডকুমেন্ট প্রসেস করা যায়নি। (Could not process the document.)");
      }
      await poll;
    },
    [pollDocument, updateDocumentState],
  );

  // Resume polling for documents that were still extracting when the drawer closed.
  const resumedExtractionsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!notebookId) return;
    for (const document of documents) {
      if (!isExtracting(document.status)) continue;
      const key = `${notebookId}:${document.id}`;
      if (resumedExtractionsRef.current.has(key)) continue;
      resumedExtractionsRef.current.add(key);
      void pollDocument(document.id);
    }
  }, [notebookId, documents, pollDocument]);

  const handleRetryDocument = useCallback(
    (document: AttachedDocument) => {
      updateDocumentState(document.id, { status: "extracting", error: undefined });
      void runExtraction(document.id);
    },
    [runExtraction, updateDocumentState],
  );

  const handleAttachFile = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file) return;

      const isAllowed =
        ALLOWED_DOCUMENT_EXTENSIONS.test(file.name) ||
        ALLOWED_DOCUMENT_MIMES.test(file.type);
      if (!isAllowed) {
        toast.error(
          "শুধু PDF, TXT, MD বা DOC ফাইল যোগ করা যাবে। (Only PDF/TXT/MD/DOC files are supported.)",
        );
        return;
      }
      if (file.size > MAX_DOCUMENT_BYTES) {
        toast.error("ফাইলের সাইজ সর্বোচ্চ ৫ মেগাবাইট হবে। (Max 5 MB.)");
        return;
      }
      if (!notebookId) return;

      setUploading(true);
      try {
        const form = new FormData();
        form.append("file", file);
        form.append("kind", file.type === "application/pdf" || /\.pdf$/i.test(file.name) ? "pdf" : "doc");
        form.append("notebookId", notebookId);

        const uploadResponse = await fetch("/api/upload", { method: "POST", body: form });
        const uploadData = (await uploadResponse.json().catch(() => ({}))) as {
          assetId?: string;
          error?: { message?: string; messageBn?: string };
        };
        if (!uploadResponse.ok || !uploadData.assetId) {
          throw new Error(
            uploadData.error?.messageBn ?? uploadData.error?.message ?? "Upload failed",
          );
        }

        const createResponse = await fetch("/api/documents", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            assetId: uploadData.assetId,
            notebookId,
            title: file.name,
            defer: true,
          }),
        });
        const createData = (await createResponse.json().catch(() => ({}))) as {
          document?: AttachedDocument;
          error?: { message?: string; messageBn?: string };
        };
        if (!createResponse.ok || !createData.document) {
          throw new Error(
            createData.error?.messageBn ?? createData.error?.message ?? "Could not read document",
          );
        }

        const created = createData.document;
        setDocuments((previous) => {
          if (previous.some((doc) => doc.id === created.id)) return previous;
          return [...previous, { ...created, assetId: uploadData.assetId ?? created.assetId }];
        });
        toast.success(`${file.name} যোগ হয়েছে — পড়া শুরু হচ্ছে…`);
        void runExtraction(created.id);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "ফাইল যোগ করা যায়নি। (Attach failed.)");
      } finally {
        setUploading(false);
      }
    },
    [notebookId, runExtraction],
  );

  const handleRemoveDocument = useCallback((document: AttachedDocument) => {
    setDocuments((previous) => previous.filter((doc) => doc.id !== document.id));
    void fetch(`/api/documents/${encodeURIComponent(document.id)}`, { method: "DELETE" }).catch(
      () => null,
    );
  }, []);

  /* ────────────────────────── previews / pages ────────────────────────── */

  const handlePageCreated = useCallback(
    (page: {
      id: string;
      notebookId: string;
      pageNumber: number;
      template: string;
      version: number;
    }) => {
      const state = useNotebookDoc.getState();
      if (!state.pages.some((existing) => existing.id === page.id)) {
        state.addPageLocal({
          id: page.id,
          notebookId: page.notebookId || state.notebookId,
          pageNumber: page.pageNumber,
          template: page.template,
          version: page.version ?? 1,
        });
      }
      state.setActivePage(page.id);
      toast.success("একটি নতুন পেজ তৈরি হয়েছে। (New page created.)");
    },
    [],
  );

  const handlePreviewEvent = useCallback((event: AgentStreamEvent) => {
    if (!event.runId || !event.elements || event.elements.length === 0) return;
    const runId = event.runId;
    const state = useNotebookDoc.getState();
    const previousBatch =
      uncommittedRunRef.current?.runId === runId ? state.previewElements : [];
    const known = new Set(previousBatch.map((element) => element.id));
    const incoming: PreviewCanvasElement[] = event.elements
      .filter((element) => !known.has(element.id))
      .map((element) => ({ ...element, agentRunId: runId }) as PreviewCanvasElement);

    if (incoming.length === 0) return;
    const merged = [...previousBatch, ...incoming];
    state.setPreviewElements(merged);
    uncommittedRunRef.current = { runId, ids: merged.map((element) => element.id) };
    setPreviewInfo({
      runId,
      count: merged.length,
      pageIds: [...new Set(merged.map((element) => element.pageId))],
    });
  }, []);

  useEffect(() => {
    if (!streaming) {
      setStreamElapsedSec(0);
      return;
    }
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      setStreamElapsedSec(Math.max(1, Math.floor((Date.now() - startedAt) / 1000)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [streaming]);

  const jumpToPage = useCallback(
    (targetPageId?: string) => {
      const pageId = targetPageId ?? activePage?.id;
      if (pageId) {
        useNotebookDoc.getState().setActivePage(pageId);
      }
      if (typeof window !== "undefined" && window.innerWidth < 768) {
        setAiDrawerOpen(false);
      }
    },
    [activePage?.id, setAiDrawerOpen],
  );

  const handleKeepPreview = useCallback(() => {
    const batch = uncommittedRunRef.current;
    const targetPageId = previewInfo?.pageIds.at(-1);
    commitPreview();
    uncommittedRunRef.current = null;
    setPreviewInfo(null);
    if (batch) toast.success(`${batch.ids.length}টি এলিমেন্ট পেজে যোগ হয়েছে। (Kept.)`);
    jumpToPage(targetPageId);
  }, [commitPreview, jumpToPage, previewInfo]);

  const handleDiscardPreview = useCallback(() => {
    const batch = uncommittedRunRef.current;
    discardPreview();
    uncommittedRunRef.current = null;
    setPreviewInfo(null);
    if (batch) {
      void fetch(`/api/agent?runId=${encodeURIComponent(batch.runId)}`, {
        method: "DELETE",
      }).catch(() => null);
    }
  }, [discardPreview]);

  /* ────────────────────────── agent stream ────────────────────────── */

  const handleAgentEvent = useCallback(
    (event: AgentStreamEvent, assistantId: string) => {
      switch (event.type) {
        case "text": {
          if (!event.delta) return;
          setMessages((previous) =>
            previous.map((message) =>
              message.id === assistantId
                ? { ...message, content: message.content + (event.delta ?? "") }
                : message,
            ),
          );
          return;
        }
        case "citations": {
          if (!event.citations) return;
          setMessages((previous) =>
            previous.map((message) =>
              message.id === assistantId ? { ...message, citations: event.citations } : message,
            ),
          );
          return;
        }
        case "preview": {
          handlePreviewEvent(event);
          setMessages((previous) =>
            previous.map((message) =>
              message.id === assistantId ? { ...message, wroteToPage: true } : message,
            ),
          );
          return;
        }
        case "page_created": {
          if (event.page) handlePageCreated(event.page);
          return;
        }
        case "element_update": {
          if (!event.element) return;
          const state = useNotebookDoc.getState();
          state.updateElement(
            event.element.id,
            {
              content: event.element.content,
              style: event.element.style,
              width: event.element.width,
              height: event.element.height,
            },
            true,
          );
          return;
        }
        case "browser_session":
        case "tool_result": {
          const source = event.type === "tool_result" ? event.output : event;
          if (!source?.sessionId) return;
          setBrowserView((previous) => ({
            sessionId: source.sessionId ?? previous?.sessionId ?? "",
            liveViewUrl: source.liveViewUrl ?? previous?.liveViewUrl ?? "",
            targetUrl: source.url ?? previous?.targetUrl,
            runId: source.runId ?? previous?.runId,
            needsTakeControl: Boolean(source.needsTakeControl) || previous?.needsTakeControl,
            status:
              (source.status as BrowserViewerStatus | undefined) ??
              previous?.status ??
              "running",
            goal: event.goal ?? previous?.goal,
          }));
          if (source.needsTakeControl) {
            toast.info("ওয়েবসাইটে লগইন/CAPTCHA দরকার — Take Control করুন।");
          }
          return;
        }
        case "tool_call": {
          setStreamStage("tool");
          return;
        }
        case "tool_retry": {
          // Transient tool validation retry handled server-side; don't clutter the chat.
          return;
        }
        case "notice": {
          toast.info(event.messageBn ?? event.message ?? "Agent notice");
          return;
        }
        case "error": {
          toast.error(event.messageBn ?? event.message ?? "AI Agent error");
          setMessages((previous) =>
            previous.map((message) =>
              message.id === assistantId && !message.content
                ? { ...message, content: `⚠️ ${event.message ?? "AI Agent error"}` }
                : message,
            ),
          );
          return;
        }
        default:
          return;
      }
    },
    [handlePageCreated, handlePreviewEvent],
  );

  const sendPrompt = useCallback(
    async (rawPrompt: string, options?: { displayLabel?: string }) => {
      const prompt = rawPrompt.trim();
      if (!prompt || streaming) return;
      const state = useNotebookDoc.getState();
      const currentPage = state.pages.find((page) => page.id === state.activePageId);
      if (!currentPage) return;

      // A previous unkept run must not leak into this one.
      const previousRun = uncommittedRunRef.current;
      if (previousRun) {
        void fetch(`/api/agent?runId=${encodeURIComponent(previousRun.runId)}`, {
          method: "DELETE",
        }).catch(() => null);
        uncommittedRunRef.current = null;
      }
      state.discardPreview();
      setPreviewInfo(null);

      const fullPrompt =
        aiAttachedContext && aiAttachedContext.trim()
          ? `[Selected notebook context]\n${aiAttachedContext}\n\n[Question]\n${prompt}`
          : prompt;

      const userMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        content: options?.displayLabel?.trim() || prompt,
      };
      const assistantId = crypto.randomUUID();
      const nextHistory = [...messages, userMessage];
      const requestMessages = nextHistory.map((message, index) => ({
        role: message.role,
        content: index === nextHistory.length - 1 ? fullPrompt : message.content,
      }));

      setMessages([
        ...nextHistory,
        { id: assistantId, role: "assistant", content: "", status: "streaming" },
      ]);
      setInput("");
      setAiAttachedContext(null);
      setShowAllSuggestions(false);
      setGuidedLayoutId(null);
      setStreamStage("thinking");
      clientTimedOutRef.current = false;
      setStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;
      const clientTimeout = window.setTimeout(() => {
        clientTimedOutRef.current = true;
        controller.abort();
      }, 55_000);

      try {
        const freshElements = useNotebookDoc.getState().elementsByPage[currentPage.id] ?? [];
        const response = await fetch("/api/agent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            notebookId: state.notebookId || notebookId,
            pageId: currentPage.id,
            mode,
            pageSummary: buildPageSummary(freshElements),
            documentIds: readyDocuments.map((doc) => doc.id),
            messages: requestMessages,
          }),
        });

        if (!response.ok || !response.body) {
          const errorData = (await response.json().catch(() => ({}))) as {
            error?: { messageBn?: string; message?: string };
          };
          throw new Error(
            errorData.error?.messageBn ?? errorData.error?.message ?? "Agent request failed",
          );
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        const processLine = (line: string) => {
          if (!line.trim()) return;
          let event: AgentStreamEvent;
          try {
            event = JSON.parse(line) as AgentStreamEvent;
          } catch {
            return;
          }
          handleAgentEvent(event, assistantId);
          if (event.type === "done") {
            setMessages((previous) =>
              previous.map((message) =>
                message.id === assistantId
                  ? { ...message, status: "done", citations: message.citations ?? event.citations }
                  : message,
              ),
            );
          }
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            processLine(line);
          }
        }
        if (buffer.trim()) {
          processLine(buffer);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          setMessages((previous) =>
            previous.map((message) =>
              message.id === assistantId
                ? {
                    ...message,
                    content: clientTimedOutRef.current
                      ? "⚠️ AI থেকে উত্তর আসতে বেশি সময় লাগছে। অনুগ্রহ করে আবার চেষ্টা করুন।"
                      : message.content
                        ? `${message.content}\n\n_— stopped —_`
                        : "⏹ Stopped.",
                    status: "done",
                  }
                : message,
            ),
          );
        } else {
          const message = err instanceof Error ? err.message : "AI Agent failed";
          toast.error(message);
          setMessages((previous) =>
            previous.map((entry) =>
              entry.id === assistantId && !entry.content
                ? { ...entry, content: `⚠️ ${message}`, status: "done" }
                : entry,
            ),
          );
        }
      } finally {
        window.clearTimeout(clientTimeout);
        abortRef.current = null;
        setStreaming(false);
        setMessages((previous) =>
          previous.map((message) => {
            if (message.id !== assistantId) return message;
            const hasContent = message.content.trim().length > 0;
            if (!hasContent && !message.wroteToPage) {
              return {
                ...message,
                content: "⚠️ উত্তর পাওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।",
                status: "done",
              };
            }
            return message.status === "streaming" ? { ...message, status: "done" } : message;
          }),
        );
      }
    },
    [
      aiAttachedContext,
      handleAgentEvent,
      messages,
      mode,
      notebookId,
      readyDocuments,
      setAiAttachedContext,
      streaming,
    ],
  );

  const handleChipActivate = useCallback(
    (chip: SuggestionChip) => {
      if (chip.layoutId && getLayoutGuide(chip.layoutId)) {
        openGuidedTemplate(chip.layoutId);
        return;
      }
      void sendPrompt(chip.prompt);
    },
    [openGuidedTemplate, sendPrompt],
  );

  const submitCaseStory = useCallback(
    async (values: Record<string, string>, submitMode: "guided" | "auto") => {
      if (streaming) return;
      const state = useNotebookDoc.getState();
      const currentPage = state.pages.find((page) => page.id === state.activePageId);
      if (!currentPage) return;

      const resolvedValues =
        submitMode === "auto" ? fillDemoGuidedValues("case_story", values) : values;
      const rawAccount = (resolvedValues.rawAccount ?? "").trim();
      const protagonistHint = (resolvedValues.protagonist ?? "").trim();
      const storyTypeHint = (resolvedValues.storyType ?? "").trim();
      const povHint = (resolvedValues.pov ?? "").trim();

      const combinedInput = [
        protagonistHint ? `Protagonist: ${protagonistHint}` : null,
        storyTypeHint ? `Story Type: ${storyTypeHint}` : null,
        povHint ? `POV: ${povHint}` : null,
        rawAccount,
      ]
        .filter(Boolean)
        .join("\n");

      if (combinedInput.length < 20) {
        toast.error("কেস স্টোরি তৈরি করতে অন্তত কয়েক লাইনের গল্প বলুন বা লিখুন।");
        return;
      }

      const previousRun = uncommittedRunRef.current;
      if (previousRun) {
        void fetch(`/api/agent?runId=${encodeURIComponent(previousRun.runId)}`, {
          method: "DELETE",
        }).catch(() => null);
        uncommittedRunRef.current = null;
      }
      state.discardPreview();
      setPreviewInfo(null);

      const userLabel = protagonistHint
        ? `Case Story তৈরি করো — ${protagonistHint}`
        : "Case Story তৈরি করো (Multi-Agent Pipeline)";
      const userMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        content: userLabel,
      };
      const assistantId = crypto.randomUUID();
      setMessages((prev) => [
        ...prev,
        userMessage,
        {
          id: assistantId,
          role: "assistant",
          content: "Case Story Agent পাইপলাইন শুরু হচ্ছে…",
          status: "streaming",
        },
      ]);
      setGuidedLayoutId(null);
      setShowAllSuggestions(false);
      setStreamStage("tool");
      clientTimedOutRef.current = false;
      setStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;
      const clientTimeout = window.setTimeout(() => {
        clientTimedOutRef.current = true;
        controller.abort();
      }, 90_000);

      try {
        const response = await fetch("/api/case-story", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            notebookId: state.notebookId || notebookId,
            pageId: currentPage.id,
            rawInput: combinedInput,
            protagonistHint: protagonistHint || undefined,
            storyTypeHint: storyTypeHint || undefined,
            povHint: povHint || undefined,
          }),
        });

        if (!response.ok || !response.body) {
          const errData = (await response.json().catch(() => ({}))) as {
            error?: { messageBn?: string; message?: string };
          };
          throw new Error(
            errData.error?.messageBn ?? errData.error?.message ?? "Case Story generation failed",
          );
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let wroteToPage = false;

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split("\n\n");
          buffer = frames.pop() ?? "";

          for (const frame of frames) {
            const dataLine = frame
              .split("\n")
              .find((line) => line.startsWith("data: "));
            if (!dataLine) continue;
            let event: AgentStreamEvent & {
              messageEn?: string;
              markdown?: string;
              brief?: { title?: string; logline?: string; pov?: string; storyType?: string };
              followUpQuestions?: string[];
              gapsCount?: number;
            };
            try {
              event = JSON.parse(dataLine.slice(6)) as typeof event;
            } catch {
              continue;
            }

            if (event.type === "stage") {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: event.messageBn || event.messageEn || m.content }
                    : m,
                ),
              );
            } else if (event.type === "page_created" && event.page) {
              handlePageCreated(event.page);
            } else if (event.type === "preview") {
              wroteToPage = true;
              handlePreviewEvent(event);
            } else if (event.type === "result") {
              const followUps = Array.isArray(event.followUpQuestions)
                ? event.followUpQuestions.filter((q) => typeof q === "string" && q.trim().length > 0)
                : [];
              const summaryLines = [
                `Case Story প্রস্তুত: ${event.brief?.title ?? "Untitled"}`,
                event.brief?.logline ? `Logline: ${event.brief.logline}` : null,
                followUps.length > 0
                  ? `\nঅসম্পূর্ণ তথ্য (ঐচ্ছিক):\n${followUps.map((q, i) => `${i + 1}. ${q}`).join("\n")}`
                  : null,
              ]
                .filter(Boolean)
                .join("\n");

              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        content: summaryLines,
                        wroteToPage,
                        caseStoryMarkdown: event.markdown,
                        caseStoryTitle: event.brief?.title,
                        status: "done",
                      }
                    : m,
                ),
              );
            } else if (event.type === "error") {
              throw new Error(event.messageBn || event.message || "Case Story error");
            }
          }
        }
      } catch (err) {
        const message =
          err instanceof Error
            ? err.name === "AbortError"
              ? "Case Story তৈরি বাতিল হয়েছে বা সময় শেষ হয়েছে।"
              : err.message
            : "Case Story তৈরি ব্যর্থ হয়েছে।";
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: message, status: "done" } : m,
          ),
        );
      } finally {
        window.clearTimeout(clientTimeout);
        abortRef.current = null;
        setStreaming(false);
        setStreamStage("thinking");
      }
    },
    [handlePageCreated, handlePreviewEvent, notebookId, streaming],
  );

  const submitPresentation = useCallback(
    async (values: Record<string, string>, submitMode: "guided" | "auto") => {
      if (streaming) return;
      const state = useNotebookDoc.getState();
      const currentPage = state.pages.find((page) => page.id === state.activePageId);
      if (!currentPage) return;

      const resolvedValues =
        submitMode === "auto" ? fillDemoGuidedValues("presentation_deck", values) : values;
      const rawData = (resolvedValues.rawData ?? "").trim();
      const topicHint = (resolvedValues.topicOrTitle ?? "").trim();
      const audienceAndGoalHint = (resolvedValues.audienceAndGoal ?? "").trim();
      const themeHint = (resolvedValues.themeId ?? "").trim();
      const durationParsed = Number.parseInt((resolvedValues.durationMin ?? "15").trim(), 10);
      const durationMin = Number.isFinite(durationParsed)
        ? Math.min(60, Math.max(5, durationParsed))
        : 15;

      const combinedInput = [topicHint, audienceAndGoalHint, rawData].filter(Boolean).join("\n");
      if (combinedInput.length < 15) {
        toast.error("প্রেজেন্টেশন তৈরি করতে বিষয় বা ডেটা লিখুন।");
        return;
      }

      const previousRun = uncommittedRunRef.current;
      if (previousRun) {
        void fetch(`/api/agent?runId=${encodeURIComponent(previousRun.runId)}`, {
          method: "DELETE",
        }).catch(() => null);
        uncommittedRunRef.current = null;
      }
      state.discardPreview();
      setPreviewInfo(null);

      const userMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        content: topicHint
          ? `Presentation Deck তৈরি করো — ${topicHint}`
          : "Presentation Deck তৈরি করো (Deck IR + PPTX)",
      };
      const assistantId = crypto.randomUUID();
      setMessages((prev) => [
        ...prev,
        userMessage,
        {
          id: assistantId,
          role: "assistant",
          content: "Presentation AI Agent পাইপলাইন শুরু হচ্ছে…",
          status: "streaming",
        },
      ]);
      setGuidedLayoutId(null);
      setShowAllSuggestions(false);
      setStreamStage("tool");
      clientTimedOutRef.current = false;
      setStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;
      const clientTimeout = window.setTimeout(() => {
        clientTimedOutRef.current = true;
        controller.abort();
      }, 90_000);

      try {
        const response = await fetch("/api/presentation", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            notebookId: state.notebookId || notebookId,
            pageId: currentPage.id,
            rawInput: rawData || combinedInput,
            topicHint: topicHint || undefined,
            audienceAndGoalHint: audienceAndGoalHint || undefined,
            themeHint: themeHint || undefined,
            durationMin,
            generateImages: true,
          }),
        });

        if (!response.ok || !response.body) {
          const errData = (await response.json().catch(() => ({}))) as {
            error?: { messageBn?: string; message?: string };
          };
          throw new Error(
            errData.error?.messageBn ?? errData.error?.message ?? "Presentation generation failed",
          );
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let wroteToPage = false;

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split("\n\n");
          buffer = frames.pop() ?? "";

          for (const frame of frames) {
            const dataLine = frame
              .split("\n")
              .find((line) => line.startsWith("data: "));
            if (!dataLine) continue;
            let event: AgentStreamEvent & {
              messageEn?: string;
              deck?: {
                meta: { title: string; arc: string; themeId: string };
                slides: Array<{ slideNumber: number; title: string }>;
                qa: { passed: boolean; warnings: string[] };
              };
              pptxBase64?: string;
              htmlDeck?: string;
              notesMarkdown?: string;
            };
            try {
              event = JSON.parse(dataLine.slice(6)) as typeof event;
            } catch {
              continue;
            }

            if (event.type === "stage") {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: event.messageBn || event.messageEn || m.content }
                    : m,
                ),
              );
            } else if (event.type === "page_created" && event.page) {
              handlePageCreated(event.page);
            } else if (event.type === "preview") {
              wroteToPage = true;
              handlePreviewEvent(event);
            } else if (event.type === "result" && event.deck) {
              const title = event.deck.meta.title;
              const slideCount = event.deck.slides.length;
              const qaText = event.deck.qa.passed
                ? "QA: Passed all checks"
                : `QA notes: ${event.deck.qa.warnings.slice(0, 2).join("; ")}`;
              const slidePreview = event.deck.slides
                .slice(0, 5)
                .map((s) => `${s.slideNumber}. ${s.title}`)
                .join("\n");

              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        content: `Presentation Deck প্রস্তুত: ${title} (${slideCount} slides · ${event.deck?.meta.arc.toUpperCase()})\n${qaText}\n\n${slidePreview}`,
                        wroteToPage,
                        presentationDeck:
                          event.pptxBase64 && event.htmlDeck && event.notesMarkdown
                            ? {
                                title,
                                slideCount,
                                pptxBase64: event.pptxBase64,
                                htmlDeck: event.htmlDeck,
                                notesMarkdown: event.notesMarkdown,
                              }
                            : undefined,
                        status: "done",
                      }
                    : m,
                ),
              );
            } else if (event.type === "error") {
              throw new Error(event.messageBn || event.message || "Presentation error");
            }
          }
        }
      } catch (err) {
        const message =
          err instanceof Error
            ? err.name === "AbortError"
              ? "প্রেজেন্টেশন তৈরি বাতিল হয়েছে বা সময় শেষ হয়েছে।"
              : err.message
            : "প্রেজেন্টেশন তৈরি ব্যর্থ হয়েছে।";
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: message, status: "done" } : m,
          ),
        );
      } finally {
        window.clearTimeout(clientTimeout);
        abortRef.current = null;
        setStreaming(false);
        setStreamStage("thinking");
      }
    },
    [handlePageCreated, handlePreviewEvent, notebookId, streaming],
  );

  const submitGuidedTemplate = useCallback(
    (submitMode: "guided" | "auto") => {
      if (!guidedLayoutId || !activeGuide || streaming) return;
      if (aiSpeech.listening) {
        aiSpeech.stop();
        speechTargetRef.current = null;
        setSpeechFieldKey(null);
      }
      if (guidedLayoutId === "case_story") {
        void submitCaseStory(guidedValues, submitMode);
        return;
      }
      if (guidedLayoutId === "presentation_deck") {
        void submitPresentation(guidedValues, submitMode);
        return;
      }
      if (mode === "chat") setMode("write");

      const superPrompt = buildGuidedSuperPrompt(guidedLayoutId, guidedValues, {
        profile: userProfile,
        mode: submitMode,
      });
      const filledSummary = activeGuide.fields
        .map((f) => guidedValues[f.key]?.trim())
        .filter(Boolean)
        .slice(0, 2)
        .join(" · ");
      const titleLabel = activePreset?.nameBn || activePreset?.name || guidedLayoutId;
      const displayLabel =
        submitMode === "guided" && filledSummary
          ? `${titleLabel} তৈরি করো — ${filledSummary}`
          : `${titleLabel} টেমপ্লেট দিয়ে ১০০% পূর্ণাঙ্গ A4 পেজ তৈরি করো`;

      void sendPrompt(superPrompt, { displayLabel });
    },
    [
      activeGuide,
      activePreset,
      aiSpeech,
      guidedLayoutId,
      guidedValues,
      mode,
      sendPrompt,
      streaming,
      submitCaseStory,
      submitPresentation,
      userProfile,
    ],
  );

  /* ────────────────────────── markdown → canvas ────────────────────────── */

  const placeOnNewPage = useCallback(
    async (overflowed: CanvasElement[], currentPageId: string) => {
      const state = useNotebookDoc.getState();
      const template =
        state.pages.find((page) => page.id === currentPageId)?.template ?? "lined";
      try {
        const response = await fetch(`/api/notebooks/${encodeURIComponent(state.notebookId)}/pages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ template }),
        });
        const data = (await response.json().catch(() => ({}))) as {
          page?: { id: string; pageNumber: number; template: string; version?: number };
        };
        if (!response.ok || !data.page) return;
        const nextState = useNotebookDoc.getState();
        nextState.addPageLocal({
          id: data.page.id,
          notebookId: nextState.notebookId,
          pageNumber: data.page.pageNumber,
          template: data.page.template,
          version: data.page.version ?? 1,
        });
        const moved = overflowed.map((element) => ({ ...element, pageId: data.page!.id }));
        const { placed } = placeElementsNonOverlapping({
          existing: [],
          incoming: moved,
          template: data.page.template,
        });
        nextState.setPreviewElements([...nextState.previewElements, ...placed]);
        toast.info("কনটেন্ট বড় হওয়ায় নতুন পেজে বসানো হয়েছে। (Placed on a new page.)");
      } catch {
        toast.error("নতুন পেজ তৈরি করা যায়নি। (Could not create a new page.)");
      }
    },
    [],
  );

  const addMarkdownAsPreview = useCallback(
    (markdown: string) => {
      const state = useNotebookDoc.getState();
      const target = state.pages.find((page) => page.id === state.activePageId) ?? state.pages[0];
      if (!target) return;
      const existingOnPage = [...(state.elementsByPage[target.id] ?? []), ...state.previewElements];
      const { placed, overflowed } = markdownToElements({
        markdown,
        pageId: target.id,
        existing: existingOnPage,
        template: target.template,
      });
      const uniquePlaced = deduplicateCanvasElements(placed, existingOnPage);
      const uniqueOverflowed = deduplicateCanvasElements(overflowed, [
        ...existingOnPage,
        ...uniquePlaced,
      ]);
      const elements = uniquePlaced.map((element) => ({ ...element, agentRunId: "chat" }));
      if (elements.length > 0) {
        // Fresh state read avoids the stale-previewElements closure bug.
        const latest = useNotebookDoc.getState();
        latest.setPreviewElements([...latest.previewElements, ...elements]);
      }
      if (uniqueOverflowed.length > 0) {
        void placeOnNewPage(uniqueOverflowed, target.id);
      } else if (elements.length === 0) {
        toast.info("এই অংশটি ইতিমধ্যে পেজে আছে। (Already on page.)");
      }
    },
    [placeOnNewPage],
  );

  /* ────────────────────────── selection popover ────────────────────────── */

  const handleMessagesMouseUp = useCallback((event: React.MouseEvent) => {
    const text = window.getSelection()?.toString().trim();
    if (!text || text.length < 3) return;
    const popoverWidth = 330;
    const popoverHeight = 44;
    const left = Math.min(
      Math.max(8, event.clientX - popoverWidth / 2),
      Math.max(8, window.innerWidth - popoverWidth - 8),
    );
    const top = Math.min(
      Math.max(8, event.clientY + 10),
      Math.max(8, window.innerHeight - popoverHeight - 8),
    );
    setSelectionPopover({ text, x: left, y: top });
  }, []);

  const focusInput = useCallback(() => {
    requestAnimationFrame(() => textareaRef.current?.focus());
  }, []);

  const addSelectionAsText = useCallback(() => {
    if (!selectionPopover) return;
    addMarkdownAsPreview(selectionPopover.text);
    setSelectionPopover(null);
  }, [addMarkdownAsPreview, selectionPopover]);

  const addSelectionAsSticky = useCallback(() => {
    if (!selectionPopover) return;
    const state = useNotebookDoc.getState();
    const target = state.pages.find((page) => page.id === state.activePageId) ?? state.pages[0];
    if (!target) return;
    const sticky: CanvasElement = {
      id: crypto.randomUUID(),
      pageId: target.id,
      type: "sticky",
      x: 56,
      y: 56,
      width: 240,
      height: Math.max(150, Math.min(320, selectionPopover.text.length * 0.7 + 60)),
      rotation: 0,
      zIndex: (state.elementsByPage[target.id]?.at(-1)?.zIndex ?? 0) + state.previewElements.length + 1,
      content: { kind: "sticky", text: selectionPopover.text, lang: "bn" },
      style: { stickyColor: "yellow", fontFamily: "bn" },
      createdBy: "agent",
    };
    const { placed } = placeElementsNonOverlapping({
      existing: [...(state.elementsByPage[target.id] ?? []), ...state.previewElements],
      incoming: [sticky],
      template: target.template,
    });
    if (placed.length > 0) {
      const latest = useNotebookDoc.getState();
      latest.setPreviewElements([...latest.previewElements, ...placed]);
    }
    setSelectionPopover(null);
  }, [selectionPopover]);

  const askFollowUp = useCallback(() => {
    if (!selectionPopover) return;
    setInput(`Explain more about: "${selectionPopover.text.slice(0, 180)}"`);
    setSelectionPopover(null);
    focusInput();
  }, [focusInput, selectionPopover]);

  /* ────────────────────────── render ────────────────────────── */

  if (!aiDrawerOpen || !activePage) return null;

  const panel = (
    <aside className="flex h-full w-full flex-col border-l border-line bg-surface">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-line px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] bg-ai-tint text-ai">
            <HugeiconsIcon icon={SparklesIcon} size={16} />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-ink">AI Agent</h2>
            <p lang="bn" className="text-xs text-muted">
              নোট, ডায়াগ্রাম, PDF ও ক্লাউড ব্রাউজার
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            abortStreaming();
            setAiDrawerOpen(false);
          }}
          aria-label="Close AI Agent"
          className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ai/50 sm:h-8 sm:w-8"
        >
          <HugeiconsIcon icon={Cancel01Icon} size={18} />
        </button>
      </div>

      {/* Mode bar */}
      <div className="flex items-center justify-between gap-2 border-b border-line bg-paper/60 px-3 py-2">
        <div
          role="group"
          aria-label="Agent mode"
          className="flex rounded-[var(--radius-sm)] border border-line bg-surface p-0.5 text-xs"
        >
          {(
            [
              { value: "chat", label: "Reply in chat", shortLabel: "Reply" },
              { value: "write", label: "Write to notebook", shortLabel: "Write" },
              { value: "browser", label: "Research web", shortLabel: "Web" },
            ] as const
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={mode === option.value}
              onClick={() => setMode(option.value)}
              className={`rounded-[4px] px-2.5 py-1 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ai/50 ${
                mode === option.value ? "bg-ai text-white" : "text-ink-soft hover:bg-paper-deep"
              }`}
            >
              <span className="sm:hidden">{option.shortLabel}</span>
              <span className="hidden sm:inline">{option.label}</span>
            </button>
          ))}
        </div>
        {mode === "write" && (
          <span lang="bn" className="hidden text-[11px] text-muted sm:block">
            পেজে লিখবে
          </span>
        )}
        {mode === "browser" && (
          <span lang="bn" className="hidden text-[11px] text-muted sm:block">
            লাইভ ব্রাউজ
          </span>
        )}
      </div>

      {/* Messages */}
      <div
        ref={listRef}
        onMouseUp={handleMessagesMouseUp}
        className="flex-1 space-y-3 overflow-y-auto p-3.5"
      >
        {messages.length === 0 && (
          <div className="space-y-4 pt-1">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p lang="bn" className="text-xs font-medium text-ink-soft">
                  নোটবুক ও বিষয়ভিত্তিক সাজেশন:
                </p>
                <button
                  type="button"
                  onClick={() => void handleRefreshAiSuggestions()}
                  disabled={loadingSuggestions}
                  className="inline-flex items-center gap-1 rounded-full border border-ai/30 bg-ai-tint/70 px-2.5 py-0.5 text-[11px] font-medium text-ai hover:bg-ai-tint disabled:opacity-60"
                >
                  <HugeiconsIcon
                    icon={loadingSuggestions ? Loading03Icon : SparklesIcon}
                    size={12}
                    className={loadingSuggestions ? "animate-spin" : ""}
                  />
                  <span>{loadingSuggestions ? "Thinking…" : "AI Auto-Suggest"}</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeSuggestions.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => handleChipActivate(chip)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-ai/30 bg-ai-tint/60 px-2.5 py-1 text-xs font-medium text-ai hover:bg-ai-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ai/50"
                  >
                    <span>{chip.label}</span>
                    {chip.badge && (
                      <span className="rounded bg-surface/80 px-1 py-0.2 text-[11px] text-ink-soft">
                        {chip.badge}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 border-t border-line pt-3">
              <div className="flex items-center justify-between gap-2">
                <p lang="bn" className="text-[11px] font-medium text-muted">
                  রেডি টেমপ্লেট (ক্লিক করে তথ্য দিন):
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openGuidedTemplate("case_story")}
                    className="inline-flex items-center gap-1 rounded-full border border-ai/40 bg-ai-tint/80 px-2 py-0.5 text-[11px] font-semibold text-ai hover:bg-ai-tint"
                  >
                    <HugeiconsIcon icon={Mic01Icon} size={11} />
                    <span>Case Story</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openGuidedTemplate("presentation_deck")}
                    className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent-tint/80 px-2 py-0.5 text-[11px] font-semibold text-accent-ink hover:bg-accent-tint"
                  >
                    <span>Deck / PPTX</span>
                  </button>
                  <span className="text-[11px] text-muted">{categorizedPresets.length} টি</span>
                </div>
              </div>

              <div
                role="tablist"
                aria-label="Template categories"
                className="flex items-center gap-1 overflow-x-auto pb-0.5"
              >
                {TEMPLATE_CATEGORY_TABS.map((tab) => {
                  const active = !templateQuery.trim() && templateTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setTemplateQuery("");
                        setTemplateTab(tab.key);
                      }}
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                        active
                          ? "border-ai bg-ai text-white"
                          : "border-line bg-paper text-ink-soft hover:border-ai/40 hover:text-ink"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <input
                type="search"
                value={templateQuery}
                onChange={(e) => setTemplateQuery(e.target.value)}
                placeholder="Search templates (CV, আবেদন, নোটিশ, মেমো)..."
                className="h-8 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-2.5 text-xs text-ink placeholder:text-muted focus:border-ai focus:outline-none"
              />

              <div className="grid grid-cols-2 gap-1.5">
                {categorizedPresets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => openGuidedTemplate(preset.id)}
                    className="flex min-h-8 items-center justify-between gap-1 rounded-[var(--radius-sm)] border border-line bg-paper px-2 py-1 text-left text-xs text-ink hover:border-ai/40 hover:bg-paper-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ai/40"
                  >
                    <span className="truncate font-medium">{preset.name}</span>
                    <span className="shrink-0 rounded bg-surface px-1 py-0.5 text-[10px] text-muted">
                      {preset.badge}
                    </span>
                  </button>
                ))}
              </div>
              <p lang="bn" className="text-[11px] leading-[1.7] text-muted">
                টিপস: যেকোনো টেমপ্লেটে ক্লিক করে আপনার তথ্য দিন বা ভয়েসে বলুন — AI পূর্ণাঙ্গ A4 পেজ তৈরি করবে।
              </p>
            </div>
          </div>
        )}

        {messages.map((message) => (
          <div
            key={message.id}
            className={`rounded-[var(--radius-md)] p-3 text-sm ${
              message.role === "user"
                ? "ml-6 bg-accent-tint/60 text-ink"
                : "mr-2 border border-line bg-paper text-ink"
            }`}
          >
            <div className="whitespace-pre-wrap leading-relaxed">
              {message.content ||
                (message.role === "assistant" && message.status === "streaming" ? (
                  (() => {
                    const estTotal = mode === "browser" ? 14 : mode === "write" ? 8 : 5;
                    const remaining = Math.max(1, estTotal - streamElapsedSec);
                    const pct = Math.min(92, Math.max(14, Math.round((streamElapsedSec / estTotal) * 100)));
                    return (
                      <div className="space-y-1.5 py-0.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                            <HugeiconsIcon icon={Loading03Icon} size={13} className="animate-spin text-ai" />
                            <span lang="bn">
                              {streamStage === "tool"
                                ? "টেমপ্লেট ও পেজ তৈরি হচ্ছে…"
                                : mode === "write"
                                  ? "পেজে সুন্দরভাবে সাজানো হচ্ছে…"
                                  : mode === "browser"
                                    ? "লাইভ ওয়েবে খোঁজা হচ্ছে…"
                                    : "উত্তর তৈরি হচ্ছে…"}
                            </span>
                          </span>
                          <span lang="bn" className="shrink-0 text-[11px] font-medium text-ai">
                            {streamElapsedSec < estTotal ? `~${remaining} সেঃ বাকি` : "প্রায় শেষ…"}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-ai/15">
                          <div
                            className="h-full rounded-full bg-ai transition-all duration-700 ease-out"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })()
                ) : (
                  ""
                ))}
            </div>

            {message.role === "assistant" && message.citations && message.citations.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5 border-t border-line pt-2">
                {message.citations.slice(0, 6).map((citation, index) => (
                  <span
                    key={`${citation.documentId ?? "doc"}-${citation.page}-${index}`}
                    className="inline-flex items-center gap-1 rounded-full bg-ai-tint px-2 py-0.5 text-[11px] font-medium text-ai"
                    title={citation.snippet ?? citation.title}
                  >
                    <HugeiconsIcon icon={File02Icon} size={10} />
                    <span className="max-w-[140px] truncate">{citation.title}</span>
                    <span>· p.{citation.page}</span>
                  </span>
                ))}
              </div>
            )}

            {message.role === "assistant" && message.content && !streaming && (
              <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-line pt-2">
                {message.wroteToPage ? (
                  <>
                    <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-success/15 px-2 py-1 text-[11px] font-medium text-success">
                      Added to notebook page
                    </span>
                    <button
                      type="button"
                      onClick={() => jumpToPage(previewInfo?.pageIds.at(-1) ?? activePage?.id)}
                      className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-ai/30 bg-ai-tint/70 px-2 py-1 text-[11px] font-medium text-ai hover:bg-ai-tint"
                    >
                      <span lang="bn">পেজ দেখুন →</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => addMarkdownAsPreview(message.content)}
                    className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-ai-tint px-2 py-1 text-[11px] font-medium text-ai hover:opacity-90"
                  >
                    <HugeiconsIcon icon={Add01Icon} size={12} />
                    <span>Add to notebook</span>
                  </button>
                )}
                {message.caseStoryMarkdown && (
                  <button
                    type="button"
                    onClick={() => {
                      const blob = new Blob([message.caseStoryMarkdown ?? ""], {
                        type: "text/markdown;charset=utf-8",
                      });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      const slug = (message.caseStoryTitle || "case-story")
                        .toLowerCase()
                        .replace(/[^a-z0-9\u0980-\u09FF]+/g, "-")
                        .replace(/^-|-$/g, "");
                      a.href = url;
                      a.download = `${slug || "case-story"}.md`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-line bg-paper px-2 py-1 text-[11px] font-medium text-ink hover:border-ai/40"
                  >
                    <span>Download .md</span>
                  </button>
                )}
                {message.presentationDeck && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const deck = message.presentationDeck;
                        if (!deck) return;
                        const bin = atob(deck.pptxBase64);
                        const bytes = new Uint8Array(bin.length);
                        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
                        const blob = new Blob([bytes], {
                          type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
                        });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = "presentation-deck.pptx";
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-ai/40 bg-ai-tint px-2 py-1 text-[11px] font-semibold text-ai hover:opacity-90"
                    >
                      <span>Download .pptx</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const deck = message.presentationDeck;
                        if (!deck) return;
                        const blob = new Blob([deck.htmlDeck], {
                          type: "text/html;charset=utf-8",
                        });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = "presentation-deck.html";
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-line bg-paper px-2 py-1 text-[11px] font-medium text-ink hover:border-ai/40"
                    >
                      <span>HTML Deck</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const deck = message.presentationDeck;
                        if (!deck) return;
                        const blob = new Blob([deck.notesMarkdown], {
                          type: "text/markdown;charset=utf-8",
                        });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = "speaker-notes.md";
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-line bg-paper px-2 py-1 text-[11px] font-medium text-ink hover:border-ai/40"
                    >
                      <span>Notes .md</span>
                    </button>
                  </>
                )}
                {message.citations && message.citations.length > 0 && (
                  <span className="text-[11px] text-muted">
                    {message.citations.length} citation{message.citations.length === 1 ? "" : "s"}
                  </span>
                )}
              </div>
            )}
          </div>
        ))}

        {browserView && (
          <CloudBrowserViewer
            session={browserView}
            onClose={() => setBrowserView(null)}
            onResumeResult={(result) => {
              if (!result.trim()) return;
              setMessages((previous) => [
                ...previous,
                {
                  id: crypto.randomUUID(),
                  role: "assistant",
                  content: result,
                  status: "done",
                },
              ]);
            }}
            onStatusChange={(status) =>
              setBrowserView((previous) => (previous ? { ...previous, status } : previous))
            }
          />
        )}
      </div>

      {/* AI preview summary (canvas also renders the outlines + Keep bar) */}
      {previewInfo && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ai/30 bg-ai-tint/40 px-3 py-2">
          <span className="text-[11px] font-medium text-ai" lang="bn">
            {previewInfo.count}টি এলিমেন্ট এই রানে — পেজ {previewInfo.pageIds.length}টি
            <span className="ml-1 text-ink-soft">(1 undo step)</span>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleKeepPreview}
              className="rounded-full bg-ai px-3 py-1 text-[11px] font-medium text-white hover:opacity-95"
            >
              Keep &amp; View
            </button>
            <button
              type="button"
              onClick={handleDiscardPreview}
              className="rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-soft hover:bg-paper-deep"
            >
              Discard
            </button>
          </div>
        </div>
      )}

      {/* Selection popover */}
      {selectionPopover && (
        <div
          ref={popoverRef}
          style={{ left: selectionPopover.x, top: selectionPopover.y }}
          onMouseDown={(event) => event.preventDefault()}
          className="fixed z-50 flex max-w-[92vw] items-center gap-1 rounded-[var(--radius-md)] border border-line bg-surface p-1 shadow-lift"
        >
          <button
            type="button"
            onClick={addSelectionAsText}
            className="rounded-[var(--radius-sm)] px-2 py-1 text-xs font-medium text-ink hover:bg-paper-deep"
          >
            Add selection
          </button>
          <button
            type="button"
            onClick={addSelectionAsSticky}
            className="rounded-[var(--radius-sm)] px-2 py-1 text-xs font-medium text-ink hover:bg-paper-deep"
          >
            Add as sticky
          </button>
          <button
            type="button"
            onClick={askFollowUp}
            className="rounded-[var(--radius-sm)] px-2 py-1 text-xs font-medium text-ai hover:bg-ai-tint"
          >
            Ask follow-up
          </button>
        </div>
      )}

      {/* Document + context chips (persist across sends) */}
      {(documents.length > 0 || aiAttachedContext) && (
        <div className="flex flex-wrap gap-1.5 border-t border-line bg-paper/50 px-3 py-1.5">
          {documents.map((document) => (
            <span
              key={document.id}
              className={`inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                document.status === "ready"
                  ? "bg-ai-tint text-ai"
                  : document.status === "failed" || document.status === "needs_ocr" || document.status === "unsupported"
                    ? "bg-warning/15 text-warning"
                    : "bg-paper-deep text-ink-soft"
              }`}
              title={document.error ?? document.title}
            >
              {isExtracting(document.status) ? (
                <HugeiconsIcon icon={Loading03Icon} size={11} className="animate-spin" />
              ) : (
                <HugeiconsIcon icon={File02Icon} size={11} />
              )}
              <span className="max-w-[150px] truncate">{document.title}</span>
              <span className="shrink-0 text-[11px] opacity-80">{statusLabel(document)}</span>
              {(document.status === "failed" || document.status === "extracting") && (
                <button
                  type="button"
                  aria-label={`Retry ${document.title}`}
                  onClick={() => handleRetryDocument(document)}
                  className="shrink-0 hover:opacity-80"
                >
                  <HugeiconsIcon icon={RefreshIcon} size={10} />
                </button>
              )}
              <button
                type="button"
                aria-label={`Remove ${document.title}`}
                onClick={() => handleRemoveDocument(document)}
                className="shrink-0 hover:opacity-80"
              >
                <HugeiconsIcon icon={Cancel01Icon} size={10} />
              </button>
            </span>
          ))}
          {aiAttachedContext && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-tint px-2.5 py-0.5 text-[11px] font-medium text-accent-ink">
              <span>Selected element attached</span>
              <button
                type="button"
                aria-label="Remove attached context"
                onClick={() => setAiAttachedContext(null)}
              >
                <HugeiconsIcon icon={Cancel01Icon} size={10} />
              </button>
            </span>
          )}
        </div>
      )}

      {/* Expandable all-suggestions & templates drawer while chatting */}
      {messages.length > 0 && showAllSuggestions && (
        <div
          role="region"
          aria-label="All AI suggestions and templates"
          className="max-h-64 space-y-3 overflow-y-auto border-t border-line bg-surface px-3 py-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">
              Suggestions & Templates
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleRefreshAiSuggestions()}
                disabled={loadingSuggestions}
                className="inline-flex items-center gap-1 rounded-full border border-ai/30 bg-ai-tint/70 px-2 py-0.5 text-[11px] font-medium text-ai hover:bg-ai-tint disabled:opacity-60"
              >
                <HugeiconsIcon
                  icon={loadingSuggestions ? Loading03Icon : SparklesIcon}
                  size={11}
                  className={loadingSuggestions ? "animate-spin" : ""}
                />
                <span>{loadingSuggestions ? "Thinking…" : "AI Suggest"}</span>
              </button>
              <button
                type="button"
                aria-label="Close all suggestions"
                onClick={() => setShowAllSuggestions(false)}
                className="inline-flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep"
              >
                <HugeiconsIcon icon={Cancel01Icon} size={13} />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {activeSuggestions.map((chip) => (
              <button
                key={`all-${chip.label}`}
                type="button"
                disabled={streaming}
                onClick={() => handleChipActivate(chip)}
                className="inline-flex items-center gap-1.5 rounded-full border border-ai/30 bg-ai-tint/60 px-2.5 py-1 text-xs font-medium text-ai hover:bg-ai-tint disabled:opacity-50"
              >
                <span>{chip.label}</span>
                {chip.badge && (
                  <span className="rounded bg-surface/80 px-1 text-[10px] text-ink-soft">
                    {chip.badge}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="space-y-1.5 border-t border-line pt-2">
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {TEMPLATE_CATEGORY_TABS.map((tab) => {
                const active = !templateQuery.trim() && templateTab === tab.key;
                return (
                  <button
                    key={`tray-tab-${tab.key}`}
                    type="button"
                    onClick={() => {
                      setTemplateQuery("");
                      setTemplateTab(tab.key);
                    }}
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                      active
                        ? "border-ai bg-ai text-white"
                        : "border-line bg-paper text-ink-soft hover:border-ai/40 hover:text-ink"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            <input
              type="search"
              value={templateQuery}
              onChange={(e) => setTemplateQuery(e.target.value)}
              placeholder="Search templates (CV, আবেদন, নোটিশ)..."
              className="h-8 w-full rounded-[var(--radius-sm)] border border-line bg-paper px-2.5 text-xs text-ink placeholder:text-muted focus:border-ai focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-1.5">
              {categorizedPresets.map((preset) => (
                <button
                  key={`tpl-${preset.id}`}
                  type="button"
                  disabled={streaming}
                  onClick={() => openGuidedTemplate(preset.id)}
                  className="flex min-h-8 items-center justify-between gap-1 rounded-[var(--radius-sm)] border border-line bg-paper px-2 py-1 text-left text-xs text-ink hover:border-ai/40 hover:bg-paper-deep disabled:opacity-50"
                >
                  <span className="truncate font-medium">{preset.name}</span>
                  <span className="shrink-0 rounded bg-surface px-1 py-0.5 text-[10px] text-muted">
                    {preset.badge}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Always-available contextual + AI auto-suggest strip */}
      {messages.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto border-t border-line bg-paper/70 px-3 py-1.5">
          <button
            type="button"
            aria-expanded={showAllSuggestions}
            onClick={() => setShowAllSuggestions((open) => !open)}
            title="Show all AI suggestions and ready templates"
            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              showAllSuggestions
                ? "border-ai bg-ai text-white"
                : "border-line-strong bg-surface text-ink hover:border-ai/50 hover:text-ai"
            }`}
          >
            <HugeiconsIcon icon={Add01Icon} size={11} />
            <span>All Templates</span>
          </button>
          <button
            type="button"
            onClick={() => void handleRefreshAiSuggestions()}
            disabled={loadingSuggestions}
            title="Generate AI prompt suggestions based on this page"
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-ai/40 bg-ai-tint px-2 py-1 text-[11px] font-semibold text-ai hover:opacity-90 disabled:opacity-60"
          >
            <HugeiconsIcon
              icon={loadingSuggestions ? Loading03Icon : SparklesIcon}
              size={11}
              className={loadingSuggestions ? "animate-spin" : ""}
            />
            <span>Suggest</span>
          </button>
          <button
            type="button"
            disabled={streaming}
            onClick={handleResetConversation}
            title="Clear conversation and return to starter screen"
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line bg-surface px-2 py-1 text-[11px] font-medium text-ink-soft hover:border-danger/40 hover:text-danger disabled:opacity-50"
          >
            <HugeiconsIcon icon={RefreshIcon} size={11} />
            <span>New</span>
          </button>
          {activeSuggestions.map((chip) => (
            <button
              key={chip.label}
              type="button"
              disabled={streaming}
              onClick={() => handleChipActivate(chip)}
              className="shrink-0 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-soft hover:border-ai/40 hover:text-ai disabled:opacity-50"
            >
              {chip.label}
            </button>
          ))}
        </div>
      )}

      {/* Guided Dynamic Questions Composer Card for the selected template */}
      {guidedLayoutId && activeGuide && activePreset && (
        <section
          aria-label="Guided template questions"
          data-guided-template={guidedLayoutId}
          className="max-h-[58dvh] space-y-2.5 overflow-y-auto border-t border-ai/30 bg-surface px-3.5 py-3 shadow-sm"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded bg-ai-tint px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ai">
                  Smart Fill
                </span>
                <span className="rounded bg-paper-deep px-1.5 py-0.5 text-[10px] text-ink-soft">
                  {activePreset.badge}
                </span>
              </div>
              <h3 className="mt-1 truncate text-sm font-semibold text-ink">
                {activePreset.name}
              </h3>
              <p lang="bn" className="text-[11px] leading-[1.7] text-ink-soft">
                {activeGuide.summaryBn}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  setGuidedValues((prev) => fillDemoGuidedValues(guidedLayoutId, prev))
                }
                title="খালি ঘরগুলোতে বাস্তবসম্মত ডেমো তথ্য বসান"
                className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-ai/30 bg-ai-tint/70 px-2 py-1 text-[11px] font-medium text-ai hover:bg-ai-tint"
              >
                <HugeiconsIcon icon={SparklesIcon} size={11} />
                <span lang="bn">ডেমো তথ্য</span>
              </button>
              <button
                type="button"
                aria-label="Close guided template form"
                onClick={() => {
                  if (aiSpeech.listening && speechTargetRef.current) {
                    aiSpeech.stop();
                    speechTargetRef.current = null;
                    setSpeechFieldKey(null);
                  }
                  setGuidedLayoutId(null);
                }}
                className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep"
              >
                <HugeiconsIcon icon={Cancel01Icon} size={14} />
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {activeGuide.fields.map((field) => {
              const fieldId = `guided-${guidedLayoutId}-${field.key}`;
              const val = guidedValues[field.key] ?? "";
              const listeningThisField = aiSpeech.listening && speechFieldKey === field.key;
              return (
                <div key={field.key} className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor={fieldId} className="block text-xs font-medium text-ink">
                      <span lang="bn">{field.labelBn}</span>
                      <span className="ml-1.5 text-[11px] font-normal text-muted">
                        ({field.labelEn})
                      </span>
                    </label>
                    {aiSpeech.supported && (
                      <button
                        type="button"
                        onClick={() => toggleSpeechFor(field.key)}
                        aria-label={`Voice input for ${field.labelEn}`}
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                          listeningThisField
                            ? "animate-pulse border-danger bg-danger/10 text-danger"
                            : "border-line bg-paper text-ink-soft hover:border-ai/40 hover:text-ai"
                        }`}
                      >
                        <HugeiconsIcon icon={Mic01Icon} size={10} />
                        <span>{listeningThisField ? "Listening" : "Voice"}</span>
                      </button>
                    )}
                  </div>

                  {field.quickOptions && field.quickOptions.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {field.quickOptions.map((opt) => {
                        const selected = val.trim() === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              setGuidedValues((prev) => ({
                                ...prev,
                                [field.key]: opt,
                              }))
                            }
                            className={`rounded-full border px-2 py-0.5 text-[11px] transition-colors ${
                              selected
                                ? "border-ai bg-ai-tint font-medium text-ai"
                                : "border-line bg-paper text-ink-soft hover:border-ai/40 hover:text-ink"
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {field.multiline ? (
                    <textarea
                      id={fieldId}
                      rows={2}
                      value={val}
                      onChange={(e) =>
                        setGuidedValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      placeholder={field.placeholder}
                      className="w-full resize-none rounded-[var(--radius-sm)] border border-line-strong bg-paper px-2.5 py-1.5 text-xs text-ink placeholder:text-muted focus:border-ai focus:outline-none"
                    />
                  ) : (
                    <input
                      id={fieldId}
                      type="text"
                      value={val}
                      onChange={(e) =>
                        setGuidedValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      placeholder={field.placeholder}
                      className="h-9 w-full rounded-[var(--radius-sm)] border border-line-strong bg-paper px-2.5 text-xs text-ink placeholder:text-muted focus:border-ai focus:outline-none"
                    />
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-2.5">
            <button
              type="button"
              disabled={streaming}
              title="নমুনা/ডেমো উদাহরণ হিসেবে পেজ তৈরি করুন"
              onClick={() => submitGuidedTemplate("auto")}
              className="inline-flex h-9 items-center justify-center rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-xs font-medium text-ink-soft hover:border-ai/40 hover:text-ink disabled:opacity-50"
            >
              <span lang="bn">নমুনা ডেমো</span>
            </button>
            <button
              type="button"
              disabled={streaming}
              onClick={() => submitGuidedTemplate("guided")}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[var(--radius-sm)] bg-ai px-3.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
            >
              <HugeiconsIcon icon={SparklesIcon} size={13} />
              <span lang="bn">সম্পূর্ণ তৈরি করুন ✨</span>
            </button>
          </div>
        </section>
      )}

      {/* Input bar */}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void sendPrompt(input);
        }}
        className="flex items-end gap-2 border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <label
          title="Attach PDF / TXT / MD (max 5 MB)"
          className={`inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius-md)] border border-line bg-paper text-ink-soft hover:bg-paper-deep sm:h-10 sm:w-10 ${
            uploading ? "opacity-60" : ""
          }`}
        >
          {uploading ? (
            <HugeiconsIcon icon={Loading03Icon} size={18} className="animate-spin" />
          ) : (
            <HugeiconsIcon icon={FileAttachmentIcon} size={18} />
          )}
          <input
            type="file"
            accept=".pdf,.txt,.md,.markdown,.doc,.docx,application/pdf,text/plain,text/markdown"
            className="sr-only"
            disabled={uploading}
            onChange={(event) => void handleAttachFile(event)}
          />
        </label>

        {aiSpeech.supported && (
          <button
            type="button"
            onClick={() => toggleSpeechFor(null)}
            aria-pressed={aiSpeech.listening && speechFieldKey === null}
            aria-label={
              aiSpeech.listening && speechFieldKey === null
                ? "Stop voice dictation"
                : "Voice dictate (Bangla / English)"
            }
            title={
              aiSpeech.listening && speechFieldKey === null
                ? "Stop voice dictation"
                : "Voice dictate (Bangla / English)"
            }
            className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] border transition-colors sm:h-10 sm:w-10 ${
              aiSpeech.listening && speechFieldKey === null
                ? "animate-pulse border-danger bg-danger/10 text-danger"
                : "border-line bg-paper text-ink-soft hover:bg-paper-deep"
            }`}
          >
            <HugeiconsIcon icon={Mic01Icon} size={18} />
          </button>
        )}

        <textarea
          ref={textareaRef}
          rows={2}
          value={
            aiSpeech.listening && speechFieldKey === null && aiSpeech.interimText
              ? input.trim()
                ? `${input.trim()} ${aiSpeech.interimText}`
                : aiSpeech.interimText
              : input
          }
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              if (aiSpeech.listening) aiSpeech.stop();
              void sendPrompt(input);
            }
          }}
          placeholder={
            mode === "write"
              ? "লিখতে বলুন — AI পেজে সাজাবে…"
              : mode === "browser"
                ? "কোন সাইট/তথ্য খুঁজতে হবে?"
                : "Ask about your notes or PDF…"
          }
          aria-label="Message the AI agent"
          className="flex-1 resize-none rounded-[var(--radius-md)] border border-line-strong bg-paper px-3 py-2 text-base text-ink placeholder:text-muted focus:border-ai focus:outline-none sm:text-sm"
        />

        {streaming ? (
          <button
            type="button"
            onClick={abortStreaming}
            aria-label="Stop generating"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-danger/40 bg-danger/10 text-danger hover:bg-danger/15 sm:h-10 sm:w-10"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={18} />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim()}
            aria-label="Send message"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-ai text-white hover:opacity-95 disabled:opacity-50 sm:h-10 sm:w-10"
          >
            <HugeiconsIcon icon={SentIcon} size={18} />
          </button>
        )}
      </form>
    </aside>
  );

  return panel;
}

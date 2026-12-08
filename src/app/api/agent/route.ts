import { stepCountIs, streamText, type ToolSet } from "ai";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { agentRuns } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { getNotebookOrThrow, getPageOrThrow } from "@/lib/notebooks/access";
import { assertAndConsume, assertPlanAllows } from "@/lib/quotas";
import { handleApiError } from "@/lib/api-response";
import { AppError } from "@/lib/errors";
import { log } from "@/lib/log";
import { getEnv } from "@/lib/env";
import { getLanguageModel } from "@/lib/ai/provider";
import { buildNotebookSystemPrompt } from "@/lib/ai/prompts/notebook-agent";
import { detectLayoutIdFromText } from "@/lib/notebooks/layout-guides";
import {
  AGENT_MAX_OUTPUT_TOKENS,
  AGENT_MODES,
  BROWSER_RUN_SECONDS,
  maxTurnsForMode,
  tierForMode,
  type AgentMode,
} from "@/lib/ai/budget";
import { applyAgentLayout, deleteElementsForRun, type AgentPageInfo, type AppliedElement } from "@/lib/ai/apply";
import { buildNotebookTools } from "@/lib/ai/tools/notebook-tools";
import { buildDocumentTools } from "@/lib/ai/tools/document-tools";
import { buildBrowserTools } from "@/lib/browser/tools";
import { closeSessionQuietly } from "@/lib/browser/session-manager";
import { consumeBrowserSeconds } from "@/lib/browser/quota";
import { retrieveDocumentContext } from "@/lib/documents/retrieve";
import type { DocumentCitation } from "@/lib/documents/retrieve-core";

const AgentRequestSchema = z.object({
  notebookId: z.string().min(1),
  pageId: z.string().min(1),
  mode: z.enum(AGENT_MODES).default("chat"),
  pageSummary: z.string().max(8000).default(""),
  documentIds: z.array(z.string().min(1)).max(8).default([]),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(12000),
      }),
    )
    .min(1)
    .max(30),
  /** Image fallback only — PDFs are ingested and retrieved instead. */
  attachment: z
    .object({
      name: z.string().max(300),
      mimeType: z.string().max(120),
      base64: z.string().max(7_200_000),
    })
    .optional(),
});

type AgentInput = z.infer<typeof AgentRequestSchema>;

interface StreamController {
  enqueue: (chunk: string) => void;
}

/** Human-readable, bounded detail for a failed tool (zod path, AppError, etc.). */
function describeToolError(error: unknown): string {
  if (typeof error === "string") return error.slice(0, 500);
  if (error instanceof Error) {
    const extra =
      error.cause instanceof Error && error.cause.message !== error.message
        ? ` — ${error.cause.message}`
        : "";
    return `${error.message}${extra}`.slice(0, 500);
  }
  if (error && typeof error === "object") {
    const record = error as Record<string, unknown>;
    for (const key of ["message", "cause", "error", "detail", "issues"]) {
      const value = record[key];
      if (typeof value === "string" && value.trim()) return value.slice(0, 500);
      if (Array.isArray(value) && value.length > 0) {
        const issues = value
          .slice(0, 3)
          .map((issue) => {
            if (issue && typeof issue === "object") {
              const item = issue as Record<string, unknown>;
              const path = Array.isArray(item.path) ? item.path.join(".") : "";
              const message = typeof item.message === "string" ? item.message : "";
              return [path, message].filter(Boolean).join(": ");
            }
            return String(issue);
          })
          .filter(Boolean)
          .join("; ");
        if (issues) return issues.slice(0, 500);
      }
    }
    try {
      return JSON.stringify(record).slice(0, 500);
    } catch {
      return "Unserialisable tool error";
    }
  }
  return "Tool failed with an unknown error.";
}

function buildTools(params: {
  userId: string;
  notebookId: string;
  pageId: string;
  agentRunId: string;
  mode: AgentMode;
  documentIds: string[];
  emit: (event: unknown) => void;
  onCreatePage: (page: AgentPageInfo) => void;
}): { tools: ToolSet | undefined; startedSessions: Set<string> } {
  const startedSessions = new Set<string>();

  if (params.mode === "chat") {
    // Read-only mode: no notebook writes, no browser side effects.
    return { tools: undefined, startedSessions };
  }

  const tools: ToolSet = {};

  if (params.mode === "write") {
    Object.assign(
      tools,
      buildNotebookTools({
        userId: params.userId,
        notebookId: params.notebookId,
        pageId: params.pageId,
        agentRunId: params.agentRunId,
        createdPages: [],
      }),
    );
  }

  if (params.documentIds.length > 0) {
    Object.assign(tools, buildDocumentTools({ userId: params.userId, documentIds: params.documentIds }));
  }

  if (params.mode === "browser") {
    Object.assign(
      tools,
      buildBrowserTools({
        userId: params.userId,
        onSession: (session) => {
          startedSessions.add(session.sessionId);
          params.emit({
            type: "browser_session",
            sessionId: session.sessionId,
            liveViewUrl: session.liveViewUrl,
            status: "running",
            runId: session.runId,
            goal: session.goal,
          });
        },
      }),
      // Browser mode can also write findings to the page when asked.
      buildNotebookTools({
        userId: params.userId,
        notebookId: params.notebookId,
        pageId: params.pageId,
        agentRunId: params.agentRunId,
        createdPages: [],
      }),
    );
  }

  return { tools: Object.keys(tools).length > 0 ? tools : undefined, startedSessions };
}

function mapToolResult(params: {
  toolName: string;
  output: unknown;
  agentRunId: string;
  emit: (event: unknown) => void;
  onCreatePage: (page: AgentPageInfo) => void;
}): void {
  const output = params.output;
  if (!output || typeof output !== "object") return;
  const record = output as Record<string, unknown>;

  if (record.kind === "elements" && Array.isArray(record.elements)) {
    const elements = record.elements as AppliedElement[];
    const pages = Array.isArray(record.pages) ? (record.pages as AgentPageInfo[]) : [];
    for (const page of pages) {
      params.onCreatePage(page);
      params.emit({ type: "page_created", page });
    }
    if (elements.length > 0) {
      params.emit({
        type: "preview",
        runId: params.agentRunId,
        elements,
        pageIds: [...new Set(elements.map((element) => element.pageId))],
      });
    }
    if (record.droppedCount && Number(record.droppedCount) > 0) {
      params.emit({
        type: "notice",
        message: `${record.droppedCount} element(s) did not fit after creating the maximum pages.`,
        messageBn: "সর্বোচ্চ সংখ্যক পেজ তৈরির পরও কিছু কনটেন্ট বসানো যায়নি।",
      });
    }
    return;
  }

  if (record.kind === "update" && record.element && typeof record.element === "object") {
    params.emit({ type: "element_update", element: record.element });
    return;
  }

  if (record.kind === "page" && record.page && typeof record.page === "object") {
    const page = record.page as AgentPageInfo;
    params.onCreatePage(page);
    params.emit({ type: "page_created", page });
    return;
  }

  if (record.kind === "browser") {
    const sessionId = typeof record.sessionId === "string" ? record.sessionId : undefined;
    if (sessionId) {
      const liveViewUrl = typeof record.liveViewUrl === "string" ? record.liveViewUrl : "";
      params.emit({
        type: "browser_session",
        sessionId,
        liveViewUrl,
        status: typeof record.status === "string" ? record.status : "running",
        needsTakeControl: Boolean(record.needsTakeControl),
        runId: typeof record.runId === "string" ? record.runId : undefined,
      });
    }
    return;
  }

  // document_search and other tool outputs are streamed as generic results.
}

export async function POST(req: Request) {
  try {
    const { user } = await requireUser();
    const rawBody: unknown = await req.json();
    const input: AgentInput = AgentRequestSchema.parse(rawBody);

    const lastUserMessage = [...input.messages].reverse().find((message) => message.role === "user");
    const question = lastUserMessage?.content ?? "";
    const history = input.messages.slice(0, -1);
    const uniqueDocIds = [...new Set(input.documentIds)];

    const [notebook, pageLookup, retrieval] = await Promise.all([
      getNotebookOrThrow(user.id, input.notebookId),
      getPageOrThrow(user.id, input.pageId),
      uniqueDocIds.length > 0
        ? retrieveDocumentContext({
            userId: user.id,
            documentIds: uniqueDocIds,
            question,
            history,
          })
        : Promise.resolve({
            contextText: "",
            citations: [] as DocumentCitation[],
            chunksUsed: 0,
            documents: [] as { id: string; title: string; pageCount: number }[],
          }),
    ]);

    if (pageLookup.page.notebookId !== input.notebookId) {
      throw new AppError({
        code: "PAGE_NOT_FOUND",
        status: 404,
        messageBn: "পেজটি এই নোটবুকের নয়।",
        messageEn: "Page does not belong to this notebook.",
      });
    }

    if (uniqueDocIds.length > 0 && retrieval.documents.length !== uniqueDocIds.length) {
      throw new AppError({
        code: "DOCUMENT_NOT_FOUND",
        status: 403,
        messageBn: "সংযুক্ত ডকুমেন্টগুলোর একটি বা একাধিক আপনার নয়।",
        messageEn: "One or more attached documents do not belong to you.",
      });
    }
    const { page } = pageLookup;

    // Quota is consumed before any tokens are spent (using prefetched user to avoid duplicate DB read).
    if (input.mode === "browser") {
      await assertPlanAllows(user.id, "browser", { prefetchedUser: user });
      await Promise.all([
        assertAndConsume(user.id, "ai_chat", {
          amount: 1,
          notebookId: input.notebookId,
          prefetchedUser: user,
        }),
        consumeBrowserSeconds(user.id, BROWSER_RUN_SECONDS, Promise.resolve(user)),
      ]);
    } else {
      await assertAndConsume(user.id, "ai_chat", {
        amount: 1,
        notebookId: input.notebookId,
        prefetchedUser: user,
      });
    }

    // Use sonnet tier (`gemini-3.5-flash` / Claude Sonnet) for `write` and `browser`
    // where accurate structured tool calls matter, while `chat` stays on `haiku`
    // (`gemini-3.5-flash-lite`) for fast Q&A.
    const env = getEnv();
    const hasPremiumModel =
      Boolean(env.AI_BASE_URL && env.AI_API_KEY) ||
      Boolean(env.ANTHROPIC_API_KEY) ||
      Boolean(env.GOOGLE_GENERATIVE_AI_API_KEY);
    const tier = hasPremiumModel ? tierForMode(input.mode) : "haiku";
    const { model, provider, modelId } = getLanguageModel(tier);
    const runId = crypto.randomUUID();
    const maxTurns = maxTurnsForMode(input.mode);

    const db = getDb();
    const insertRunPromise = db
      .insert(agentRuns)
      .values({
        id: runId,
        userId: user.id,
        notebookId: input.notebookId,
        pageId: input.pageId,
        mode: input.mode,
        model: modelId,
        status: "running",
        toolCallCount: 0,
      })
      .catch((err: unknown) => {
        log.warn("Failed to insert initial agent run", {
          runId,
          error: err instanceof Error ? err.message : String(err),
        });
      });

    const detectedLayoutId = detectLayoutIdFromText(
      [...input.messages].reverse().find((m) => m.role === "user")?.content ?? "",
    );

    const docProfile = user.settings?.documentProfile;
    const system = buildNotebookSystemPrompt({
      mode: input.mode,
      pageSummary: input.pageSummary,
      notebookTitle: notebook.title,
      pageNumber: page.pageNumber,
      documentContext: retrieval.contextText,
      citations: retrieval.citations,
      userProfile: {
        fullNameEn: docProfile?.fullNameEn || user.name,
        fullNameBn: docProfile?.fullNameBn,
        phone: docProfile?.phone,
        email: docProfile?.email || user.email,
        address: docProfile?.address,
        organization: docProfile?.organization,
        designation: docProfile?.designation,
        guardianName: docProfile?.guardianName,
      },
      currentDate: new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Dhaka",
        dateStyle: "long",
      }).format(new Date()),
      targetLayoutId: detectedLayoutId,
    });

    const modelMessages = input.messages.map((message, index) => {
      const isLast = index === input.messages.length - 1;
      const isImage =
        isLast &&
        message.role === "user" &&
        input.attachment &&
        input.attachment.mimeType.startsWith("image/");
      if (isImage && input.attachment) {
        return {
          role: "user" as const,
          content: [
            { type: "text" as const, text: message.content },
            {
              type: "file" as const,
              data: input.attachment.base64,
              mediaType: input.attachment.mimeType,
            },
          ],
        };
      }
      return { role: message.role, content: message.content };
    });

    /* ─────────────── client event queue (flushes immediately during streams) ─────────────── */
    const pending: string[] = [];
    let controllerRef: StreamController | null = null;
    const flush = (): void => {
      if (!controllerRef) return;
      while (pending.length > 0) {
        const next = pending.shift();
        if (!next) break;
        controllerRef.enqueue(next);
      }
    };
    const emit = (event: unknown): void => {
      pending.push(`${JSON.stringify(event)}\n`);
      flush();
    };

    const createdPages: AgentPageInfo[] = [];
    const onCreatePage = (created: AgentPageInfo): void => {
      if (!createdPages.some((existing) => existing.id === created.id)) createdPages.push(created);
    };

    const built = buildTools({
      userId: user.id,
      notebookId: input.notebookId,
      pageId: input.pageId,
      agentRunId: runId,
      mode: input.mode,
      documentIds: input.documentIds,
      emit,
      onCreatePage,
    });

    const keptSessions = new Set<string>();
    let finalizePromise: Promise<void> | null = null;

    const finalize = (
      status: "success" | "failed" | "aborted",
      usage?: { inputTokens?: number; outputTokens?: number },
      toolCalls?: number,
      errorMessage?: string,
    ): Promise<void> => {
      if (finalizePromise) return finalizePromise;
      finalizePromise = (async () => {
      await insertRunPromise;
      await db
        .update(agentRuns)
        .set({
          status,
          inputTokens: usage?.inputTokens ?? 0,
          outputTokens: usage?.outputTokens ?? 0,
          toolCallCount: toolCalls ?? 0,
          pagesWritten: createdPages.length,
          error: errorMessage?.slice(0, 500) ?? null,
          finishedAt: new Date(),
        })
        .where(and(eq(agentRuns.id, runId), eq(agentRuns.userId, user.id)))
        .catch((err: unknown) => {
          log.warn("Failed to finalise agent run", {
            error: err instanceof Error ? err.message : String(err),
          });
        });

      // Close every browser session unless it is waiting for the user.
      for (const sessionId of built.startedSessions) {
        if (keptSessions.has(sessionId)) continue;
        await closeSessionQuietly(user.id, sessionId);
      }
      })();
      return finalizePromise;
    };

    const activeTools =
      input.mode === "write" && detectedLayoutId && built.tools
        ? {
            insert_layout: built.tools.insert_layout,
            update_element: built.tools.update_element,
          }
        : built.tools;

    const streamAttempt = (
      selectedModel: typeof model,
      selectedProvider: typeof provider,
      useThinking = true,
      temp = 0.3,
      forceInsertLayout = false,
    ) =>
      streamText({
        model: selectedModel,
        system,
        messages: modelMessages,
        tools: activeTools,
        ...(forceInsertLayout && activeTools && "insert_layout" in activeTools
          ? { toolChoice: { type: "tool" as const, toolName: "insert_layout" as const } }
          : {}),
        stopWhen: activeTools ? stepCountIs(maxTurns) : undefined,
        maxOutputTokens: input.mode === "write" ? 4096 : AGENT_MAX_OUTPUT_TOKENS,
        temperature: temp,
        maxRetries: 1,
        providerOptions:
          useThinking && selectedProvider === "google"
            ? {
                google: {
                  thinkingConfig: {
                    thinkingLevel: (input.mode === "browser" ? "low" : "minimal") as "low" | "minimal",
                  },
                },
              }
            : undefined,
        abortSignal: AbortSignal.any([req.signal, AbortSignal.timeout(25_000)]),
        onFinish: async (event) => {
          const toolCalls = event.steps.reduce(
            (total, step) => total + step.toolCalls.length,
            0,
          );
          await finalize(
            "success",
            { inputTokens: event.usage.inputTokens ?? 0, outputTokens: event.usage.outputTokens ?? 0 },
            toolCalls,
          );
        },
        onAbort: async () => {
          await finalize("aborted", undefined, 0);
        },
      });

    let result = streamAttempt(model, provider);

    emit({
      type: "citations",
      citations: retrieval.citations,
      documents: retrieval.documents,
      runId,
    });

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        controllerRef = {
          enqueue: (chunk: string) => {
            try {
              controller.enqueue(encoder.encode(chunk));
            } catch {
              // Stream already closed by the client abort — ignore.
            }
          },
        };
        const pump = setInterval(flush, 180);
        flush();

        let status: "success" | "failed" | "aborted" = "success";
        let errorMessage: string | undefined;
        let toolCalls = 0;
        let emittedTextChars = 0;
        let wroteToCanvas = false;

        const consumeStream = async (streamRes: typeof result) => {
          for await (const part of streamRes.fullStream) {
            flush();

            if (part.type === "text-delta") {
              if (part.text) {
                emittedTextChars += part.text.trim().length;
                emit({ type: "text", delta: part.text });
              }
            } else if (part.type === "tool-call") {
              toolCalls++;
              emit({ type: "tool_call", toolName: part.toolName });
            } else if (part.type === "tool-result") {
              mapToolResult({
                toolName: part.toolName,
                output: part.output,
                agentRunId: runId,
                emit,
                onCreatePage,
              });
              const output = part.output;
              if (output && typeof output === "object") {
                const record = output as Record<string, unknown>;
                if (
                  record.ok === true &&
                  (record.kind === "elements" || record.kind === "update")
                ) {
                  wroteToCanvas = true;
                }
                if (record.kind === "browser" && record.needsTakeControl && typeof record.sessionId === "string") {
                  keptSessions.add(record.sessionId);
                }
              }
              emit({ type: "tool_result", toolName: part.toolName, output: part.output });
            } else if (part.type === "tool-error") {
              const detail = describeToolError(part.error);
              log.warn("Agent tool failed (model will retry)", {
                runId,
                toolName: part.toolName,
                detail,
              });
              emit({
                type: "tool_retry",
                toolName: part.toolName,
              });
            } else if (part.type === "finish-step" && part.finishReason === "error") {
              log.warn("Agent step finished with provider error", {
                runId,
                rawFinishReason: part.rawFinishReason,
              });
            } else if (part.type === "error") {
              const message =
                part.error instanceof Error ? part.error.message : "The AI provider returned an error.";
              errorMessage = message;
              emit({
                type: "error",
                message,
                messageBn: "AI থেকে উত্তর আনতে সমস্যা হয়েছে। আবার চেষ্টা করুন।",
              });
            }
            flush();
          }
        };

        try {
          await consumeStream(result);

          if (status === "success" && emittedTextChars === 0 && !wroteToCanvas && !errorMessage && !req.signal.aborted) {
            // Retry once cleanly without thinkingConfig; force insert_layout when a target template was detected.
            const fallback = getLanguageModel("fast");
            result = streamAttempt(fallback.model, fallback.provider, false, 0.5, Boolean(detectedLayoutId));
            await consumeStream(result);
          }

          if (status === "success" && emittedTextChars === 0 && !errorMessage) {
            let appliedSkeletonFallback = false;
            if (!wroteToCanvas && input.mode === "write" && detectedLayoutId) {
              const applied = await applyAgentLayout({
                userId: user.id,
                notebookId: input.notebookId,
                pageId: input.pageId,
                agentRunId: runId,
                layoutId: detectedLayoutId,
                pagesAlreadyCreated: createdPages.length,
              });
              for (const created of applied.pages) {
                onCreatePage(created);
                emit({ type: "page_created", page: created });
              }
              if (applied.elements.length > 0) {
                wroteToCanvas = true;
                appliedSkeletonFallback = true;
                emit({
                  type: "preview",
                  runId,
                  elements: applied.elements,
                  pageIds: [...new Set(applied.elements.map((el) => el.pageId))],
                });
              }
            }

            if (wroteToCanvas) {
              emit({
                type: "text",
                delta: appliedSkeletonFallback
                  ? "নির্ধারিত টেমপ্লেট পেজে যোগ করা হয়েছে।"
                  : "নির্ধারিত টেমপ্লেট অনুযায়ী কনটেন্ট পেজে সাজানো হয়েছে।",
              });
            } else {
              emit({
                type: "error",
                message: "AI completed without generating output.",
                messageBn: "AI থেকে কোনো উত্তর আসেনি। অনুগ্রহ করে আবার চেষ্টা করুন।",
              });
            }
          }
        } catch (err) {
          const message = err instanceof Error ? err.message : "Streaming error";
          const userAborted = req.signal.aborted;
          const timedOut = !userAborted && (err instanceof DOMException && err.name === "TimeoutError" || /timeout|timed out|abort/i.test(message));
          status = userAborted ? "aborted" : "failed";
          errorMessage = timedOut ? "AI request timed out" : message;
          if (!userAborted) {
            emit({
              type: "error",
              message: errorMessage,
              messageBn: timedOut
                ? "AI থেকে উত্তর আসতে বেশি সময় লাগছে। অনুগ্রহ করে আবার চেষ্টা করুন।"
                : "উত্তর তৈরির সময় সমস্যা হয়েছে। আবার চেষ্টা করুন।",
            });
          }
        } finally {
          clearInterval(pump);
          flush();

          if (status === "success") {
            let usage: { inputTokens?: number; outputTokens?: number } | undefined;
            try {
              const resolved = await result.usage;
              usage = {
                inputTokens: resolved.inputTokens ?? 0,
                outputTokens: resolved.outputTokens ?? 0,
              };
            } catch {
              usage = undefined;
            }
            await finalize("success", usage, toolCalls);
          } else {
            await finalize(status === "aborted" ? "aborted" : "failed", undefined, toolCalls, errorMessage);
          }

          emit({
            type: "done",
            status,
            runId,
            citations: retrieval.citations,
            createdPages,
            provider,
          });
          flush();
          controllerRef = null;
          try {
            controller.close();
          } catch {
            // already closed
          }
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

/**
 * Cleanup for a discarded preview: removes only elements written by this run
 * that the user chose not to keep. Ownership is enforced twice (user id + run
 * id belong to that user).
 */
export async function DELETE(req: Request) {
  try {
    const { user } = await requireUser();
    const url = new URL(req.url);
    const runId = url.searchParams.get("runId");
    if (!runId) {
      return Response.json(
        { error: { code: "VALIDATION_ERROR", message: "runId is required" } },
        { status: 400 },
      );
    }
    const deleted = await deleteElementsForRun(user.id, runId);
    return Response.json({ ok: true, deleted });
  } catch (err) {
    return handleApiError(err);
  }
}

import "server-only";
import { generateText } from "ai";
import { and, eq, isNull, lt, max, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  agentRuns,
  browserSessions,
  notebooks,
  pageElements,
  pages,
  scheduledTasks,
  taskRuns,
} from "@/db/schema";
import { getLanguageModel } from "@/lib/ai/provider";
import { MAX_PAGES_PER_RUN } from "@/lib/ai/budget";
import { getEnv } from "@/lib/env";
import { markdownToElements } from "@/lib/notebooks/element-factory";
import { deduplicateCanvasElements, placeElementsNonOverlapping } from "@/lib/notebooks/placement";
import { COVER_PRESETS } from "@/lib/notebooks/templates";
import { assertAndConsume, assertPlanAllows } from "@/lib/quotas";
import { nextRunAt } from "@/lib/cron/cron-expr";
import { AppError } from "@/lib/errors";
import { log } from "@/lib/log";

/** Hard ceiling for one scheduled run (CloudHike Jobs callbacks time out too). */
const RUN_BUDGET_MS = 90_000;
const RESEARCH_TIMEOUT_MS = 12_000;
const IDLE_BROWSER_MS = 2 * 60 * 1000;

export type ScheduledRunStatus = "success" | "failed" | "skipped";

export interface RunScheduledOptions {
  /** "cron" for the due-task sweep, "manual" for Run Now, "cloudhike" for Jobs. */
  trigger?: "cron" | "manual" | "cloudhike";
  /** Deterministic idempotency key supplied by the caller (preferred for cron). */
  idempotencyKey?: string;
  /** The instant this run was scheduled for (used for idempotency + audit). */
  scheduledFor?: Date;
}

export interface ScheduledRunResult {
  ok: boolean;
  runId: string;
  status: ScheduledRunStatus;
  generatedNotebookId: string | null;
  summary: string | null;
  error: string | null;
  skippedReason?: string;
}

/* ────────────────────────── optional browser modules ────────────────────────── */

type BrowserTaskRunner = (
  userId: string,
  task: string,
  opts: { signal?: AbortSignal; goal?: string },
) => Promise<unknown>;

/**
 * `@/lib/browser/agent-task` is owned by the browser/AI track and may not be
 * present in every deployment. Resolved dynamically so the web bundle never
 * hard-fails and scheduled runs degrade to a plain fetch.
 */
async function loadBrowserTaskRunner(): Promise<BrowserTaskRunner | null> {
  try {
    const specifier = ["@/lib/browser", "agent-task"].join("/");
    const loaded: unknown = await import(/* @vite-ignore */ specifier);
    const parsed = z
      .object({ runBrowserTask: z.custom<BrowserTaskRunner>((value) => typeof value === "function") })
      .safeParse(loaded);
    return parsed.success ? parsed.data.runBrowserTask : null;
  } catch {
    return null;
  }
}

async function loadOptionalFunction(
  moduleName: "session-manager",
  exportName: "reapIdleSessions" | "closeSessionForUser",
): Promise<((arg: string) => Promise<unknown>) | null> {
  try {
    const specifier = ["@/lib/browser", moduleName].join("/");
    const loaded: unknown = await import(/* @vite-ignore */ specifier);
    const record: Record<string, unknown> =
      typeof loaded === "object" && loaded !== null ? { ...loaded } : {};
    const parsed = z
      .custom<(arg: string) => Promise<unknown>>((value) => typeof value === "function")
      .safeParse(record[exportName]);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/* ───────────────────────────── research gathering ───────────────────────────── */

function extractResearchText(value: unknown): string | null {
  if (typeof value === "string") return value.slice(0, 8_000);
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  for (const key of ["summary", "text", "markdown", "result", "output", "excerpt"]) {
    const field = record[key];
    if (typeof field === "string" && field.trim()) return field.slice(0, 8_000);
  }
  return null;
}

function firstUrl(text: string): string | null {
  const match = text.match(/https?:\/\/[^\s<>"')]+/i);
  if (!match) return null;
  try {
    const url = new URL(match[0]);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

async function simpleWebFetch(url: string, signal: AbortSignal): Promise<string | null> {
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": "PLAgenticNotebookScheduler/1.0" },
      cache: "no-store",
      signal: AbortSignal.any([signal, AbortSignal.timeout(RESEARCH_TIMEOUT_MS)]),
    });
    if (!response.ok) return null;
    const html = await response.text();
    const text = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return text ? text.slice(0, 6_000) : null;
  } catch {
    return null;
  }
}

interface ResearchResult {
  text: string | null;
  source: "browser" | "fetch" | "none";
}

async function gatherResearch(params: {
  userId: string;
  taskPrompt: string;
  browserEnabled: boolean;
  signal: AbortSignal;
}): Promise<ResearchResult> {
  if (params.browserEnabled) {
    const runner = await loadBrowserTaskRunner();
    if (runner) {
      try {
        const output = await runner(params.userId, params.taskPrompt, {
          signal: params.signal,
          goal: params.taskPrompt,
        });
        const text = extractResearchText(output);
        if (text) return { text, source: "browser" };
      } catch (err) {
        log.warn("Scheduled browser research failed; falling back to fetch", {
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
  }

  const url = firstUrl(params.taskPrompt);
  if (url) {
    const text = await simpleWebFetch(url, params.signal);
    if (text) return { text, source: "fetch" };
  }

  return { text: null, source: "none" };
}

/* ───────────────────────────── browser cleanup ───────────────────────────── */

/** Best-effort: closes idle provider sessions and marks stale rows closed. */
export async function reapIdleSessions(): Promise<number> {
  const reaper = await loadOptionalFunction("session-manager", "reapIdleSessions");
  if (reaper) {
    try {
      const result = await reaper("");
      return typeof result === "number" ? result : 0;
    } catch (err) {
      log.warn("reapIdleSessions failed", {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  // DB-only fallback: never leave "running" sessions forever.
  const cutoff = new Date(Date.now() - IDLE_BROWSER_MS);
  const closed = await getDb()
    .update(browserSessions)
    .set({ status: "closed", closedAt: new Date() })
    .where(
      and(
        eq(browserSessions.status, "running"),
        lt(browserSessions.lastActivityAt, cutoff),
        isNull(browserSessions.closedAt),
      ),
    )
    .returning({ id: browserSessions.id });
  return closed.length;
}

async function closeSessionForUser(userId: string): Promise<void> {
  const closer = await loadOptionalFunction("session-manager", "closeSessionForUser");
  if (closer) {
    try {
      await closer(userId);
      return;
    } catch {
      // fall through to the DB cleanup
    }
  }
  await getDb()
    .update(browserSessions)
    .set({ status: "closed", closedAt: new Date() })
    .where(
      and(
        eq(browserSessions.userId, userId),
        isNull(browserSessions.closedAt),
        eq(browserSessions.status, "running"),
      ),
    );
}

/* ───────────────────────────── notebook writers ───────────────────────────── */

function formatDhakaDate(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function buildSystemPrompt(language: string): string {
  const languageInstruction =
    language === "bn"
      ? "Write the entire note in clear Bangla."
      : language === "en"
        ? "Write the entire note in English."
        : "Write in a clear Bangla-English hybrid style (English headings + Bangla explanation).";

  return [
    "You are an autonomous research & study assistant for PL Agentic Notebook.",
    languageInstruction,
    "Produce a cohesive, high-signal markdown notebook note:",
    "1. One clear `# Title` heading at the top.",
    "2. A short 2-sentence `> Executive Summary` blockquote highlighting the key takeaway.",
    "3. Focused `##` sections with concise bullets, structured `- [ ]` action checklists when useful, or a clean Markdown table (`| ... |`) for comparisons/plans.",
    "4. A short `## Sources / Further reading` section only when research context with real URLs was provided.",
    "Never repeat the same heading, bullet, or paragraph twice. Never fabricate URLs, stats, or citations not present in the instruction or research context. Keep total length under 900 words and never output raw HTML or image markdown.",
  ].join("\n");
}

/* ───────────────────────────── main entry ───────────────────────────── */

async function findExistingRun(idempotencyKey: string): Promise<typeof taskRuns.$inferSelect | null> {
  const [existing] = await getDb()
    .select()
    .from(taskRuns)
    .where(eq(taskRuns.idempotencyKey, idempotencyKey))
    .limit(1);
  return existing ?? null;
}

function resultFromRow(row: typeof taskRuns.$inferSelect): ScheduledRunResult {
  const status: ScheduledRunStatus =
    row.status === "success" ? "success" : row.status === "skipped" ? "skipped" : "failed";
  return {
    ok: status === "success",
    runId: row.id,
    status,
    generatedNotebookId: row.generatedNotebookId ?? null,
    summary: row.summary ?? null,
    error: row.error ?? null,
  };
}

/**
 * Executes one scheduled agent task end-to-end.
 *
 * The caller (cron sweep / Run Now route / worker) is responsible for
 * authenticating the request; this function enforces quotas itself, so it is
 * safe to call from any trusted trigger.
 */
export async function runScheduledTask(
  taskId: string,
  opts: RunScheduledOptions = {},
): Promise<ScheduledRunResult> {
  const db = getDb();
  const [task] = await db
    .select()
    .from(scheduledTasks)
    .where(eq(scheduledTasks.id, taskId))
    .limit(1);

  if (!task) {
    throw new AppError({
      code: "SCHEDULE_NOT_FOUND",
      status: 404,
      messageBn: "শিডিউল করা টাস্কটি পাওয়া যায়নি।",
      messageEn: "Scheduled task not found.",
    });
  }

  const scheduledFor = opts.scheduledFor ?? task.nextRunAt ?? new Date();
  const idempotencyKey =
    opts.idempotencyKey ??
    (opts.trigger === "manual"
      ? `${task.id}:manual:${crypto.randomUUID()}`
      : `${task.id}:${scheduledFor.toISOString()}`);

  const existingRun = await findExistingRun(idempotencyKey);
  if (existingRun) {
    return resultFromRow(existingRun);
  }

  const runId = crypto.randomUUID();
  try {
    await db.insert(taskRuns).values({
      id: runId,
      taskId: task.id,
      userId: task.userId,
      status: "running",
      scheduledFor,
      idempotencyKey,
    });
  } catch {
    // Unique violation: another worker claimed this exact occurrence first.
    const raced = await findExistingRun(idempotencyKey);
    if (raced) return resultFromRow(raced);
    throw new AppError({
      code: "RUN_CONFLICT",
      status: 409,
      messageBn: "এই রানটি ইতিমধ্যে শুরু হয়েছে।",
      messageEn: "This run is already in progress.",
    });
  }

  const finish = async (params: {
    status: ScheduledRunStatus;
    generatedNotebookId?: string | null;
    summary?: string | null;
    error?: string | null;
  }): Promise<ScheduledRunResult> => {
    const generatedNotebookId = params.generatedNotebookId ?? null;
    await db
      .update(taskRuns)
      .set({
        status: params.status,
        generatedNotebookId,
        summary: params.summary ?? null,
        error: params.error ?? null,
        finishedAt: new Date(),
      })
      .where(eq(taskRuns.id, runId));

    const upcoming = nextRunAt(task.cron, task.timezone) ?? null;
    await db
      .update(scheduledTasks)
      .set({
        lastRunAt: new Date(),
        lastStatus: params.status,
        lastError: params.error ?? null,
        nextRunAt: upcoming,
        updatedAt: new Date(),
      })
      .where(eq(scheduledTasks.id, task.id));

    return {
      ok: params.status === "success",
      runId,
      status: params.status,
      generatedNotebookId,
      summary: params.summary ?? null,
      error: params.error ?? null,
    };
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), RUN_BUDGET_MS);

  try {
    // Server-side quota enforcement (BYO users are recorded but never blocked).
    try {
      await assertAndConsume(task.userId, "ai_chat");
    } catch (quotaErr) {
      if (quotaErr instanceof AppError && quotaErr.status === 402) {
        return await finish({
          status: "skipped",
          error: quotaErr.messageEn,
          summary: "Skipped: AI quota exhausted.",
        });
      }
      throw quotaErr;
    }

    const research = await gatherResearch({
      userId: task.userId,
      taskPrompt: task.prompt,
      browserEnabled: task.browserEnabled,
      signal: controller.signal,
    });

    const env = getEnv();
    const hasPremiumModel = Boolean(env.AI_BASE_URL && env.AI_API_KEY) || Boolean(env.ANTHROPIC_API_KEY);
    const { model, modelId } = getLanguageModel(hasPremiumModel ? "sonnet" : "haiku");

    const researchBlock = research.text
      ? `\n\nResearch context (${research.source}):\n"""\n${research.text}\n"""`
      : "";

    const { text } = await generateText({
      model,
      system: buildSystemPrompt(task.language),
      prompt: `Scheduled task: ${task.title}\n\nInstruction:\n${task.prompt}${researchBlock}`,
      abortSignal: controller.signal,
    });

    const markdown = text.trim();
    if (!markdown) {
      return await finish({
        status: "failed",
        error: "The model returned an empty note.",
      });
    }

    // Resolve the target notebook. New-notebook creation respects the plan and
    // reuses its Page 1 directly so we never leave an empty blank Page 1.
    let notebookId = task.targetNotebookId ?? null;
    let firstPageId: string | null = null;
    if (task.createNewNotebook) {
      try {
        await assertPlanAllows(task.userId, "create_notebook");
        const createdId = crypto.randomUUID();
        firstPageId = crypto.randomUUID();
        await db.insert(notebooks).values({
          id: createdId,
          userId: task.userId,
          title: `${task.title} (${formatDhakaDate(new Date())})`,
          category: "study",
          coverUrl: COVER_PRESETS[1].gradient,
          coverKind: "preset",
          defaultTemplate: "lined",
          pageCount: 1,
        });
        await db.insert(pages).values({
          id: firstPageId,
          notebookId: createdId,
          pageNumber: 1,
          template: "lined",
        });
        notebookId = createdId;
      } catch (notebookErr) {
        firstPageId = null;
        // NOTEBOOK_LIMIT: fall back to the existing target notebook if any.
        if (quotaError(notebookErr)) {
          notebookId = task.targetNotebookId ?? null;
          if (!notebookId) {
            return await finish({
              status: "skipped",
              error:
                "Notebook limit reached, and this schedule has no target notebook. Upgrade or connect your own backend.",
              summary: "Skipped: notebook limit reached.",
            });
          }
        } else {
          throw notebookErr;
        }
      }
    }

    if (!notebookId) {
      return await finish({
        status: "failed",
        error: "No target notebook is available for this schedule.",
      });
    }

    const template = "lined";
    const [lastPage] = await db
      .select({ value: max(pages.pageNumber) })
      .from(pages)
      .where(eq(pages.notebookId, notebookId));

    let nextNum = Number(lastPage?.value ?? 0) + 1;
    const pageId = firstPageId ?? crypto.randomUUID();
    let pageNumber = firstPageId ? 1 : nextNum++;
    if (!firstPageId) {
      await db.insert(pages).values({ id: pageId, notebookId, pageNumber, template });
    }

    const converted = markdownToElements({
      markdown,
      pageId,
      existing: [],
      template,
    });

    const firstPageElements = deduplicateCanvasElements(converted.placed, []);
    const allElements = [...firstPageElements];
    let remaining = deduplicateCanvasElements(converted.overflowed, firstPageElements);
    let pagesWritten = 1;

    while (remaining.length > 0 && pagesWritten < MAX_PAGES_PER_RUN) {
      const extraPageId = crypto.randomUUID();
      pageNumber = nextNum++;
      await db.insert(pages).values({ id: extraPageId, notebookId, pageNumber, template });

      const moved = remaining.map((el) => ({
        ...el,
        id: crypto.randomUUID(),
        pageId: extraPageId,
      }));
      const pageResult = placeElementsNonOverlapping({
        existing: [],
        incoming: moved,
        template,
      });
      allElements.push(...pageResult.placed);
      remaining = pageResult.overflowed;
      pagesWritten++;
    }

    if (allElements.length > 0) {
      await db.insert(pageElements).values(
        allElements.map((element) => ({
          id: element.id,
          pageId: element.pageId,
          userId: task.userId,
          type: element.type,
          x: element.x,
          y: element.y,
          width: element.width,
          height: element.height,
          rotation: element.rotation,
          zIndex: element.zIndex,
          content: element.content,
          style: element.style,
          createdBy: "agent",
        })),
      );
    }

    const [pageCountRow] = await db
      .select({ value: max(pages.pageNumber) })
      .from(pages)
      .where(eq(pages.notebookId, notebookId));

    await db
      .update(notebooks)
      .set({
        pageCount: Number(pageCountRow?.value ?? pageNumber),
        elementCount: sql`${notebooks.elementCount} + ${allElements.length}`,
        updatedAt: new Date(),
      })
      .where(eq(notebooks.id, notebookId));

    const summary = markdown
      .replace(/[#*_>`]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 240);

    const agentRunId = crypto.randomUUID();
    await db.insert(agentRuns).values({
      id: agentRunId,
      userId: task.userId,
      notebookId,
      pageId,
      taskRunId: runId,
      mode: "scheduled",
      model: modelId,
      status: "success",
      pagesWritten,
      toolCallCount: research.source === "none" ? 0 : 1,
      finishedAt: new Date(),
    });

    await db
      .update(taskRuns)
      .set({ agentRunId })
      .where(eq(taskRuns.id, runId));

    return await finish({
      status: "success",
      generatedNotebookId: notebookId,
      summary,
    });
  } catch (err) {
    const aborted = controller.signal.aborted;
    const message = aborted
      ? `Run exceeded the ${Math.round(RUN_BUDGET_MS / 1000)}s budget.`
      : err instanceof Error
        ? err.message
        : "Task execution failed";

    log.error("Scheduled task failed", { taskId: task.id, runId, error: message });

    try {
      await db.insert(agentRuns).values({
        id: crypto.randomUUID(),
        userId: task.userId,
        taskRunId: runId,
        mode: "scheduled",
        model: "unknown",
        status: "failed",
        error: message,
        finishedAt: new Date(),
      });
    } catch {
      // best-effort audit row
    }

    return await finish({ status: "failed", error: message });
  } finally {
    clearTimeout(timeout);
    await closeSessionForUser(task.userId).catch(() => undefined);
  }
}

function quotaError(err: unknown): boolean {
  return err instanceof AppError && err.status === 402;
}

/** Backwards-compatible alias used by existing routes/worker. */
export const executeScheduledTask = runScheduledTask;

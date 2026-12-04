import "server-only";
import { log } from "@/lib/log";
import { safeFetchText, UnsafeUrlError } from "@/lib/browser/safe-url";
import {
  createBrowserbaseAgentRun,
  describeRunResult,
  ensureUserBrowserContext,
  extractPauseQuestion,
  extractRunText,
  getBrowserbaseAgentRun,
  getBrowserbaseLiveUrl,
  isBrowserbaseConfigured,
  listBrowserbaseRunMessages,
  releaseBrowserbaseSession,
  type BrowserbaseAgentRun,
} from "@/lib/browser/browserbase";
import {
  recordSession,
  refreshSessionLiveUrl,
  rememberSessionRun,
  setSessionStatus,
  touchSession,
  updateSessionLiveUrl,
} from "@/lib/browser/session-manager";

export const DEFAULT_PAUSE_WHEN =
  "Pause when the site needs the user to log in, sign up, enter a 2FA/OTP code, " +
  "solve a CAPTCHA or any other human verification, or when a payment/irreversible " +
  "action needs explicit approval. Ask a short question describing exactly what the user must do.";

export interface BrowserTaskSessionInfo {
  sessionId: string;
  liveViewUrl: string;
}

export interface BrowserTaskResult {
  ok: boolean;
  result: string;
  sessionId?: string;
  liveViewUrl?: string;
  status?: string;
  needsTakeControl?: boolean;
  runId?: string;
  error?: string;
}

export interface RunBrowserTaskOptions {
  maxSeconds?: number;
  onSession?: (info: BrowserTaskSessionInfo) => void;
  /** Extra context (goal / previous URL) prepended to the task. */
  contextId?: string;
  pauseWhen?: string;
  closeOnFinish?: boolean;
}

const MIN_POLL_MS = 300;
const MAX_POLL_MS = 800;
const MAX_TOTAL_MS = 90_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractFirstUrl(text: string): string | null {
  const match = text.match(/https?:\/\/[^\s<>"')\]]+/i);
  return match?.[0] ?? null;
}

async function plainFetchFallback(task: string): Promise<BrowserTaskResult> {
  const url = extractFirstUrl(task);
  if (!url) {
    return {
      ok: false,
      status: "fallback",
      result:
        "ক্লাউড ব্রাউজার কনফিগার করা নেই এবং কোনো URL পাওয়া যায়নি। (Cloud browser is not configured and no URL was found.)",
    };
  }

  try {
    const page = await safeFetchText(url, { timeoutMs: 8000, maxBytes: 512 * 1024 });
    const text = stripHtml(page.text).slice(0, 6000);
    return {
      ok: page.status < 400,
      status: `http_${page.status}`,
      result: text || "Page had no readable text.",
    };
  } catch (err) {
    return {
      ok: false,
      status: "fallback_error",
      result: err instanceof UnsafeUrlError ? err.message : "Could not fetch the page.",
    };
  }
}

/**
 * Runs one Browserbase Agent step (or a plain-fetch fallback) and polls it to a
 * terminal state quickly (300–800 ms backoff, ≤ 60 s by default).
 *
 * The session is released when the run finishes. It stays open when the run
 * paused for human input, so the UI can offer Take Control + Continue.
 */
export async function runBrowserAgentStep(
  userId: string,
  task: string,
  opts: RunBrowserTaskOptions = {},
): Promise<BrowserTaskResult> {
  if (!isBrowserbaseConfigured()) {
    return plainFetchFallback(task);
  }

  let contextId = opts.contextId;
  try {
    contextId = contextId ?? (await ensureUserBrowserContext(userId));
  } catch (err) {
    log.warn("Browserbase context unavailable; using fetch fallback", {
      error: err instanceof Error ? err.message : String(err),
    });
    return plainFetchFallback(task);
  }

  const maxTotalMs = Math.min(MAX_TOTAL_MS, Math.max(10, opts.maxSeconds ?? 60) * 1000);
  const startedAt = Date.now();

  let run: BrowserbaseAgentRun;
  try {
    run = await createBrowserbaseAgentRun({
      task,
      contextId,
      pauseWhen: opts.pauseWhen ?? DEFAULT_PAUSE_WHEN,
    });
  } catch (err) {
    log.warn("Browserbase agent run failed to start", {
      error: err instanceof Error ? err.message : String(err),
    });
    return plainFetchFallback(task);
  }

  let lastStatus = run.status;
  let sessionId = run.sessionId;
  let liveViewUrl = "";
  let announced = false;

  const announce = async (): Promise<void> => {
    if (!sessionId || announced) return;
    announced = true;
    rememberSessionRun(sessionId, run.runId);
    const refreshed = await getBrowserbaseLiveUrl(sessionId).catch(() => "");
    liveViewUrl = refreshed;
    await recordSession({
      userId,
      providerSessionId: sessionId,
      liveViewUrl: refreshed || null,
      contextId,
      goal: task.slice(0, 200),
      status: "running",
    }).catch(() => undefined);
    opts.onSession?.({ sessionId, liveViewUrl });
  };

  const closeSession = async (status: "closed" | "error"): Promise<void> => {
    if (!sessionId) return;
    if (opts.closeOnFinish === false && status !== "error") return;
    await releaseBrowserbaseSession(sessionId).catch(() => false);
    await setSessionStatus(sessionId, status).catch(() => undefined);
  };

  try {
    while (true) {
      lastStatus = run.status;
      if (run.sessionId) sessionId = run.sessionId;

      if (sessionId) {
        await announce();
        await touchSession(sessionId).catch(() => undefined);
      }

      if (run.status === "COMPLETED") {
        const messages = await listBrowserbaseRunMessages(run.runId, 40)
          .then((result) => result.data)
          .catch(() => []);
        const resultText = describeRunResult(run, extractRunText(messages));
        await closeSession("closed");
        return {
          ok: true,
          status: "COMPLETED",
          result: resultText || "The browser agent finished without a text result.",
          sessionId,
          liveViewUrl,
          runId: run.runId,
        };
      }

      if (run.status === "PAUSED") {
        const messages = await listBrowserbaseRunMessages(run.runId, 40)
          .then((result) => result.data)
          .catch(() => []);
        const question = extractPauseQuestion(messages) ?? "The site needs your input to continue.";
        if (sessionId) {
          await setSessionStatus(sessionId, "awaiting_user").catch(() => undefined);
          const refreshed = await refreshSessionLiveUrl(sessionId).catch(() => null);
          if (refreshed) liveViewUrl = refreshed;
          await updateSessionLiveUrl(sessionId, liveViewUrl).catch(() => undefined);
        }
        return {
          ok: true,
          status: "PAUSED",
          needsTakeControl: true,
          result: question,
          sessionId,
          liveViewUrl,
          runId: run.runId,
        };
      }

      if (run.status === "FAILED" || run.status === "STOPPED" || run.status === "TIMED_OUT") {
        await closeSession("error");
        return {
          ok: false,
          status: run.status,
          result:
            run.cause?.message ??
            `Browser agent stopped (${run.status.toLowerCase().replace(/_/g, " ")}).`,
          sessionId,
          liveViewUrl,
          runId: run.runId,
        };
      }

      if (Date.now() - startedAt > maxTotalMs) {
        await closeSession("error");
        return {
          ok: false,
          status: "TIMEOUT",
          result: "Browser research took too long and was stopped. Try a more specific request.",
          sessionId,
          liveViewUrl,
          runId: run.runId,
        };
      }

      const elapsed = Date.now() - startedAt;
      const pollDelay = elapsed > 20_000 ? MAX_POLL_MS : elapsed > 8_000 ? 600 : 400;
      await sleep(Math.min(MAX_POLL_MS, Math.max(MIN_POLL_MS, pollDelay)));
      try {
        run = await getBrowserbaseAgentRun(run.runId);
      } catch (err) {
        log.warn("Browserbase run poll failed", {
          runId: run.runId,
          error: err instanceof Error ? err.message : String(err),
        });
        if (Date.now() - startedAt > maxTotalMs) {
          await closeSession("error");
          return {
            ok: false,
            status: "ERROR",
            result: "Lost contact with the browser agent.",
            sessionId,
            liveViewUrl,
            runId: run.runId,
          };
        }
      }
    }
  } catch (err) {
    await closeSession("error");
    return {
      ok: false,
      status: lastStatus,
      result: err instanceof Error ? err.message : "Browser task failed.",
      sessionId,
      liveViewUrl,
      runId: run.runId,
    };
  }
}

/**
 * Stable helper for the scheduler and other server features. Never throws when
 * Browserbase is unconfigured — it degrades to a safe plain fetch.
 */
export async function runBrowserTask(
  userId: string,
  task: string,
  opts: {
    maxSeconds?: number;
    onSession?: (info: BrowserTaskSessionInfo) => void;
  } = {},
): Promise<BrowserTaskResult> {
  try {
    return await runBrowserAgentStep(userId, task, {
      maxSeconds: opts.maxSeconds,
      onSession: opts.onSession,
    });
  } catch (err) {
    log.error("runBrowserTask failed", {
      error: err instanceof Error ? err.message : String(err),
    });
    return {
      ok: false,
      result: "Browser research failed. Please try again.",
    };
  }
}

/** Resumes a paused run and waits briefly for the next state. */
export async function resumeBrowserTask(params: {
  userId: string;
  sessionId: string;
  runId: string;
  reply: string;
}): Promise<BrowserTaskResult> {
  const { resumeBrowserbaseAgentRun } = await import("@/lib/browser/browserbase");
  try {
    await resumeBrowserbaseAgentRun(params.runId, params.reply);
    await setSessionStatus(params.sessionId, "running");
    await touchSession(params.sessionId);

    const startedAt = Date.now();
    while (Date.now() - startedAt < 30_000) {
      await sleep(600);
      const run = await getBrowserbaseAgentRun(params.runId);
      if (run.status === "COMPLETED") {
        const messages = await listBrowserbaseRunMessages(run.runId, 40)
          .then((result) => result.data)
          .catch(() => []);
        const resultText = describeRunResult(run, extractRunText(messages));
        await releaseBrowserbaseSession(params.sessionId).catch(() => false);
        await setSessionStatus(params.sessionId, "closed");
        return {
          ok: true,
          status: "COMPLETED",
          result: resultText || "Done.",
          sessionId: params.sessionId,
          runId: params.runId,
        };
      }
      if (run.status === "PAUSED") {
        const messages = await listBrowserbaseRunMessages(run.runId, 20)
          .then((result) => result.data)
          .catch(() => []);
        const question = extractPauseQuestion(messages) ?? "More input is needed.";
        await setSessionStatus(params.sessionId, "awaiting_user");
        return {
          ok: true,
          status: "PAUSED",
          needsTakeControl: true,
          result: question,
          sessionId: params.sessionId,
          runId: params.runId,
        };
      }
      if (run.status === "FAILED" || run.status === "STOPPED" || run.status === "TIMED_OUT") {
        await releaseBrowserbaseSession(params.sessionId).catch(() => false);
        await setSessionStatus(params.sessionId, "error");
        return {
          ok: false,
          status: run.status,
          result: run.cause?.message ?? "The browser agent stopped.",
          sessionId: params.sessionId,
          runId: params.runId,
        };
      }
    }

    const liveViewUrl = (await refreshSessionLiveUrl(params.sessionId)) ?? "";
    return {
      ok: true,
      status: "RUNNING",
      result: "The browser agent is working again — watch the live preview.",
      sessionId: params.sessionId,
      liveViewUrl,
      runId: params.runId,
    };
  } catch (err) {
    return {
      ok: false,
      status: "ERROR",
      result: err instanceof Error ? err.message : "Could not resume the browser agent.",
      sessionId: params.sessionId,
      runId: params.runId,
    };
  }
}

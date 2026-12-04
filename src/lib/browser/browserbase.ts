import "server-only";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/errors";

const BB_API_BASE = "https://api.browserbase.com/v1";
const BB_REQUEST_TIMEOUT_MS = 20_000;

export interface BrowserbaseSession {
  id: string;
  status?: string;
  connectUrl?: string;
  seleniumRemoteUrl?: string;
  projectId?: string;
  contextId?: string;
}

export interface BrowserbaseLiveUrls {
  debuggerFullscreenUrl: string;
  debuggerUrl: string;
  wsUrl?: string;
  pages?: {
    id: string;
    url: string;
    title: string;
    faviconUrl?: string;
    debuggerUrl: string;
    debuggerFullscreenUrl: string;
  }[];
}

export type BrowserbaseRunStatus =
  | "PENDING"
  | "RUNNING"
  | "COMPLETED"
  | "FAILED"
  | "STOPPED"
  | "TIMED_OUT"
  | "PAUSED";

export interface BrowserbaseAgentRun {
  runId: string;
  task: string;
  status: BrowserbaseRunStatus;
  sessionId?: string;
  result?: Record<string, unknown>;
  cause?: { code: string; message?: string };
  createdAt: string;
  updatedAt: string;
  startedAt?: string;
  endedAt?: string;
}

export interface BrowserbaseRunMessage {
  id: string;
  createdAt: string;
  message: {
    role: "assistant" | "tool";
    content:
      | string
      | {
          type: string;
          text?: string;
          toolName?: string;
          input?: unknown;
          output?: unknown;
        }[];
  };
}

export function isBrowserbaseConfigured(): boolean {
  const env = getEnv();
  return Boolean(env.BROWSERBASE_API_KEY && env.BROWSERBASE_PROJECT_ID);
}

export function browserbaseNotConfiguredError(): AppError {
  return new AppError({
    code: "BROWSERBASE_NOT_CONFIGURED",
    status: 503,
    messageBn: "ক্লাউড ব্রাউজার এখনো কনফিগার করা হয়নি।",
    messageEn: "Cloud browser is not configured.",
  });
}

async function bbRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const env = getEnv();
  if (!env.BROWSERBASE_API_KEY) throw browserbaseNotConfiguredError();

  const response = await fetch(`${BB_API_BASE}${path}`, {
    ...init,
    signal: init.signal ?? AbortSignal.timeout(BB_REQUEST_TIMEOUT_MS),
    headers: {
      "Content-Type": "application/json",
      "X-BB-API-Key": env.BROWSERBASE_API_KEY,
      ...(init.headers ?? {}),
    },
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new AppError({
      code: "BROWSERBASE_ERROR",
      status: 502,
      messageBn: "ক্লাউড ব্রাউজারে সমস্যা হয়েছে। আবার চেষ্টা করুন।",
      messageEn: `Browserbase ${path} failed (${response.status}): ${body.slice(0, 200)}`,
    });
  }

  if (response.status === 204) return {} as T;
  return (await response.json()) as T;
}

/** One persistent Browserbase context per user so logins survive sessions. */
export async function ensureUserBrowserContext(userId: string): Promise<string> {
  const env = getEnv();
  if (!env.BROWSERBASE_API_KEY || !env.BROWSERBASE_PROJECT_ID) {
    throw browserbaseNotConfiguredError();
  }

  const db = getDb();
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) {
    throw new AppError({
      code: "UNAUTHORIZED",
      status: 401,
      messageBn: "ইউজার পাওয়া যায়নি।",
      messageEn: "User not found.",
    });
  }

  if (user.settings.browserContextId) return user.settings.browserContextId;

  const created = await bbRequest<{ id: string }>("/contexts", {
    method: "POST",
    body: JSON.stringify({ projectId: env.BROWSERBASE_PROJECT_ID }),
  });

  await db
    .update(users)
    .set({
      settings: { ...user.settings, browserContextId: created.id },
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId));

  return created.id;
}

export async function createBrowserbaseSession(
  userId: string,
  opts: { goal?: string } = {},
): Promise<{ providerSessionId: string; contextId: string; liveViewUrl: string }> {
  const env = getEnv();
  if (!env.BROWSERBASE_API_KEY || !env.BROWSERBASE_PROJECT_ID) {
    throw browserbaseNotConfiguredError();
  }

  const contextId = await ensureUserBrowserContext(userId);

  const body: Record<string, unknown> = {
    projectId: env.BROWSERBASE_PROJECT_ID,
    region: env.BROWSERBASE_REGION,
    timeout: 600, // max wall clock; our own reaper closes idle sessions at 2 min
    keepAlive: true,
    userMetadata: {
      app: "pl-agentic-notebook",
      userId,
      goal: opts.goal?.slice(0, 200) ?? "",
    },
    browserSettings: {
      context: { id: contextId, persist: true },
      solveCaptchas: true,
      recordSession: false,
      blockAds: true,
    },
  };

  let session: BrowserbaseSession;
  try {
    session = await bbRequest<BrowserbaseSession>("/sessions", {
      method: "POST",
      body: JSON.stringify(body),
    });
  } catch (err) {
    // `keepAlive` needs Hobby+; retry without it so Free plans still work.
    if (err instanceof AppError && /keepAlive|plan/i.test(err.messageEn)) {
      delete body.keepAlive;
      session = await bbRequest<BrowserbaseSession>("/sessions", {
        method: "POST",
        body: JSON.stringify(body),
      });
    } else {
      throw err;
    }
  }

  const liveViewUrl = await getBrowserbaseLiveUrl(session.id).catch(
    () => `https://www.browserbase.com/sessions/${session.id}`,
  );

  return { providerSessionId: session.id, contextId, liveViewUrl };
}

export async function getBrowserbaseLiveUrls(sessionId: string): Promise<BrowserbaseLiveUrls> {
  return bbRequest<BrowserbaseLiveUrls>(
    `/sessions/${encodeURIComponent(sessionId)}/debug?expiresIn=3600`,
    { method: "GET" },
  );
}

export async function getBrowserbaseLiveUrl(sessionId: string): Promise<string> {
  const urls = await getBrowserbaseLiveUrls(sessionId);
  return urls.debuggerFullscreenUrl ?? urls.debuggerUrl;
}

export async function getBrowserbaseProviderSession(sessionId: string): Promise<BrowserbaseSession> {
  return bbRequest<BrowserbaseSession>(`/sessions/${encodeURIComponent(sessionId)}`, {
    method: "GET",
  });
}

export async function releaseBrowserbaseSession(sessionId: string): Promise<boolean> {
  const env = getEnv();
  if (!env.BROWSERBASE_API_KEY) return false;
  try {
    await bbRequest(`/sessions/${encodeURIComponent(sessionId)}`, {
      method: "POST",
      body: JSON.stringify({
        projectId: env.BROWSERBASE_PROJECT_ID,
        status: "REQUEST_RELEASE",
      }),
    });
    return true;
  } catch {
    return false;
  }
}

export async function createBrowserbaseAgentRun(params: {
  task: string;
  contextId?: string | null;
  pauseWhen?: string;
}): Promise<BrowserbaseAgentRun> {
  const body: Record<string, unknown> = { task: params.task };
  if (params.pauseWhen) body.pauseWhen = params.pauseWhen;
  if (params.contextId) {
    body.browserSettings = { context: { id: params.contextId, persist: true } };
  }
  return bbRequest<BrowserbaseAgentRun>("/agents/runs", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function getBrowserbaseAgentRun(runId: string): Promise<BrowserbaseAgentRun> {
  return bbRequest<BrowserbaseAgentRun>(`/agents/runs/${encodeURIComponent(runId)}`, {
    method: "GET",
  });
}

export async function resumeBrowserbaseAgentRun(
  runId: string,
  task: string,
): Promise<BrowserbaseAgentRun> {
  return bbRequest<BrowserbaseAgentRun>(
    `/agents/runs/${encodeURIComponent(runId)}/resume`,
    {
      method: "POST",
      body: JSON.stringify({ task }),
    },
  );
}

export async function listBrowserbaseRunMessages(
  runId: string,
  limit = 30,
): Promise<{ data: BrowserbaseRunMessage[]; nextSince: string | null }> {
  return bbRequest<{ data: BrowserbaseRunMessage[]; nextSince: string | null }>(
    `/agents/runs/${encodeURIComponent(runId)}/messages?limit=${limit}`,
    { method: "GET" },
  );
}

/** Best-effort pause request text from the trailing `pause` tool call. */
export function extractPauseQuestion(messages: BrowserbaseRunMessage[]): string | null {
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index]?.message;
    if (!message || typeof message.content === "string") continue;
    for (const part of message.content) {
      if (part.type !== "tool-call" || part.toolName !== "pause") continue;
      const input = part.input;
      if (typeof input === "string" && input.trim()) return input.trim();
      if (input && typeof input === "object") {
        const record = input as Record<string, unknown>;
        for (const key of ["question", "message", "prompt", "reason", "text"]) {
          const value = record[key];
          if (typeof value === "string" && value.trim()) return value.trim();
        }
      }
    }
  }
  return null;
}

/** Concatenates assistant text from a run's messages. */
export function extractRunText(messages: BrowserbaseRunMessage[]): string {
  const parts: string[] = [];
  for (const entry of messages) {
    const message = entry.message;
    if (!message) continue;
    if (typeof message.content === "string") {
      if (message.content.trim()) parts.push(message.content.trim());
      continue;
    }
    for (const part of message.content) {
      if (part.type === "text" && part.text?.trim()) parts.push(part.text.trim());
    }
  }
  return parts.join("\n\n").trim();
}

export function describeRunResult(run: BrowserbaseAgentRun, fallbackText = ""): string {
  if (run.result && Object.keys(run.result).length > 0) {
    const record = run.result;
    for (const key of ["result", "summary", "answer", "text", "content"]) {
      const value = record[key];
      if (typeof value === "string" && value.trim()) return value.trim();
    }
    try {
      return JSON.stringify(record).slice(0, 6000);
    } catch {
      // fall through to messages
    }
  }
  return fallbackText.slice(0, 6000);
}

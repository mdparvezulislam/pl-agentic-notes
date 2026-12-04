import "server-only";
import { and, desc, eq, inArray, lt } from "drizzle-orm";
import { getDb } from "@/db";
import { browserSessions } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { log } from "@/lib/log";
import {
  createBrowserbaseSession,
  getBrowserbaseLiveUrl,
  getBrowserbaseProviderSession,
  isBrowserbaseConfigured,
  releaseBrowserbaseSession,
} from "@/lib/browser/browserbase";

export const IDLE_TIMEOUT_MS = 2 * 60 * 1000;

export type SessionStatus = "creating" | "running" | "awaiting_user" | "closed" | "error";

export interface SessionView {
  sessionId: string;
  liveViewUrl: string;
  status: SessionStatus;
  goal: string | null;
  lastActivityAt: string;
  runId: string | null;
}

/** Browserbase agent-run ids keyed by provider session id (for resume). */
const sessionRunIds = new Map<string, string>();

export function rememberSessionRun(sessionId: string, runId: string): void {
  sessionRunIds.set(sessionId, runId);
}

export function getRememberedRunId(sessionId: string): string | null {
  return sessionRunIds.get(sessionId) ?? null;
}

function toView(row: typeof browserSessions.$inferSelect): SessionView {
  return {
    sessionId: row.providerSessionId,
    liveViewUrl: row.liveUrl ?? "",
    status: (row.status as SessionStatus) ?? "running",
    goal: row.goal,
    lastActivityAt: row.lastActivityAt.toISOString(),
    runId: sessionRunIds.get(row.providerSessionId) ?? null,
  };
}

async function findRow(
  userId: string,
  providerSessionId: string,
): Promise<typeof browserSessions.$inferSelect | null> {
  const [row] = await getDb()
    .select()
    .from(browserSessions)
    .where(
      and(
        eq(browserSessions.userId, userId),
        eq(browserSessions.providerSessionId, providerSessionId),
      ),
    )
    .orderBy(desc(browserSessions.createdAt))
    .limit(1);
  return row ?? null;
}

export async function recordSession(params: {
  userId: string;
  providerSessionId: string;
  liveViewUrl?: string | null;
  contextId?: string | null;
  goal?: string | null;
  status?: SessionStatus;
  agentRunId?: string | null;
}): Promise<SessionView> {
  const db = getDb();
  const existing = await findRow(params.userId, params.providerSessionId);
  if (existing) {
    const [updated] = await db
      .update(browserSessions)
      .set({
        liveUrl: params.liveViewUrl ?? existing.liveUrl,
        contextId: params.contextId ?? existing.contextId,
        goal: params.goal ?? existing.goal,
        status: params.status ?? existing.status,
        agentRunId: params.agentRunId ?? existing.agentRunId,
        lastActivityAt: new Date(),
      })
      .where(eq(browserSessions.id, existing.id))
      .returning();
    return toView(updated);
  }

  const [created] = await db
    .insert(browserSessions)
    .values({
      id: crypto.randomUUID(),
      userId: params.userId,
      providerSessionId: params.providerSessionId,
      contextId: params.contextId ?? null,
      liveUrl: params.liveViewUrl ?? null,
      status: params.status ?? "running",
      goal: params.goal ?? null,
      agentRunId: params.agentRunId ?? null,
      lastActivityAt: new Date(),
    })
    .returning();
  return toView(created);
}

export async function createSession(userId: string, opts: { goal?: string } = {}): Promise<SessionView> {
  if (!isBrowserbaseConfigured()) {
    throw new AppError({
      code: "BROWSERBASE_NOT_CONFIGURED",
      status: 503,
      messageBn: "ক্লাউড ব্রাউজার এখনো কনফিগার করা হয়নি।",
      messageEn: "Cloud browser is not configured.",
    });
  }

  const created = await createBrowserbaseSession(userId, { goal: opts.goal });
  return recordSession({
    userId,
    providerSessionId: created.providerSessionId,
    liveViewUrl: created.liveViewUrl,
    contextId: created.contextId,
    goal: opts.goal ?? null,
    status: "running",
  });
}

export async function getSessionForUser(
  userId: string,
  sessionId: string,
): Promise<SessionView> {
  const row = await findRow(userId, sessionId);
  if (!row) {
    throw new AppError({
      code: "BROWSER_SESSION_NOT_FOUND",
      status: 404,
      messageBn: "ব্রাউজার সেশনটি পাওয়া যায়নি বা আপনার নয়।",
      messageEn: "Browser session not found or not yours.",
    });
  }
  return toView(row);
}

export async function touchSession(sessionId: string): Promise<void> {
  await getDb()
    .update(browserSessions)
    .set({ lastActivityAt: new Date() })
    .where(eq(browserSessions.providerSessionId, sessionId));
}

export async function setSessionStatus(
  sessionId: string,
  status: SessionStatus,
): Promise<void> {
  await getDb()
    .update(browserSessions)
    .set({
      status,
      lastActivityAt: new Date(),
      ...(status === "closed" ? { closedAt: new Date() } : {}),
    })
    .where(eq(browserSessions.providerSessionId, sessionId));
}

export async function updateSessionLiveUrl(sessionId: string, liveViewUrl: string): Promise<void> {
  await getDb()
    .update(browserSessions)
    .set({ liveUrl: liveViewUrl, lastActivityAt: new Date() })
    .where(eq(browserSessions.providerSessionId, sessionId));
}

/** Refresh the live URL from Browserbase (they expire after ~1h). */
export async function refreshSessionLiveUrl(sessionId: string): Promise<string | null> {
  try {
    const liveViewUrl = await getBrowserbaseLiveUrl(sessionId);
    await updateSessionLiveUrl(sessionId, liveViewUrl);
    return liveViewUrl;
  } catch {
    return null;
  }
}

export async function closeSessionForUser(userId: string, sessionId: string): Promise<void> {
  const row = await findRow(userId, sessionId);
  if (!row) {
    throw new AppError({
      code: "BROWSER_SESSION_NOT_FOUND",
      status: 404,
      messageBn: "ব্রাউজার সেশনটি পাওয়া যায়নি বা আপনার নয়।",
      messageEn: "Browser session not found or not yours.",
    });
  }
  if (row.status !== "closed") {
    await releaseBrowserbaseSession(sessionId);
  }
  await getDb()
    .update(browserSessions)
    .set({ status: "closed", closedAt: new Date() })
    .where(eq(browserSessions.id, row.id));
  sessionRunIds.delete(sessionId);
}

export async function closeSessionQuietly(userId: string, sessionId: string): Promise<void> {
  try {
    await closeSessionForUser(userId, sessionId);
  } catch (err) {
    log.warn("Failed to close browser session", {
      sessionId,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

/** Closes sessions idle for more than two minutes. Exported for cron. */
export async function reapIdleSessions(now: Date = new Date()): Promise<number> {
  if (!isBrowserbaseConfigured()) return 0;

  const cutoff = new Date(now.getTime() - IDLE_TIMEOUT_MS);
  const rows = await getDb()
    .select()
    .from(browserSessions)
    .where(
      and(
        inArray(browserSessions.status, ["creating", "running", "awaiting_user"]),
        lt(browserSessions.lastActivityAt, cutoff),
      ),
    )
    .limit(25);

  let closed = 0;
  for (const row of rows) {
    await releaseBrowserbaseSession(row.providerSessionId);
    await getDb()
      .update(browserSessions)
      .set({ status: "closed", closedAt: new Date() })
      .where(eq(browserSessions.id, row.id));
    sessionRunIds.delete(row.providerSessionId);
    closed++;
  }

  if (closed > 0) log.info("Reaped idle browser sessions", { closed });
  return closed;
}

/** Refresh live URLs/status for a user's open sessions (UI poll). */
export async function listActiveSessions(userId: string): Promise<SessionView[]> {
  const rows = await getDb()
    .select()
    .from(browserSessions)
    .where(
      and(
        eq(browserSessions.userId, userId),
        inArray(browserSessions.status, ["creating", "running", "awaiting_user"]),
      ),
    )
    .orderBy(desc(browserSessions.lastActivityAt))
    .limit(5);
  return rows.map(toView);
}

/** Ask Browserbase for the authoritative provider status (best effort). */
export async function getProviderSessionStatus(
  sessionId: string,
): Promise<{ status: string; liveViewUrl?: string } | null> {
  try {
    const session = await getBrowserbaseProviderSession(sessionId);
    return { status: session.status ?? "UNKNOWN" };
  } catch {
    return null;
  }
}

import "server-only";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { browserSessions, users } from "@/db/schema";
import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/errors";

const BB_API_BASE = "https://api.browserbase.com/v1";

export function isBrowserbaseConfigured(): boolean {
  const env = getEnv();
  return Boolean(env.BROWSERBASE_API_KEY && env.BROWSERBASE_PROJECT_ID);
}

export async function ensureUserBrowserContext(userId: string): Promise<string> {
  const env = getEnv();
  if (!env.BROWSERBASE_API_KEY || !env.BROWSERBASE_PROJECT_ID) {
    throw new AppError({
      code: "BROWSERBASE_NOT_CONFIGURED",
      status: 503,
      messageBn: "Browserbase API Key কনফিগার করা নেই।",
      messageEn: "Browserbase is not configured.",
    });
  }

  const db = getDb();
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) {
    throw new AppError({
      code: "UNAUTHORIZED",
      status: 401,
      messageBn: "ইউজার পাওয়া যায়নি।",
      messageEn: "User not found.",
    });
  }

  if (user.settings.browserContextId) {
    return user.settings.browserContextId;
  }

  const ctxRes = await fetch(`${BB_API_BASE}/contexts`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-BB-API-Key": env.BROWSERBASE_API_KEY,
    },
    body: JSON.stringify({ projectId: env.BROWSERBASE_PROJECT_ID }),
  });

  if (!ctxRes.ok) {
    throw new AppError({
      code: "BROWSERBASE_CONTEXT_ERROR",
      status: 502,
      messageBn: "ব্রাউজার কনটেক্সট তৈরি করা যায়নি।",
      messageEn: "Failed to create persistent Browserbase context.",
    });
  }

  const ctxData = (await ctxRes.json()) as { id: string };
  await db
    .update(users)
    .set({
      settings: { ...user.settings, browserContextId: ctxData.id },
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId));

  return ctxData.id;
}

export async function startBrowserbaseSession(userId: string) {
  const env = getEnv();
  if (!env.BROWSERBASE_API_KEY || !env.BROWSERBASE_PROJECT_ID) {
    throw new AppError({
      code: "BROWSERBASE_NOT_CONFIGURED",
      status: 503,
      messageBn: "Browserbase API Key কনফিগার করা নেই।",
      messageEn: "Browserbase is not configured.",
    });
  }

  const contextId = await ensureUserBrowserContext(userId);
  const res = await fetch(`${BB_API_BASE}/sessions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-BB-API-Key": env.BROWSERBASE_API_KEY,
    },
    body: JSON.stringify({
      projectId: env.BROWSERBASE_PROJECT_ID,
      region: env.BROWSERBASE_REGION,
      timeout: 120, // 2-minute idle timeout
      browserSettings: {
        context: { id: contextId, persist: true },
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new AppError({
      code: "BROWSERBASE_SESSION_ERROR",
      status: 502,
      messageBn: "ক্লাউড ব্রাউজার সেশন চালু করা যায়নি।",
      messageEn: `Browserbase session error: ${errText.slice(0, 160)}`,
    });
  }

  const session = (await res.json()) as { id: string; connectUrl?: string };
  const debugRes = await fetch(`${BB_API_BASE}/sessions/${session.id}/debug`, {
    headers: { "X-BB-API-Key": env.BROWSERBASE_API_KEY },
  });
  const debugData = debugRes.ok
    ? ((await debugRes.json()) as { debuggerFullscreenUrl?: string; debuggerUrl?: string })
    : {};

  const liveViewUrl =
    debugData.debuggerFullscreenUrl ??
    debugData.debuggerUrl ??
    `https://www.browserbase.com/sessions/${session.id}`;

  const db = getDb();
  await db.insert(browserSessions).values({
    id: crypto.randomUUID(),
    userId,
    providerSessionId: session.id,
    contextId,
    liveUrl: liveViewUrl,
    status: "running",
    lastActivityAt: new Date(),
  });

  return {
    sessionId: session.id,
    contextId,
    liveViewUrl,
  };
}

export async function closeBrowserbaseSession(userId: string, sessionId: string) {
  const env = getEnv();
  if (env.BROWSERBASE_API_KEY && env.BROWSERBASE_PROJECT_ID) {
    await fetch(`${BB_API_BASE}/sessions/${sessionId}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-BB-API-Key": env.BROWSERBASE_API_KEY,
      },
      body: JSON.stringify({
        projectId: env.BROWSERBASE_PROJECT_ID,
        status: "REQUEST_RELEASE",
      }),
    }).catch(() => null);
  }

  const db = getDb();
  await db
    .update(browserSessions)
    .set({ status: "closed", closedAt: new Date() })
    .where(eq(browserSessions.providerSessionId, sessionId));

  return { ok: true, userId };
}

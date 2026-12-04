import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-response";
import { assertPlanAllows } from "@/lib/quotas";
import { BROWSER_RUN_SECONDS } from "@/lib/ai/budget";
import { consumeBrowserSeconds } from "@/lib/browser/quota";
import { isBrowserbaseConfigured } from "@/lib/browser/browserbase";
import { AppError } from "@/lib/errors";
import { resumeBrowserTask } from "@/lib/browser/agent-task";
import {
  closeSessionForUser,
  createSession,
  getProviderSessionStatus,
  getRememberedRunId,
  getSessionForUser,
  listActiveSessions,
  refreshSessionLiveUrl,
  setSessionStatus,
  touchSession,
} from "@/lib/browser/session-manager";

const SessionActionSchema = z.object({
  action: z.enum(["start", "close", "resume", "status"]),
  sessionId: z.string().min(1).optional(),
  runId: z.string().min(1).optional(),
  reply: z.string().max(4000).optional(),
  goal: z.string().max(300).optional(),
});

function requireSessionId(value: string | undefined): string {
  if (!value) {
    throw new AppError({
      code: "VALIDATION_ERROR",
      status: 400,
      messageBn: "সেশন আইডি প্রয়োজন।",
      messageEn: "sessionId is required.",
    });
  }
  return value;
}

export async function POST(req: Request) {
  try {
    const { user } = await requireUser();
    const rawBody: unknown = await req.json();
    const input = SessionActionSchema.parse(rawBody);

    if (input.action === "start") {
      // Fail before charging quota when the provider key is missing.
      if (!isBrowserbaseConfigured()) {
        throw new AppError({
          code: "BROWSERBASE_NOT_CONFIGURED",
          status: 503,
          messageBn: "ক্লাউড ব্রাউজার এখনো কনফিগার করা হয়নি।",
          messageEn: "Cloud browser is not configured.",
        });
      }
      await assertPlanAllows(user.id, "browser");
      await consumeBrowserSeconds(user.id, BROWSER_RUN_SECONDS);
      const session = await createSession(user.id, { goal: input.goal });
      return NextResponse.json(
        { sessionId: session.sessionId, liveViewUrl: session.liveViewUrl, status: session.status },
        { status: 201 },
      );
    }

    if (input.action === "close") {
      const sessionId = requireSessionId(input.sessionId);
      await closeSessionForUser(user.id, sessionId);
      return NextResponse.json({ ok: true, sessionId, status: "closed" });
    }

    if (input.action === "resume") {
      const sessionId = requireSessionId(input.sessionId);
      const session = await getSessionForUser(user.id, sessionId);

      // Only the run that created this session may be resumed through it.
      const remembered = getRememberedRunId(sessionId);
      const runId = input.runId ?? remembered;
      if (!runId) {
        throw new AppError({
          code: "BROWSER_RUN_NOT_FOUND",
          status: 404,
          messageBn: "এই সেশনের কোনো চলমান ব্রাউজার রান পাওয়া যায়নি।",
          messageEn: "No resumable browser run was found for this session.",
        });
      }
      if (remembered && input.runId && remembered !== input.runId) {
        throw new AppError({
          code: "BROWSER_RUN_FORBIDDEN",
          status: 403,
          messageBn: "এই রানটি এই সেশনের নয়।",
          messageEn: "This run does not belong to this session.",
        });
      }

      const reply = input.reply?.trim();
      if (!reply) {
        throw new AppError({
          code: "VALIDATION_ERROR",
          status: 400,
          messageBn: "কন্টিনিউ করতে উত্তর লিখুন।",
          messageEn: "reply is required to resume.",
        });
      }

      const outcome = await resumeBrowserTask({
        userId: user.id,
        sessionId,
        runId,
        reply,
      });

      return NextResponse.json({
        ok: outcome.ok,
        sessionId,
        liveViewUrl: session.liveViewUrl || undefined,
        status: outcome.status,
        needsTakeControl: outcome.needsTakeControl ?? false,
        result: outcome.result,
        runId,
      });
    }

    // status
    const sessionId = requireSessionId(input.sessionId);
    await getSessionForUser(user.id, sessionId);
    await touchSession(sessionId);
    const liveViewUrl = await refreshSessionLiveUrl(sessionId);
    const provider = await getProviderSessionStatus(sessionId);
    const refreshed = await getSessionForUser(user.id, sessionId);
    let status = refreshed.status;
    if (provider?.status === "COMPLETED" || provider?.status === "TIMED_OUT") status = "closed";
    if (provider?.status === "ERROR") status = "error";
    return NextResponse.json({
      sessionId,
      liveViewUrl: liveViewUrl ?? refreshed.liveViewUrl,
      status,
      providerStatus: provider?.status ?? null,
      lastActivityAt: refreshed.lastActivityAt,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function GET(req: Request) {
  try {
    const { user } = await requireUser();
    const url = new URL(req.url);
    const sessionId = url.searchParams.get("sessionId");

    if (!sessionId) {
      const sessions = await listActiveSessions(user.id);
      return NextResponse.json({ sessions });
    }

    const session = await getSessionForUser(user.id, sessionId);
    return NextResponse.json({
      sessionId: session.sessionId,
      liveViewUrl: session.liveViewUrl,
      status: session.status,
      lastActivityAt: session.lastActivityAt,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const { user } = await requireUser();
    const url = new URL(req.url);
    const sessionId = url.searchParams.get("sessionId");
    if (!sessionId) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "sessionId required" } },
        { status: 400 },
      );
    }
    await closeSessionForUser(user.id, sessionId);
    await setSessionStatus(sessionId, "closed").catch(() => undefined);
    return NextResponse.json({ ok: true, sessionId, status: "closed" });
  } catch (err) {
    return handleApiError(err);
  }
}

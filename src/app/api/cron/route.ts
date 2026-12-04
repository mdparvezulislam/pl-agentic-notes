import { NextResponse } from "next/server";
import { and, eq, isNull, lte, or } from "drizzle-orm";
import { getDb } from "@/db";
import { scheduledTasks } from "@/db/schema";
import { handleApiError } from "@/lib/api-response";
import { AppError } from "@/lib/errors";
import { authorizeCronRequest, hasCronSecret } from "@/lib/cron/auth";
import { reapIdleSessions, runScheduledTask } from "@/lib/cron/run-scheduled";
import { log } from "@/lib/log";

export const dynamic = "force-dynamic";

const MAX_TASKS_PER_SWEEP = 25;

interface SweepResult {
  taskId: string;
  title: string;
  status: string;
  runId: string;
  error: string | null;
  generatedNotebookId: string | null;
}

async function sweep(force: boolean): Promise<{
  processed: number;
  succeeded: number;
  failed: number;
  skipped: number;
  reaped: number;
  results: SweepResult[];
}> {
  const db = getDb();
  const now = new Date();

  const due = await db
    .select({ id: scheduledTasks.id, title: scheduledTasks.title, nextRunAt: scheduledTasks.nextRunAt })
    .from(scheduledTasks)
    .where(
      force
        ? eq(scheduledTasks.status, "active")
        : and(
            eq(scheduledTasks.status, "active"),
            or(isNull(scheduledTasks.nextRunAt), lte(scheduledTasks.nextRunAt, now)),
          ),
    )
    .orderBy(scheduledTasks.nextRunAt)
    .limit(MAX_TASKS_PER_SWEEP);

  const results: SweepResult[] = [];
  let succeeded = 0;
  let failed = 0;
  let skipped = 0;

  for (const task of due) {
    const scheduledFor = task.nextRunAt ?? now;
    try {
      const result = await runScheduledTask(task.id, {
        trigger: "cron",
        scheduledFor,
        idempotencyKey: `${task.id}:${scheduledFor.toISOString()}`,
      });
      if (result.status === "success") succeeded += 1;
      else if (result.status === "skipped") skipped += 1;
      else failed += 1;
      results.push({
        taskId: task.id,
        title: task.title,
        status: result.status,
        runId: result.runId,
        error: result.error,
        generatedNotebookId: result.generatedNotebookId,
      });
    } catch (err) {
      failed += 1;
      const message = err instanceof AppError ? err.messageEn : "Task failed";
      log.error("Cron sweep task failed", { taskId: task.id, error: message });
      results.push({
        taskId: task.id,
        title: task.title,
        status: "failed",
        runId: "",
        error: message,
        generatedNotebookId: null,
      });
    }
  }

  const reaped = await reapIdleSessions().catch(() => 0);
  return { processed: due.length, succeeded, failed, skipped, reaped, results };
}

/**
 * Scheduled-agent sweep.
 *
 * Auth: `Authorization: Bearer <CRON_SECRET>` (fails closed when unset) or a
 * CloudHike Jobs HMAC signature. `?force=1` ignores `nextRunAt` (manual replay),
 * but still requires the same credentials.
 */
export async function GET(req: Request) {
  try {
    if (!hasCronSecret() && !process.env.JOBS_API_KEY) {
      throw new AppError({
        code: "CRON_NOT_CONFIGURED",
        status: 503,
        messageBn: "CRON_SECRET সেট করা নেই, তাই শিডিউলার চালু করা যাবে না।",
        messageEn: "CRON_SECRET is not configured.",
      });
    }
    authorizeCronRequest(req, "");

    const force = new URL(req.url).searchParams.get("force") === "1";
    const result = await sweep(force);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    authorizeCronRequest(req, rawBody);

    const force = new URL(req.url).searchParams.get("force") === "1";
    const result = await sweep(force);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return handleApiError(err);
  }
}

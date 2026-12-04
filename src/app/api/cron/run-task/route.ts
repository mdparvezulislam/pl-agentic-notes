import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-response";
import { authorizeCronRequest } from "@/lib/cron/auth";
import { runScheduledTask } from "@/lib/cron/run-scheduled";
import { log } from "@/lib/log";

export const dynamic = "force-dynamic";

const RunTaskBodySchema = z.object({
  taskId: z.string().min(1).max(80),
});

/**
 * CloudHike Jobs target for a single scheduled task.
 *
 * Auth: HMAC signature over `<timestamp>.<raw body>` with JOBS_API_KEY
 * (or `Authorization: Bearer <CRON_SECRET>`). Idempotency is derived from the
 * task + nextRunAt, so duplicate deliveries do not double-write notebooks.
 */
export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    authorizeCronRequest(req, rawBody);

    const input = RunTaskBodySchema.parse(JSON.parse(rawBody || "{}"));
    const result = await runScheduledTask(input.taskId, { trigger: "cloudhike" });

    log.info("CloudHike Jobs run-task completed", {
      taskId: input.taskId,
      runId: result.runId,
      status: result.status,
    });

    return NextResponse.json({ ...result, ok: result.ok });
  } catch (err) {
    return handleApiError(err);
  }
}

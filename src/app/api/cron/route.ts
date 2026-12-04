import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { scheduledTasks } from "@/db/schema";
import { getEnv } from "@/lib/env";
import { executeScheduledTask } from "@/lib/cron/run-scheduled";

export async function POST(req: Request) {
  const env = getEnv();
  const authHeader = req.headers.get("authorization");

  // Never run scheduled work without a configured secret: an unset env var
  // must fail closed, not turn the endpoint into a public trigger.
  if (!env.CRON_SECRET || authHeader !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const activeTasks = await db
    .select()
    .from(scheduledTasks)
    .where(eq(scheduledTasks.status, "active"));

  const results = [];
  for (const task of activeTasks) {
    results.push(await executeScheduledTask(task.id));
  }

  return NextResponse.json({ ok: true, processed: results.length, results });
}

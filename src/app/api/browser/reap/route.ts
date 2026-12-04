import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { handleApiError } from "@/lib/api-response";
import { reapIdleSessions } from "@/lib/browser/session-manager";

/**
 * Idle-session reaper. Protected by CRON_SECRET (fails closed when unset) and
 * safe to call from the platform cron alongside `/api/cron`.
 */
export async function POST(req: Request) {
  try {
    const env = getEnv();
    const authHeader = req.headers.get("authorization");
    if (!env.CRON_SECRET || authHeader !== `Bearer ${env.CRON_SECRET}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const closed = await reapIdleSessions();
    return NextResponse.json({ ok: true, closed });
  } catch (err) {
    return handleApiError(err);
  }
}

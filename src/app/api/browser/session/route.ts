import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { assertPlanAllows } from "@/lib/quotas";
import { handleApiError } from "@/lib/api-response";
import {
  closeBrowserbaseSession,
  startBrowserbaseSession,
} from "@/lib/browser/browserbase";

const SessionActionSchema = z.object({
  action: z.enum(["start", "close"]),
  sessionId: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const { user } = await requireUser();
    const body = await req.json();
    const input = SessionActionSchema.parse(body);

    if (input.action === "start") {
      await assertPlanAllows(user.id, "browser");
      const session = await startBrowserbaseSession(user.id);
      return NextResponse.json(session, { status: 201 });
    }

    if (input.action === "close" && input.sessionId) {
      await closeBrowserbaseSession(user.id, input.sessionId);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: false }, { status: 400 });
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
      return NextResponse.json({ error: { message: "sessionId required" } }, { status: 400 });
    }
    await closeBrowserbaseSession(user.id, sessionId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

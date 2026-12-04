import { NextResponse } from "next/server";
import { generateText } from "ai";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { usageCounters } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { getNotebookOrThrow } from "@/lib/notebooks/access";
import { assertPlanAllows, getUsagePeriod } from "@/lib/quotas";
import { handleApiError } from "@/lib/api-response";
import { getLanguageModel } from "@/lib/ai/provider";

const CursorRequestSchema = z.object({
  notebookId: z.string().min(1),
  pageId: z.string().min(1),
  selectedSummary: z.string().min(1).max(4000),
  provider: z.enum(["google", "anthropic", "openai"]).default("google"),
});

export async function POST(req: Request) {
  try {
    const { user } = await requireUser();
    await assertPlanAllows(user.id, "ai_chat");

    const body = await req.json();
    const input = CursorRequestSchema.parse(body);
    await getNotebookOrThrow(user.id, input.notebookId);

    const { model } = getLanguageModel(input.provider);

    const { text } = await generateText({
      model,
      system:
        "You are an AI tutor inside PL Agentic Notebook. Explain the selected notebook content in 2-4 concise sentences using easy Bangla (with English technical terms where natural) so it fits neatly on a sticky note.",
      prompt: `Selected notebook content:\n${input.selectedSummary}\n\nProvide a short, crystal-clear explanation:`,
    });

    const db = getDb();
    const today = getUsagePeriod();
    await db
      .insert(usageCounters)
      .values({
        userId: user.id,
        period: today,
        kind: "ai_chat",
        used: 1,
      })
      .onConflictDoUpdate({
        target: [usageCounters.userId, usageCounters.period, usageCounters.kind],
        set: {
          used: sql`${usageCounters.used} + 1`,
          updatedAt: new Date(),
        },
      });

    return NextResponse.json({ explanation: text.trim() });
  } catch (err) {
    return handleApiError(err);
  }
}

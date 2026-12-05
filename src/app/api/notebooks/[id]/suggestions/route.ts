import { NextResponse } from "next/server";
import { generateText } from "ai";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-response";
import { getNotebookOrThrow } from "@/lib/notebooks/access";
import { getLanguageModel } from "@/lib/ai/provider";
import { getLayoutTemplateSuggestions, type SuggestionChip } from "@/lib/ai/context";
import { INSERT_LAYOUT_PRESETS } from "@/lib/notebooks/insert-layouts";

const SuggestRequestSchema = z.object({
  mode: z.enum(["chat", "write", "browser"]).default("write"),
  pageSummary: z.string().max(4000).optional(),
});

const SuggestionChipSchema = z.object({
  label: z.string().min(2).max(32),
  prompt: z.string().min(6).max(260),
  badge: z.string().min(1).max(12).optional(),
});

const SuggestionListSchema = z.array(SuggestionChipSchema).min(1).max(6);

function parseJsonArray(raw: string): SuggestionChip[] | null {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1)) as unknown;
    return SuggestionListSchema.parse(parsed);
  } catch {
    return null;
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user } = await requireUser();
    const { id: notebookId } = await context.params;
    const notebook = await getNotebookOrThrow(user.id, notebookId);

    const body = SuggestRequestSchema.parse(await req.json().catch(() => ({})));
    const layoutList = INSERT_LAYOUT_PRESETS.map((p) => `${p.id} (${p.name})`).join(", ");

    try {
      const { model } = getLanguageModel("fast");
      const { text } = await generateText({
        model,
        maxOutputTokens: 450,
        temperature: 0.4,
        system:
          "You generate concise, high-value prompt suggestions for PL Agentic Notebook (Bangla + English). " +
          "Return ONLY a JSON array of 5 objects with keys: label (2-4 words), badge (1 short word like Study/Exam/Math/Dev/Plan/AI), prompt (natural Bangla or English instruction tailored to the notebook subject and page content, leveraging layouts where helpful). " +
          `Available layouts: ${layoutList}.`,
        prompt: [
          `Notebook Title: ${notebook.title}`,
          `Category: ${notebook.category}`,
          `Active Mode: ${body.mode}`,
          `Current Page Content:\n${body.pageSummary?.trim() || "Empty page"}`,
          "Generate 5 tailored, immediately actionable prompt suggestions as a JSON array:",
        ].join("\n\n"),
      });

      const parsed = parseJsonArray(text);
      if (parsed && parsed.length > 0) {
        return NextResponse.json({ suggestions: parsed, source: "ai" });
      }
    } catch {
      // Fall back gracefully to deterministic layout suggestions below
    }

    return NextResponse.json({
      suggestions: getLayoutTemplateSuggestions().slice(0, 5),
      source: "fallback",
    });
  } catch (error) {
    return handleApiError(error);
  }
}

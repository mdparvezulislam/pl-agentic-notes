import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-response";
import {
  compileDeckNotesMarkdown,
  compileDeckToHtml,
  compileDeckToPptxBase64,
} from "@/lib/ai/presentation/compilers";
import { regenerateSingleSlide } from "@/lib/ai/presentation/pipeline";
import { runDeckQA } from "@/lib/ai/presentation/qa";
import { DeckIRSchema, ThemeIdSchema } from "@/lib/ai/presentation/types";
import { AppError } from "@/lib/errors";
import { assertAndConsume, assertPlanAllows } from "@/lib/quotas";

const SlideUpdateRequestSchema = z.object({
  deck: DeckIRSchema,
  slideNumber: z.number().int().min(1).max(30).optional(),
  instruction: z.string().trim().min(2).max(1000).optional(),
  themeId: ThemeIdSchema.optional(),
});

/**
 * Surgical per-slide regeneration & instant global re-theme endpoint.
 */
export async function POST(req: Request) {
  try {
    const { user } = await requireUser();
    const rawBody: unknown = await req.json().catch(() => null);
    const parsed = SlideUpdateRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new AppError({
        code: "INVALID_SLIDE_UPDATE",
        status: 400,
        messageBn: "স্লাইড আপডেট অনুরোধটি সঠিক নয়।",
        messageEn: "Invalid slide update payload.",
      });
    }

    let nextDeck = parsed.data.deck;

    if (parsed.data.slideNumber && parsed.data.instruction) {
      await assertPlanAllows(user.id, "ai_chat");
      await assertAndConsume(user.id, "ai_chat");
      nextDeck = await regenerateSingleSlide({
        deck: nextDeck,
        slideNumber: parsed.data.slideNumber,
        instruction: parsed.data.instruction,
      });
    }

    if (parsed.data.themeId && parsed.data.themeId !== nextDeck.meta.themeId) {
      const themedDraft = {
        ...nextDeck,
        meta: { ...nextDeck.meta, themeId: parsed.data.themeId },
      };
      nextDeck = { ...themedDraft, qa: runDeckQA(themedDraft) };
    }

    const pptxBase64 = await compileDeckToPptxBase64(nextDeck);
    const htmlDeck = compileDeckToHtml(nextDeck);
    const notesMarkdown = compileDeckNotesMarkdown(nextDeck);

    return NextResponse.json({
      ok: true,
      deck: nextDeck,
      pptxBase64,
      htmlDeck,
      notesMarkdown,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

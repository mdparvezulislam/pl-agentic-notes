import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { agentRuns } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-response";
import { applyAgentLayout, deleteElementsForRun } from "@/lib/ai/apply";
import { getLanguageModel } from "@/lib/ai/provider";
import {
  buildPresentationSlotValues,
  compileDeckNotesMarkdown,
  compileDeckToHtml,
  compileDeckToPptxBase64,
} from "@/lib/ai/presentation/compilers";
import { runPresentationPipeline } from "@/lib/ai/presentation/pipeline";
import { AppError } from "@/lib/errors";
import { log } from "@/lib/log";
import { getNotebookOrThrow, getPageOrThrow } from "@/lib/notebooks/access";
import { assertAndConsume } from "@/lib/quotas";

const PresentationRequestSchema = z.object({
  notebookId: z.string().min(1),
  pageId: z.string().min(1),
  rawInput: z.string().trim().min(15).max(35_000),
  topicHint: z.string().trim().max(160).optional(),
  audienceAndGoalHint: z.string().trim().max(200).optional(),
  themeHint: z.string().trim().max(80).optional(),
  durationMin: z.number().int().min(5).max(60).optional(),
  generateImages: z.boolean().default(true),
});

export async function POST(req: Request) {
  try {
    const { user } = await requireUser();
    const rawBody: unknown = await req.json().catch(() => null);
    const parsed = PresentationRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new AppError({
        code: "INVALID_PRESENTATION_REQUEST",
        status: 400,
        messageBn: "প্রেজেন্টেশন তৈরি করতে অন্তত কিছু ডেটা বা মূল পয়েন্ট লিখুন।",
        messageEn: "Invalid presentation request — please provide topic/data (min 15 chars).",
      });
    }

    const body = parsed.data;
    const [, pageLookup] = await Promise.all([
      getNotebookOrThrow(user.id, body.notebookId),
      getPageOrThrow(user.id, body.pageId),
    ]);
    if (pageLookup.page.notebookId !== body.notebookId) {
      throw new AppError({
        code: "PAGE_NOT_FOUND",
        status: 404,
        messageBn: "পেজটি এই নোটবুকের নয়।",
        messageEn: "Page does not belong to this notebook.",
      });
    }

    await assertAndConsume(user.id, "ai_chat", {
      amount: 1,
      notebookId: body.notebookId,
      prefetchedUser: user,
    });

    const db = getDb();
    const runId = crypto.randomUUID();
    const { modelId } = getLanguageModel("sonnet");
    const insertRunPromise = db
      .insert(agentRuns)
      .values({
        id: runId,
        notebookId: body.notebookId,
        pageId: body.pageId,
        userId: user.id,
        mode: "presentation",
        model: modelId,
        status: "running",
        toolCallCount: 0,
      })
      .catch((err: unknown) => {
        log.warn("Failed to insert presentation agent run", {
          runId,
          error: err instanceof Error ? err.message : String(err),
        });
      });

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (payload: unknown) => {
          try {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
          } catch {
            // Stream closed by client
          }
        };

        const heartbeat = setInterval(() => {
          try {
            controller.enqueue(encoder.encode(": keep-alive\n\n"));
          } catch {
            // Ignore closed stream
          }
        }, 12_000);

        try {
          send({ type: "ready", runId });

          const deck = await runPresentationPipeline({
            rawInput: body.rawInput,
            topicHint: body.topicHint,
            audienceAndGoalHint: body.audienceAndGoalHint,
            themeHint: body.themeHint,
            durationMin: body.durationMin,
            generateImages: body.generateImages,
            onProgress: (ev) => {
              send({
                type: "stage",
                stage: ev.stage,
                messageBn: ev.messageBn,
                messageEn: ev.messageEn,
              });
            },
          });

          send({
            type: "stage",
            stage: "compiler",
            messageBn: "Deck IR Compiler: এডিটেবল PPTX, HTML ও স্পিকার নোটস তৈরি করছে…",
            messageEn: "Deck IR Compiler: compiling native PPTX, HTML deck & speaker notes…",
          });

          const [pptxBase64] = await Promise.all([compileDeckToPptxBase64(deck)]);
          const htmlDeck = compileDeckToHtml(deck);
          const notesMarkdown = compileDeckNotesMarkdown(deck);
          const slotValues = buildPresentationSlotValues(deck);

          const applied = await applyAgentLayout({
            userId: user.id,
            notebookId: body.notebookId,
            pageId: body.pageId,
            agentRunId: runId,
            layoutId: "presentation_deck",
            title: slotValues.heading,
            slotValues,
            pagesAlreadyCreated: 0,
          });

          for (const page of applied.pages) {
            send({ type: "page_created", page });
          }

          if (applied.elements.length > 0) {
            send({
              type: "preview",
              runId,
              elements: applied.elements,
              pageIds: [...new Set(applied.elements.map((el) => el.pageId))],
            });
          }

          send({
            type: "result",
            runId,
            deck,
            pptxBase64,
            htmlDeck,
            notesMarkdown,
          });

          await insertRunPromise;
          await db
            .update(agentRuns)
            .set({
              status: "success",
              toolCallCount: deck.slides.length,
              finishedAt: new Date(),
            })
            .where(eq(agentRuns.id, runId));

          send({ type: "done", runId, status: "success" });
        } catch (err) {
          const message =
            err instanceof AppError
              ? err.messageEn
              : err instanceof Error
                ? err.message
                : "Presentation generation failed";
          const messageBn =
            err instanceof AppError
              ? err.messageBn
              : "প্রেজেন্টেশন তৈরি করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।";

          log.error("Presentation pipeline failed", { runId, message });
          await deleteElementsForRun(user.id, runId).catch(() => undefined);
          await insertRunPromise;
          await db
            .update(agentRuns)
            .set({ status: "failed", error: message, finishedAt: new Date() })
            .where(eq(agentRuns.id, runId))
            .catch(() => undefined);

          send({ type: "error", message, messageBn });
        } finally {
          clearInterval(heartbeat);
          try {
            controller.close();
          } catch {
            // Already closed
          }
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

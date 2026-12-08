import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { agentRuns } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-response";
import { applyAgentLayout, deleteElementsForRun } from "@/lib/ai/apply";
import { getLanguageModel } from "@/lib/ai/provider";
import { buildCaseStorySlotValues } from "@/lib/ai/case-story/assembler";
import { runCaseStoryPipeline } from "@/lib/ai/case-story/pipeline";
import { AppError } from "@/lib/errors";
import { log } from "@/lib/log";
import { getNotebookOrThrow, getPageOrThrow } from "@/lib/notebooks/access";
import { assertAndConsume } from "@/lib/quotas";

const CaseStoryRequestSchema = z.object({
  notebookId: z.string().min(1),
  pageId: z.string().min(1),
  rawInput: z.string().trim().min(20).max(30_000),
  protagonistHint: z.string().trim().max(120).optional(),
  storyTypeHint: z.string().trim().max(80).optional(),
  povHint: z.string().trim().max(80).optional(),
  followUpAnswers: z.string().trim().max(6_000).optional(),
});

export async function POST(req: Request) {
  try {
    const { user } = await requireUser();
    const rawBody: unknown = await req.json().catch(() => null);
    const parsed = CaseStoryRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new AppError({
        code: "INVALID_CASE_STORY_REQUEST",
        status: 400,
        messageBn: "অন্তত কয়েক লাইনের গল্প বা বিবরণ লিখুন/বলুন (সর্বনিম্ন ২০ অক্ষর)।",
        messageEn: "Invalid case story request — please provide at least 20 characters of story input.",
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
        mode: "case_story",
        model: modelId,
        status: "running",
        toolCallCount: 0,
      })
      .catch((err: unknown) => {
        log.warn("Failed to insert case story agent run", {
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

          const storyResult = await runCaseStoryPipeline({
            rawInput: body.rawInput,
            protagonistHint: body.protagonistHint,
            storyTypeHint: body.storyTypeHint,
            povHint: body.povHint,
            followUpAnswers: body.followUpAnswers,
            onProgress: (ev) => {
              send({
                type: "stage",
                stage: ev.stage,
                messageBn: ev.messageBn,
                messageEn: ev.messageEn,
              });
            },
          });

          const slotValues = buildCaseStorySlotValues({
            brief: storyResult.brief,
            arcType: storyResult.arcType,
            storyMap: storyResult.storyMap,
            scenes: storyResult.scenes,
            lessons: storyResult.lessons,
            gaps: storyResult.gaps,
          });

          const applied = await applyAgentLayout({
            userId: user.id,
            notebookId: body.notebookId,
            pageId: body.pageId,
            agentRunId: runId,
            layoutId: "case_story",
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
            markdown: storyResult.markdown,
            brief: storyResult.brief,
            arcType: storyResult.arcType,
            followUpQuestions: storyResult.followUpQuestions,
            gapsCount: storyResult.gaps.length,
            reviewPassed: storyResult.review.passed,
          });

          await insertRunPromise;
          await db
            .update(agentRuns)
            .set({
              status: "success",
              toolCallCount: 7,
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
                : "Case Story generation failed";
          const messageBn =
            err instanceof AppError
              ? err.messageBn
              : "কেস স্টোরি তৈরি করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।";

          log.error("Case story pipeline failed", { runId, message });
          await deleteElementsForRun(user.id, runId).catch(() => undefined);
          await insertRunPromise;
          await db
            .update(agentRuns)
            .set({ status: "failed", error: message.slice(0, 500), finishedAt: new Date() })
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

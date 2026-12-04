import "server-only";
import { generateText } from "ai";
import { eq, max } from "drizzle-orm";
import { getDb } from "@/db";
import { notebooks, pageElements, pages, scheduledTasks, taskRuns } from "@/db/schema";
import { getLanguageModel } from "@/lib/ai/provider";
import { markdownToElements } from "@/lib/notebooks/element-factory";
import { COVER_PRESETS } from "@/lib/notebooks/templates";

export async function executeScheduledTask(taskId: string) {
  const db = getDb();
  const [task] = await db
    .select()
    .from(scheduledTasks)
    .where(eq(scheduledTasks.id, taskId))
    .limit(1);

  if (!task) {
    throw new Error("Scheduled task not found.");
  }

  const runId = crypto.randomUUID();
  await db.insert(taskRuns).values({
    id: runId,
    taskId: task.id,
    userId: task.userId,
    status: "running",
    idempotencyKey: `${task.id}-${Date.now()}`,
  });

  try {
    const { model } = getLanguageModel("google");
    const langInstruction =
      task.language === "bn"
        ? "Write the entire note in clear Bangla."
        : task.language === "en"
          ? "Write the entire note in English."
          : "Write in a clear Bangla-English hybrid style.";

    const { text } = await generateText({
      model,
      system: `You are an autonomous research & study assistant for PL Agentic Notebook. ${langInstruction} Format with clear headings and bullet points.`,
      prompt: task.prompt,
    });

    let notebookId = task.targetNotebookId;
    if (!notebookId || task.createNewNotebook) {
      notebookId = crypto.randomUUID();
      const dateStr = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Dhaka",
        day: "numeric",
        month: "short",
      }).format(new Date());

      await db.insert(notebooks).values({
        id: notebookId,
        userId: task.userId,
        title: `${task.title} (${dateStr})`,
        category: "study",
        coverUrl: COVER_PRESETS[1].gradient,
        coverKind: "preset",
        defaultTemplate: "lined",
        pageCount: 1,
      });
    }

    const [lastPage] = await db
      .select({ value: max(pages.pageNumber) })
      .from(pages)
      .where(eq(pages.notebookId, notebookId));

    const pageId = crypto.randomUUID();
    const pageNumber = Number(lastPage?.value ?? 0) + 1;
    await db.insert(pages).values({
      id: pageId,
      notebookId,
      pageNumber,
      template: "lined",
    });

    const { placed } = markdownToElements({
      markdown: text,
      pageId,
      existing: [],
      template: "lined",
    });

    if (placed.length > 0) {
      await db.insert(pageElements).values(
        placed.map((el) => ({
          id: el.id,
          pageId,
          userId: task.userId,
          type: el.type,
          x: el.x,
          y: el.y,
          width: el.width,
          height: el.height,
          rotation: el.rotation,
          zIndex: el.zIndex,
          content: el.content,
          style: el.style,
          createdBy: "agent",
        })),
      );
    }

    await db
      .update(scheduledTasks)
      .set({ lastRunAt: new Date(), updatedAt: new Date() })
      .where(eq(scheduledTasks.id, task.id));

    await db
      .update(taskRuns)
      .set({
        status: "success",
        generatedNotebookId: notebookId,
        summary: text.slice(0, 240),
        finishedAt: new Date(),
      })
      .where(eq(taskRuns.id, runId));

    return { ok: true, runId, generatedNotebookId: notebookId };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Task execution failed";
    await db
      .update(taskRuns)
      .set({
        status: "failed",
        error: message,
        finishedAt: new Date(),
      })
      .where(eq(taskRuns.id, runId));

    return { ok: false, runId, error: message };
  }
}

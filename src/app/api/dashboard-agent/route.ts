import { NextResponse } from "next/server";
import { stepCountIs, streamText, tool } from "ai";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { notebooks, pages } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-response";
import { assertAndConsume, assertPlanAllows } from "@/lib/quotas";
import { getLanguageModel } from "@/lib/ai/provider";
import { getNotebookOrThrow } from "@/lib/notebooks/access";
import { COVER_PRESETS, PAGE_TEMPLATES } from "@/lib/notebooks/templates";
import { isValidCron, isValidTimeZone, nextRunAt } from "@/lib/cron/cron-expr";

const ChatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(12_000),
});

const DashboardAgentBodySchema = z.object({
  messages: z.array(ChatMessageSchema).min(1).max(30),
});

const SYSTEM_PROMPT = [
  "You are the dashboard assistant for PL Agentic Notebook (a Bangla-English smart notebook app).",
  "You help the user (1) create notebooks, (2) set up a recurring scheduled AI research task, and (3) understand their notebooks.",
  "",
  "Rules:",
  "- Be concise, friendly and bilingual: English labels with a short Bangla helper line when useful.",
  "- Before calling propose_schedule you MUST know: a title, a clear research prompt, and a cadence (cron). If any is missing or vague, ask ONE short follow-up question instead of guessing.",
  "- Interpret cadence in the user's timezone (default Asia/Dhaka). Confirm the timezone when the user gives a time.",
  "- Available cron syntax: minute hour day-of-month month day-of-week. Example: '0 8 * * *' = every day 8:00 AM.",
  "- Call list_notebooks when the user wants to append to an existing notebook instead of creating a new one.",
  "- After create_notebook or propose_schedule, briefly tell the user what happens next.",
  "- Never invent notebook ids. Only use ids returned by list_notebooks/create_notebook.",
].join("\n");

const NOTEBOOK_CATEGORIES = ["study", "project", "idea", "personal"] as const;

/**
 * Streaming dashboard agent (NDJSON).
 *
 * Events:
 *   {"type":"text","delta":"..."}                 incremental assistant text
 *   {"type":"tool","toolName":"...","output":{}}   tool result for Generative UI
 *   {"type":"error","message":"..."}               stream error
 *   {"type":"done"}                                end of turn
 */
export async function POST(req: Request) {
  try {
    const { user } = await requireUser();
    const body: unknown = await req.json();
    const input = DashboardAgentBodySchema.parse(body);

    // One AI action per turn, enforced atomically before any generation.
    await assertAndConsume(user.id, "ai_chat");

    const { model } = getLanguageModel("haiku");
    const db = getDb();

    const createNotebookTool = tool({
      description:
        "Create a new notebook for the user. Use a short descriptive title and pick the closest category.",
      inputSchema: z.object({
        title: z.string().trim().min(1).max(120),
        template: z
          .string()
          .trim()
          .max(60)
          .optional()
          .describe("Page template id, e.g. lined, grid, cornell, cq_sheet, tech_notes."),
        category: z.enum(NOTEBOOK_CATEGORIES).default("study"),
      }),
      execute: async ({ title, template, category }) => {
        await assertPlanAllows(user.id, "create_notebook");
        const notebookId = crypto.randomUUID();
        const defaultTemplate =
          PAGE_TEMPLATES.find((item) => item.id === template)?.id ??
          PAGE_TEMPLATES.find((item) => item.id === "lined")?.id ??
          "lined";

        const [created] = await db
          .insert(notebooks)
          .values({
            id: notebookId,
            userId: user.id,
            title,
            category,
            coverUrl: COVER_PRESETS[0].gradient,
            coverKind: "preset",
            defaultTemplate,
            pageCount: 1,
          })
          .returning();

        await db.insert(pages).values({
          id: crypto.randomUUID(),
          notebookId,
          pageNumber: 1,
          template: defaultTemplate,
        });

        return {
          ok: true,
          notebook: {
            id: created.id,
            title: created.title,
            category: created.category,
            defaultTemplate: created.defaultTemplate,
            coverUrl: created.coverUrl,
            updatedAt: created.updatedAt.toISOString(),
          },
        };
      },
    });

    const proposeScheduleTool = tool({
      description:
        "Propose a recurring scheduled research task. Only call after you know the title, prompt and cadence. This does not save anything: the user confirms in a form.",
      inputSchema: z.object({
        title: z.string().trim().min(1).max(120),
        prompt: z.string().trim().min(3).max(2000),
        cron: z.string().trim().min(5).max(60),
        timezone: z.string().trim().default("Asia/Dhaka"),
        createNewNotebook: z.boolean().default(true),
        targetNotebookId: z.string().min(1).max(80).nullable().optional(),
        browserEnabled: z.boolean().default(true),
        language: z.enum(["bn", "en", "mixed"]).default("mixed"),
      }),
      execute: async (proposal) => {
        const cronValid = isValidCron(proposal.cron);
        const timezoneValid = isValidTimeZone(proposal.timezone);

        if (proposal.targetNotebookId) {
          await getNotebookOrThrow(user.id, proposal.targetNotebookId);
        }

        const next = cronValid && timezoneValid
          ? nextRunAt(proposal.cron, proposal.timezone)?.toISOString() ?? null
          : null;

        return {
          ok: cronValid && timezoneValid,
          kind: "schedule_proposal",
          proposal: {
            title: proposal.title,
            prompt: proposal.prompt,
            cron: proposal.cron,
            timezone: proposal.timezone,
            createNewNotebook: proposal.createNewNotebook,
            targetNotebookId: proposal.targetNotebookId ?? null,
            browserEnabled: proposal.browserEnabled,
            language: proposal.language,
          },
          cronValid,
          timezoneValid,
          nextRunAt: next,
          message: cronValid && timezoneValid ? undefined : "Invalid cron or timezone",
        };
      },
    });

    const listNotebooksTool = tool({
      description: "List the user's notebooks so you can pick a target for a schedule.",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(40).default(15),
      }),
      execute: async ({ limit }) => {
        const rows = await db
          .select({
            id: notebooks.id,
            title: notebooks.title,
            category: notebooks.category,
            pageCount: notebooks.pageCount,
          })
          .from(notebooks)
          .where(eq(notebooks.userId, user.id))
          .orderBy(desc(notebooks.updatedAt))
          .limit(limit);
        return { ok: true, notebooks: rows };
      },
    });

    const result = streamText({
      model,
      system: SYSTEM_PROMPT,
      messages: input.messages.map((message) => ({
        role: message.role,
        content: message.content,
      })),
      tools: {
        create_notebook: createNotebookTool,
        propose_schedule: proposeScheduleTool,
        list_notebooks: listNotebooksTool,
      },
      stopWhen: stepCountIs(6),
      abortSignal: req.signal,
    });

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (payload: Record<string, unknown>) => {
          controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
        };

        try {
          for await (const part of result.fullStream) {
            if (part.type === "text-delta") {
              send({ type: "text", delta: part.text });
            } else if (part.type === "tool-result") {
              send({ type: "tool", toolName: part.toolName, output: part.output });
            } else if (part.type === "error") {
              const message =
                part.error instanceof Error ? part.error.message : "Agent error";
              send({ type: "error", message });
            }
          }
          send({ type: "done" });
          controller.close();
        } catch (err) {
          send({
            type: "error",
            message: err instanceof Error ? err.message : "Agent stream failed",
          });
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

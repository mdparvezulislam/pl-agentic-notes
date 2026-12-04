import { stepCountIs, streamText, tool } from "ai";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { usageCounters } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { getNotebookOrThrow } from "@/lib/notebooks/access";
import { assertPlanAllows, getUsagePeriod } from "@/lib/quotas";
import { handleApiError } from "@/lib/api-response";
import { getLanguageModel } from "@/lib/ai/provider";
import { buildNotebookSystemPrompt } from "@/lib/ai/prompts/notebook-agent";
import {
  closeBrowserbaseSession,
  isBrowserbaseConfigured,
  startBrowserbaseSession,
} from "@/lib/browser/browserbase";

const AgentRequestSchema = z.object({
  notebookId: z.string().min(1),
  pageId: z.string().min(1),
  mode: z.enum(["chat", "write"]).default("chat"),
  provider: z.enum(["google", "anthropic", "openai"]).default("google"),
  pageSummary: z.string().max(8000).default(""),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(12000),
      }),
    )
    .min(1)
    .max(30),
  attachment: z
    .object({
      name: z.string(),
      mimeType: z.string(),
      base64: z.string().max(7_200_000), // ~5MB binary
    })
    .optional(),
});

export async function POST(req: Request) {
  try {
    const { user } = await requireUser();
    await assertPlanAllows(user.id, "ai_chat");

    const body = await req.json();
    const input = AgentRequestSchema.parse(body);
    await getNotebookOrThrow(user.id, input.notebookId);

    const { model } = getLanguageModel(input.provider);
    const system = buildNotebookSystemPrompt({
      mode: input.mode,
      pageSummary: input.pageSummary,
    });

    const formattedMessages = input.messages.map((m, idx) => {
      const isLastUser = idx === input.messages.length - 1 && m.role === "user";
      if (isLastUser && input.attachment) {
        return {
          role: "user" as const,
          content: [
            { type: "text" as const, text: m.content },
            {
              type: "file" as const,
              data: input.attachment.base64,
              mediaType: input.attachment.mimeType,
            },
          ],
        };
      }
      return { role: m.role, content: m.content };
    });

    const browseTool = {
      browse_web: tool({
        description:
          "Browse a live website URL to gather up-to-date information, news, or research. Use when the user asks for latest or live web info.",
        inputSchema: z.object({
          url: z.string().url(),
          goal: z.string().max(300),
        }),
        execute: async ({ url, goal }) => {
          let sessionInfo: { sessionId: string; liveViewUrl: string } | null = null;
          if (isBrowserbaseConfigured()) {
            sessionInfo = await startBrowserbaseSession(user.id).catch(() => null);
          }

          try {
            const res = await fetch(url, {
              headers: { "User-Agent": "PLAgenticNotebookBot/1.0" },
            });
            const html = await res.text();
            const stripped = html
              .replace(/<script[\s\S]*?<\/script>/gi, " ")
              .replace(/<style[\s\S]*?<\/style>/gi, " ")
              .replace(/<[^>]+>/g, " ")
              .replace(/\s+/g, " ")
              .trim()
              .slice(0, 4000);

            const needsTakeControl = /captcha|verify you are human|sign in to continue/i.test(
              stripped,
            );

            if (sessionInfo && !needsTakeControl) {
              await closeBrowserbaseSession(user.id, sessionInfo.sessionId);
            }

            return {
              ok: true,
              kind: "browser",
              url,
              goal,
              excerpt: stripped,
              needsTakeControl,
              sessionId: sessionInfo?.sessionId,
              liveViewUrl: sessionInfo?.liveViewUrl,
            };
          } catch (err) {
            if (sessionInfo) {
              await closeBrowserbaseSession(user.id, sessionInfo.sessionId);
            }
            return {
              ok: false,
              kind: "browser",
              url,
              error: err instanceof Error ? err.message : "Failed to fetch URL",
            };
          }
        },
      }),
    };

    const writeTools =
      input.mode === "write"
        ? {
            ...browseTool,
            add_notes: tool({
              description:
                "Add structured markdown notes (headings, lists, code, KaTeX math, tables) onto the current notebook page.",
              inputSchema: z.object({
                markdown: z.string().min(1).max(6000),
              }),
              execute: async ({ markdown }) => ({ ok: true, kind: "notes", markdown }),
            }),
            draw_diagram: tool({
              description:
                "Draw a clean flowchart or concept diagram on the notebook page with labeled nodes and directed edges.",
              inputSchema: z.object({
                title: z.string().max(120),
                nodes: z
                  .array(
                    z.object({
                      id: z.string(),
                      label: z.string().max(80),
                      color: z.string().optional(),
                    }),
                  )
                  .min(2)
                  .max(10),
                edges: z
                  .array(
                    z.object({
                      from: z.string(),
                      to: z.string(),
                      label: z.string().optional(),
                    }),
                  )
                  .max(15),
              }),
              execute: async (spec) => ({ ok: true, kind: "diagram", spec }),
            }),
            create_page: tool({
              description: "Create a new page in the notebook when the current page is full.",
              inputSchema: z.object({
                template: z.string().default("lined"),
              }),
              execute: async ({ template }) => ({ ok: true, kind: "create_page", template }),
            }),
          }
        : browseTool;

    const result = streamText({
      model,
      system,
      messages: formattedMessages,
      tools: writeTools,
      stopWhen: stepCountIs(5),
    });

    // Increment daily AI usage counter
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

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const part of result.fullStream) {
            if (part.type === "text-delta") {
              controller.enqueue(
                encoder.encode(JSON.stringify({ type: "text", delta: part.text }) + "\n"),
              );
            } else if (part.type === "tool-result") {
              controller.enqueue(
                encoder.encode(
                  JSON.stringify({
                    type: "tool_result",
                    toolName: part.toolName,
                    output: part.output,
                  }) + "\n",
                ),
              );
            }
          }
          controller.enqueue(encoder.encode(JSON.stringify({ type: "done" }) + "\n"));
          controller.close();
        } catch (err) {
          controller.enqueue(
            encoder.encode(
              JSON.stringify({
                type: "error",
                message: err instanceof Error ? err.message : "Streaming error",
              }) + "\n",
            ),
          );
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

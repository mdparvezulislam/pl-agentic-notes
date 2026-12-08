import { tool } from "ai";
import type { ToolSet } from "ai";
import { z } from "zod";
import { MAX_PAGES_PER_RUN } from "@/lib/ai/budget";
import {
  AgentElementInputSchema,
  AgentElementPatchSchema,
  applyAgentElementUpdate,
  applyAgentElements,
  applyAgentLayout,
  createAgentPage,
  type AgentPageInfo,
} from "@/lib/ai/apply";
import { LAYOUT_IDS, LayoutSlotValuesSchema } from "@/lib/notebooks/insert-layouts";
import { buildCaseStorySlotValues } from "@/lib/ai/case-story/assembler";
import { runCaseStoryPipeline } from "@/lib/ai/case-story/pipeline";
import { buildPresentationSlotValues } from "@/lib/ai/presentation/compilers";
import { runPresentationPipeline } from "@/lib/ai/presentation/pipeline";

const ModelSlotValuesSchema = z
  .object({
    heading: z.string().optional(),
    texts: z.array(z.string()).optional(),
    lists: z
      .array(
        z.object({
          items: z.array(z.object({ text: z.string(), checked: z.boolean().optional() })),
        }),
      )
      .optional(),
    tables: z
      .array(
        z.object({
          rows: z.array(z.array(z.string())),
        }),
      )
      .optional(),
    codes: z
      .array(
        z.object({
          code: z.string(),
          language: z.string().optional(),
        }),
      )
      .optional(),
    equations: z.array(z.object({ latex: z.string() })).optional(),
    diagrams: z
      .array(
        z.object({
          title: z.string().optional(),
          nodes: z.array(z.object({ id: z.string().optional(), label: z.string() })).optional(),
        }),
      )
      .optional(),
  })
  .optional();

export interface NotebookToolContext {
  userId: string;
  notebookId: string;
  pageId: string;
  agentRunId: string;
  /** Shared per-run counter so page creation cannot run away. */
  createdPages: AgentPageInfo[];
}

export type NotebookToolName =
  | "add_elements"
  | "add_element"
  | "insert_layout"
  | "update_element"
  | "create_page";

/**
 * Write-mode tools. Every mutation goes through `apply.ts`, which validates the
 * content schema, runs placement.ts and only then touches the database.
 */
export function buildNotebookTools(ctx: NotebookToolContext): ToolSet {
  return {
    add_elements: tool({
      description:
        "Preferred: write multiple structured blocks (up to 12) to a notebook page in ONE call to save time and tokens. " +
        "Do NOT pass coordinates — placement decides x/y and auto-creates pages when full.",
      inputSchema: z.object({
        pageId: z.string().min(1).optional(),
        elements: z.array(AgentElementInputSchema).min(1).max(12),
      }),
      execute: async ({ pageId, elements }) => {
        const targetPageId = pageId ?? ctx.pageId;
        const result = await applyAgentElements({
          userId: ctx.userId,
          notebookId: ctx.notebookId,
          pageId: targetPageId,
          agentRunId: ctx.agentRunId,
          items: elements,
          pagesAlreadyCreated: ctx.createdPages.length,
        });
        ctx.createdPages.push(...result.pages);
        return { ...result, runId: ctx.agentRunId };
      },
    }),

    add_element: tool({
      description:
        "Write one structured block (heading/paragraph, sticky, list, table, code, equation, link, divider or diagram) to a notebook page. " +
        "Do NOT pass coordinates — the placement engine decides x/y and avoids overlap. " +
        "Omit pageId to write on the current page. If the current page is full, a new page is created automatically and returned in `pages`.",
      inputSchema: z.object({
        pageId: z.string().min(1).optional(),
        element: AgentElementInputSchema,
      }),
      execute: async ({ pageId, element }) => {
        const targetPageId = pageId ?? ctx.pageId;
        const result = await applyAgentElements({
          userId: ctx.userId,
          notebookId: ctx.notebookId,
          pageId: targetPageId,
          agentRunId: ctx.agentRunId,
          items: [element],
          pagesAlreadyCreated: ctx.createdPages.length,
        });
        ctx.createdPages.push(...result.pages);
        return { ...result, runId: ctx.agentRunId };
      },
    }),

    insert_layout: tool({
      description:
        "Insert one of 50 unique full-page A4 working templates (Career & BD Letters: bd_modern_cv, bd_executive_cv, bd_ats_tech_cv, bd_photo_corporate_cv, bdjobs_standard_cv, bd_classic_formal_cv, bd_biodata, marriage_family_biodata, cover_letter_bd, bangla_application, english_application, police_bank_application, noc_experience_cert, employee_appointment_offer; Office & Operations: cash_memo_voucher, purchase_order_bd, salary_payslip_bd, daily_expense_voucher, rent_service_agreement, office_notice_circular, daily_attendance_handover; Business: project_brief, presentation_deck, quotation_tender_bd, campaign_planner, invoice_quote, meeting_summary; Study: cornell_notes, cq_mcq_sheet, formula_sheet, exam_revision, lab_report; Teacher: lesson_plan, tuition_batch_sheet, grading_rubric, assignment_sheet; Planning/Analysis: kanban_board, weekly_planner, goal_okr, swot_grid, comparison_matrix, mind_map, case_story; Tech: system_architecture_blueprint, tech_architecture, bug_report, api_spec; Daily: daily_routine, book_notes, budget_tracker). " +
        "ALWAYS pass full `slotValues` strictly matching that template's exact `heading`, `texts[i]`, `lists[i]`, `tables[i]`, `codes[i]`, `equations[i]`, `diagrams[i]` slot map from the system prompt — NEVER leave bracketed `[...]` placeholders and NEVER shift body content into signature/header boxes!",
      inputSchema: z.object({
        layoutId: z.string().default("cornell_notes"),
        title: z.string().optional(),
        slotValues: ModelSlotValuesSchema,
        pageId: z.string().optional(),
      }),
      execute: async ({ layoutId, title, slotValues, pageId }) => {
        const resolvedLayoutId = (LAYOUT_IDS as readonly string[]).includes(layoutId)
          ? layoutId
          : "cornell_notes";
        const parsedSlots = slotValues ? LayoutSlotValuesSchema.parse(slotValues) : undefined;
        const targetPageId = pageId ?? ctx.pageId;
        const result = await applyAgentLayout({
          userId: ctx.userId,
          notebookId: ctx.notebookId,
          pageId: targetPageId,
          agentRunId: ctx.agentRunId,
          layoutId: resolvedLayoutId,
          title,
          slotValues: parsedSlots,
          pagesAlreadyCreated: ctx.createdPages.length,
        });
        ctx.createdPages.push(...result.pages);
        if (result.pages.length > 0) {
          ctx.pageId = result.pageId;
        }
        return { ...result, runId: ctx.agentRunId };
      },
    }),

    update_element: tool({
      description:
        "Update an existing element on the current notebook (content, style, width or height). " +
        "Never use this to move an element by coordinates; placement owns positions.",
      inputSchema: z.object({
        elementId: z.string().min(1),
        patch: AgentElementPatchSchema,
      }),
      execute: async ({ elementId, patch }) => {
        const element = await applyAgentElementUpdate({
          userId: ctx.userId,
          notebookId: ctx.notebookId,
          elementId,
          patch,
          agentRunId: ctx.agentRunId,
        });
        return { ok: true, kind: "update", runId: ctx.agentRunId, element };
      },
    }),

    create_page: tool({
      description:
        "Create a new page in this notebook when the current page is full or the user asks for a new page. " +
        "Returns the new page id; use it as `pageId` in later add_element calls.",
      inputSchema: z.object({
        template: z.string().min(1).max(40).default("lined"),
      }),
      execute: async ({ template }) => {
        if (ctx.createdPages.length >= MAX_PAGES_PER_RUN) {
          return {
            ok: false,
            kind: "page",
            error: `A single run may create at most ${MAX_PAGES_PER_RUN} pages. Ask the user before adding more.`,
          };
        }
        const page = await createAgentPage({
          userId: ctx.userId,
          notebookId: ctx.notebookId,
          template,
        });
        ctx.createdPages.push(page);
        ctx.pageId = page.id;
        return { ok: true, kind: "page", runId: ctx.agentRunId, page };
      },
    }),

    generate_case_story: tool({
      description:
        "Run the multi-agent Case Story pipeline on a person's spoken or written life/case account (Bangla or English — success, failure, recovery, or mixed) and populate the `case_story` A4 layout with fact-grounded scenes, narrative arc flow, lessons, and source notes.",
      inputSchema: z.object({
        rawInput: z.string(),
        protagonistHint: z.string().optional(),
        storyTypeHint: z.string().optional(),
        povHint: z.string().optional(),
        pageId: z.string().optional(),
      }),
      execute: async ({ rawInput, protagonistHint, storyTypeHint, povHint, pageId }) => {
        const targetPageId = pageId ?? ctx.pageId;
        const storyResult = await runCaseStoryPipeline({
          rawInput,
          protagonistHint,
          storyTypeHint,
          povHint,
        });
        const slotValues = buildCaseStorySlotValues({
          brief: storyResult.brief,
          arcType: storyResult.arcType,
          storyMap: storyResult.storyMap,
          scenes: storyResult.scenes,
          lessons: storyResult.lessons,
          gaps: storyResult.gaps,
        });
        const result = await applyAgentLayout({
          userId: ctx.userId,
          notebookId: ctx.notebookId,
          pageId: targetPageId,
          agentRunId: ctx.agentRunId,
          layoutId: "case_story",
          title: slotValues.heading,
          slotValues,
          pagesAlreadyCreated: ctx.createdPages.length,
        });
        ctx.createdPages.push(...result.pages);
        if (result.pages.length > 0) {
          ctx.pageId = result.pageId;
        }
        return {
          ...result,
          runId: ctx.agentRunId,
          markdown: storyResult.markdown,
          followUpQuestions: storyResult.followUpQuestions,
        };
      },
    }),

    generate_presentation: tool({
      description:
        "Run the multi-agent Presentation AI pipeline on raw data (CSV/JSON/text) or a topic brief (Bangla or English) to produce a Deck IR, Minto pyramid, action-title slide outline, and populate `presentation_deck` on the notebook page.",
      inputSchema: z.object({
        rawInput: z.string(),
        topicHint: z.string().optional(),
        audienceAndGoalHint: z.string().optional(),
        themeHint: z.string().optional(),
        durationMin: z.number().optional(),
        generateImages: z.boolean().default(true),
        pageId: z.string().optional(),
      }),
      execute: async ({
        rawInput,
        topicHint,
        audienceAndGoalHint,
        themeHint,
        durationMin,
        generateImages,
        pageId,
      }) => {
        const targetPageId = pageId ?? ctx.pageId;
        const deck = await runPresentationPipeline({
          rawInput,
          topicHint,
          audienceAndGoalHint,
          themeHint,
          durationMin,
          generateImages,
        });
        const slotValues = buildPresentationSlotValues(deck);
        const result = await applyAgentLayout({
          userId: ctx.userId,
          notebookId: ctx.notebookId,
          pageId: targetPageId,
          agentRunId: ctx.agentRunId,
          layoutId: "presentation_deck",
          title: slotValues.heading,
          slotValues,
          pagesAlreadyCreated: ctx.createdPages.length,
        });
        ctx.createdPages.push(...result.pages);
        if (result.pages.length > 0) {
          ctx.pageId = result.pageId;
        }
        return {
          ...result,
          runId: ctx.agentRunId,
          deckTitle: deck.meta.title,
          slideCount: deck.slides.length,
          qaPassed: deck.qa.passed,
        };
      },
    }),
  };
}

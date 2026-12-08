import "server-only";
import { and, asc, eq, max, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { notebooks, pageElements, pages } from "@/db/schema";
import { AppError } from "@/lib/errors";
import {
  ElementContentSchema,
  ElementStyleSchema,
  ElementTypeSchema,
  type ElementContent,
  type ElementStyle,
  type ElementType,
} from "@/lib/notebooks/elements";
import { getPageOrThrow } from "@/lib/notebooks/access";
import {
  deduplicateCanvasElements,
  placeElementsNonOverlapping,
} from "@/lib/notebooks/placement";
import { PAGE_TEMPLATES } from "@/lib/notebooks/templates";
import {
  buildInsertLayoutElements,
  isSinglePageLayout,
  positionLayoutInPageSpace,
  splitLayoutOverflowPages,
  type LayoutSlotValues,
} from "@/lib/notebooks/insert-layouts";
import {
  estimateTextHeight,
  hasBangla,
} from "@/lib/notebooks/element-factory";
import { MAX_PAGES_PER_RUN } from "@/lib/ai/budget";
import type { CanvasElement } from "@/store/use-notebook-doc";

/* ────────────────────────── model-facing schema ────────────────────────── */

const DiagramNodeInput = z.object({
  id: z.string().min(1).max(48),
  label: z.string().min(1).max(160),
  color: z.string().max(32).optional(),
});

const DiagramEdgeInput = z.object({
  from: z.string().min(1).max(48),
  to: z.string().min(1).max(48),
  label: z.string().max(80).optional(),
});

const PlainContentSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("text"),
    text: z.string().min(1).max(9000),
    lang: z.enum(["bn", "en"]).optional(),
  }),
  z.object({
    kind: z.literal("sticky"),
    text: z.string().min(1).max(2000),
    lang: z.enum(["bn", "en"]).optional(),
  }),
  z.object({
    kind: z.literal("list"),
    variant: z.enum(["bullet", "ordered", "checklist"]),
    items: z
      .array(
        z.object({
          text: z.string().min(1).max(500),
          checked: z.boolean().optional(),
        }),
      )
      .min(1)
      .max(40),
  }),
  z.object({
    kind: z.literal("table"),
    rows: z.array(z.array(z.string().max(300)).min(1).max(10)).min(1).max(40),
    hasHeader: z.boolean().default(true),
  }),
  z.object({
    kind: z.literal("code"),
    code: z.string().min(1).max(6000),
    language: z.string().max(40).default("typescript"),
  }),
  z.object({
    kind: z.literal("equation"),
    latex: z.string().min(1).max(2000),
    displayMode: z.boolean().default(true),
  }),
  z.object({
    kind: z.literal("link"),
    url: z.string().url().max(2000),
    title: z.string().max(200).optional(),
    description: z.string().max(500).optional(),
  }),
  z.object({ kind: z.literal("divider") }),
]);

const DiagramContentSchema = z.object({
  kind: z.literal("diagram"),
  title: z.string().max(120).optional(),
  nodes: z.array(DiagramNodeInput).min(1).max(12),
  edges: z.array(DiagramEdgeInput).max(20).default([]),
});

export const AgentContentSchema = z.union([PlainContentSchema, DiagramContentSchema]);
export type AgentContentInput = z.infer<typeof AgentContentSchema>;

export const AgentElementInputSchema = z.object({
  type: ElementTypeSchema.optional(),
  content: AgentContentSchema,
  style: ElementStyleSchema.optional(),
  width: z.number().min(80).max(700).optional(),
  height: z.number().min(24).max(1000).optional(),
});

export type AgentElementInput = z.infer<typeof AgentElementInputSchema>;

export const AgentElementPatchSchema = z
  .object({
    content: AgentContentSchema.optional(),
    style: ElementStyleSchema.optional(),
    width: z.number().min(80).max(700).optional(),
    height: z.number().min(24).max(1000).optional(),
  })
  .refine(
    (patch) =>
      patch.content !== undefined ||
      patch.style !== undefined ||
      patch.width !== undefined ||
      patch.height !== undefined,
    { message: "Patch must change content, style, width or height." },
  );

export type AgentElementPatch = z.infer<typeof AgentElementPatchSchema>;

/* ───────────────────────────── conversion ─────────────────────────────── */

export interface AppliedElement {
  id: string;
  pageId: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
  content: ElementContent;
  style: ElementStyle;
  createdBy: "agent";
  agentRunId: string | null;
}

export interface AgentPageInfo {
  id: string;
  notebookId: string;
  pageNumber: number;
  template: string;
  version: number;
}

const PAGE_WIDTH_INNER = 580;

function layoutDiagram(content: z.infer<typeof DiagramContentSchema>): {
  content: ElementContent;
  width: number;
  height: number;
} {
  const columns = 3;
  const nodeWidth = 150;
  const nodeHeight = 56;
  const gapX = 40;
  const gapY = 44;
  const rows = Math.ceil(content.nodes.length / columns);
  const nodes = content.nodes.map((node, index) => ({
    id: node.id,
    label: node.label,
    color: node.color,
    x: 24 + (index % columns) * (nodeWidth + gapX),
    y: 44 + Math.floor(index / columns) * (nodeHeight + gapY),
    width: nodeWidth,
    height: nodeHeight,
  }));

  const parsed = ElementContentSchema.parse({
    kind: "diagram",
    title: content.title,
    nodes,
    edges: content.edges,
  });

  return {
    content: parsed,
    width: PAGE_WIDTH_INNER,
    height: rows * (nodeHeight + gapY) + 64,
  };
}

function unescapeText(text: string): string {
  return text.replace(/\\r\\n/g, "\n").replace(/\\n/g, "\n").replace(/\\t/g, "  ");
}

function cleanInlineMath(expr: string): string {
  return expr
    .replace(/\\[,;:!]/g, " ")
    .replace(/\\text\{([^}]*)\}/g, "$1")
    .replace(/\\mathrm\{([^}]*)\}/g, "$1")
    .replace(/\\times/g, "×")
    .replace(/\\cdot/g, "·")
    .replace(/\\div/g, "÷")
    .replace(/\\pm/g, "±")
    .replace(/\\approx/g, "≈")
    .replace(/\\le/g, "≤")
    .replace(/\\ge/g, "≥")
    .replace(/\\(?:rightarrow|to)/g, "→")
    .replace(/\^\{?-1\}?/g, "⁻¹")
    .replace(/\^\{?-2\}?/g, "⁻²")
    .replace(/\^\{?-3\}?/g, "⁻³")
    .replace(/\^\{?2\}?/g, "²")
    .replace(/\^\{?3\}?/g, "³")
    .replace(/[{}]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Normalizes escapes and strips raw markdown/LaTeX markers from plain canvas text. */
export function cleanNotebookText(raw: string): string {
  return unescapeText(raw)
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/\$([^$\n]+)\$/g, (_, expr: string) => cleanInlineMath(expr))
    .replace(/`([^`\n]+)`/g, "$1");
}

function measureContent(content: AgentContentInput): {
  type: ElementType;
  content: ElementContent;
  width: number;
  height: number;
} {
  switch (content.kind) {
    case "diagram": {
      const laidOut = layoutDiagram(content);
      return { type: "diagram", ...laidOut };
    }
    case "text": {
      const normalizedText = cleanNotebookText(content.text);
      const lang = content.lang ?? (hasBangla(normalizedText) ? "bn" : "en");
      const fontSize = 17;
      const isBn = lang === "bn";
      const charsPerLine = Math.max(22, Math.floor(620 / (fontSize * (isBn ? 0.68 : 0.55))));
      return {
        type: "text",
        content: ElementContentSchema.parse({ ...content, text: normalizedText, lang }),
        width: 640,
        height: Math.max(56, estimateTextHeight(normalizedText, charsPerLine, fontSize, isBn)),
      };
    }
    case "sticky": {
      const normalizedText = cleanNotebookText(content.text);
      const lang = content.lang ?? (hasBangla(normalizedText) ? "bn" : "en");
      const isBn = lang === "bn";
      const charsPerLine = isBn ? 18 : 24;
      const wrappedLines = Math.max(
        1,
        normalizedText
          .split("\n")
          .reduce((sum, seg) => sum + Math.max(1, Math.ceil(Math.max(1, seg.length) / charsPerLine)), 0),
      );
      return {
        type: "sticky",
        content: ElementContentSchema.parse({ ...content, text: normalizedText, lang }),
        width: 220,
        height: Math.max(68, Math.min(480, wrappedLines * (isBn ? 26 : 24) + 28)),
      };
    }
    case "list": {
      const normalizedItems = content.items.map((item) => ({
        ...item,
        text: cleanNotebookText(item.text),
      }));
      const hasBnItems = normalizedItems.some((item) => hasBangla(item.text));
      const charsPerLine = hasBnItems ? 46 : 56;
      const rowStep = hasBnItems ? 29 : 26;
      const totalLines = normalizedItems.reduce((sum, item) => {
        const segments = item.text.split("\n");
        const wrapped = segments.reduce(
          (acc, seg) => acc + Math.max(1, Math.ceil(Math.max(1, seg.length) / charsPerLine)),
          0,
        );
        return sum + wrapped;
      }, 0);
      return {
        type: "list",
        content: ElementContentSchema.parse({ ...content, items: normalizedItems }),
        width: 640,
        height: Math.max(84, totalLines * rowStep + normalizedItems.length * 6 + 30),
      };
    }
    case "table": {
      const colCount = Math.max(1, ...content.rows.map((r) => r.length));
      const colWidth = Math.max(56, Math.floor(680 / colCount) - 18);
      const allCells = content.rows.flat().join(" ");
      const isBn = hasBangla(allCells);
      const charsPerLine = Math.max(8, Math.floor(colWidth / (isBn ? 8.5 : 7.0)));
      const rowStep = isBn ? 22 : 19;
      const totalHeight = content.rows.reduce((sum, row) => {
        const maxLines = Math.max(
          1,
          ...row.map((cell) => Math.max(1, Math.ceil((cell || " ").length / charsPerLine))),
        );
        return sum + maxLines * rowStep + 14;
      }, 16);
      return {
        type: "table",
        content: ElementContentSchema.parse(content),
        width: 680,
        height: Math.max(100, totalHeight),
      };
    }
    case "code":
      return {
        type: "code",
        content: ElementContentSchema.parse(content),
        width: 680,
        height: Math.max(96, content.code.split("\n").length * 20 + 36),
      };
    case "equation":
      return {
        type: "equation",
        content: ElementContentSchema.parse(content),
        width: 460,
        height: 84,
      };
    case "link":
      return {
        type: "link",
        content: ElementContentSchema.parse(content),
        width: 560,
        height: 120,
      };
    case "divider":
      return {
        type: "divider",
        content: ElementContentSchema.parse(content),
        width: 640,
        height: 12,
      };
    default: {
      const exhaustive: never = content;
      throw new AppError({
        code: "INVALID_ELEMENT",
        status: 400,
        messageBn: "এই ধরনের এলিমেন্ট লেখা যায় না।",
        messageEn: `Unsupported element content: ${String(exhaustive)}`,
      });
    }
  }
}

function typeForContent(content: AgentContentInput): ElementType {
  return content.kind;
}

function defaultsForType(type: ElementType, content: AgentContentInput): ElementStyle {
  if (type === "sticky") return { stickyColor: "yellow" };
  if (type === "code") return { fontFamily: "mono" };
  if (content.kind === "text") {
    return { fontFamily: hasBangla(content.text) ? "bn" : "sans", fontSize: 17 };
  }
  return {};
}

export function buildElementFromInput(
  input: AgentElementInput,
  params: { pageId: string; zIndex: number },
): CanvasElement {
  const measured = measureContent(input.content);
  const expectedType = typeForContent(input.content);
  if (input.type && input.type !== expectedType) {
    throw new AppError({
      code: "INVALID_ELEMENT",
      status: 400,
      messageBn: "এলিমেন্টের ধরন ও কনটেন্ট মিলছে না।",
      messageEn: `Element type "${input.type}" does not match content kind "${input.content.kind}".`,
    });
  }

  const width = Math.min(700, Math.max(80, input.width ?? measured.width));
  const height = Math.min(1000, Math.max(24, input.height ?? measured.height));

  return {
    id: crypto.randomUUID(),
    pageId: params.pageId,
    type: measured.type,
    x: 56,
    y: 56,
    width,
    height,
    rotation: 0,
    zIndex: params.zIndex,
    content: measured.content,
    style: { ...defaultsForType(measured.type, input.content), ...(input.style ?? {}) },
    createdBy: "agent",
  };
}

const CREATED_BY = z.enum(["user", "agent", "voice", "import"]);

function rowToCanvasElement(row: typeof pageElements.$inferSelect): CanvasElement | null {
  const type = ElementTypeSchema.safeParse(row.type);
  const content = ElementContentSchema.safeParse(row.content);
  const style = ElementStyleSchema.safeParse(row.style ?? {});
  const createdBy = CREATED_BY.safeParse(row.createdBy);
  if (!type.success || !content.success) return null;
  return {
    id: row.id,
    pageId: row.pageId,
    type: type.data,
    x: row.x,
    y: row.y,
    width: row.width,
    height: row.height,
    rotation: row.rotation,
    zIndex: row.zIndex,
    content: content.data,
    style: style.success ? style.data : {},
    createdBy: createdBy.success ? createdBy.data : "user",
  };
}

function canvasToRow(el: CanvasElement, params: { userId: string; agentRunId: string | null }) {
  return {
    id: el.id,
    pageId: el.pageId,
    userId: params.userId,
    type: el.type,
    x: el.x,
    y: el.y,
    width: el.width,
    height: el.height,
    rotation: el.rotation,
    zIndex: el.zIndex,
    content: el.content,
    style: el.style,
    createdBy: "agent" as const,
    agentRunId: params.agentRunId,
    updatedAt: new Date(),
  };
}

/* ─────────────────────────────── queries ─────────────────────────────── */

export async function loadPageCanvasElements(pageId: string): Promise<CanvasElement[]> {
  const rows = await getDb()
    .select()
    .from(pageElements)
    .where(eq(pageElements.pageId, pageId))
    .orderBy(asc(pageElements.zIndex));
  return rows
    .map(rowToCanvasElement)
    .filter((element): element is CanvasElement => element !== null);
}

async function assertPageInNotebook(params: {
  userId: string;
  notebookId: string;
  pageId: string;
}): Promise<{ id: string; notebookId: string; pageNumber: number; template: string }> {
  const { page } = await getPageOrThrow(params.userId, params.pageId);
  if (page.notebookId !== params.notebookId) {
    throw new AppError({
      code: "PAGE_NOT_FOUND",
      status: 404,
      messageBn: "পেজটি এই নোটবুকের নয়।",
      messageEn: "Page does not belong to this notebook.",
    });
  }
  return page;
}

async function nextPageNumber(notebookId: string): Promise<number> {
  const [row] = await getDb()
    .select({ value: max(pages.pageNumber) })
    .from(pages)
    .where(eq(pages.notebookId, notebookId));
  return Number(row?.value ?? 0) + 1;
}

/* ─────────────────────────────── writes ──────────────────────────────── */

export interface ApplyAddResult {
  ok: true;
  kind: "elements";
  pageId: string;
  elements: AppliedElement[];
  pages: AgentPageInfo[];
  /** Elements that did not fit even after creating the maximum pages. */
  droppedCount: number;
}

/**
 * Writes model-authored elements into `page_elements` using placement.ts as the
 * only coordinate source. Overflow automatically continues on a fresh page
 * (up to MAX_PAGES_PER_RUN) instead of disappearing.
 */
export async function applyAgentElements(params: {
  userId: string;
  notebookId: string;
  pageId: string;
  agentRunId: string | null;
  items: AgentElementInput[];
  pagesAlreadyCreated?: number;
}): Promise<ApplyAddResult> {
  if (params.items.length === 0) {
    return { ok: true, kind: "elements", pageId: params.pageId, elements: [], pages: [], droppedCount: 0 };
  }

  const db = getDb();
  const page = await assertPageInNotebook(params);
  const existing = await loadPageCanvasElements(page.id);
  let zIndex = (existing.at(-1)?.zIndex ?? 0) + 1;

  const builtIncoming = params.items.map((item) =>
    buildElementFromInput(item, { pageId: page.id, zIndex: zIndex++ }),
  );
  const incoming = deduplicateCanvasElements(builtIncoming, existing);
  if (incoming.length === 0) {
    return {
      ok: true,
      kind: "elements",
      pageId: params.pageId,
      elements: [],
      pages: [],
      droppedCount: 0,
    };
  }

  const { placed, overflowed } = placeElementsNonOverlapping({
    existing,
    incoming,
    template: page.template,
  });

  const createdPages: AgentPageInfo[] = [];
  const placedAll: CanvasElement[] = [...placed];
  let remaining = overflowed;
  const pageBudget = Math.max(0, MAX_PAGES_PER_RUN - (params.pagesAlreadyCreated ?? 0));

  let pageNumber =
    remaining.length > 0 && pageBudget > 0 ? await nextPageNumber(params.notebookId) : 0;
  while (remaining.length > 0 && createdPages.length < pageBudget) {
    const newPageId = crypto.randomUUID();
    const moved = remaining.map((element) => ({
      ...element,
      id: crypto.randomUUID(),
      pageId: newPageId,
    }));
    const pageResult = placeElementsNonOverlapping({
      existing: [],
      incoming: moved,
      template: page.template,
    });
    createdPages.push({
      id: newPageId,
      notebookId: params.notebookId,
      pageNumber: pageNumber++,
      template: page.template,
      version: 0,
    });
    placedAll.push(...pageResult.placed);
    remaining = pageResult.overflowed;
  }

  const droppedCount = remaining.length;

  await db.transaction(async (tx) => {
    if (createdPages.length > 0) {
      await tx.insert(pages).values(
        createdPages.map((created) => ({
          id: created.id,
          notebookId: created.notebookId,
          pageNumber: created.pageNumber,
          template: created.template,
        })),
      );
      await tx
        .update(notebooks)
        .set({
          pageCount: sql`${notebooks.pageCount} + ${createdPages.length}`,
          updatedAt: new Date(),
        })
        .where(and(eq(notebooks.id, params.notebookId), eq(notebooks.userId, params.userId)));
    }

    if (placedAll.length > 0) {
      await tx.insert(pageElements).values(
        placedAll.map((element) =>
          canvasToRow(element, { userId: params.userId, agentRunId: params.agentRunId }),
        ),
      );
      await tx
        .update(notebooks)
        .set({
          elementCount: sql`${notebooks.elementCount} + ${placedAll.length}`,
          updatedAt: new Date(),
        })
        .where(and(eq(notebooks.id, params.notebookId), eq(notebooks.userId, params.userId)));
    }
  });

  const applied: AppliedElement[] = placedAll.map((element) => ({
    id: element.id,
    pageId: element.pageId,
    type: element.type,
    x: element.x,
    y: element.y,
    width: element.width,
    height: element.height,
    rotation: element.rotation,
    zIndex: element.zIndex,
    content: element.content,
    style: element.style,
    createdBy: "agent",
    agentRunId: params.agentRunId,
  }));

  return {
    ok: true,
    kind: "elements",
    pageId: params.pageId,
    elements: applied,
    pages: createdPages,
    droppedCount,
  };
}

/**
 * Inserts a structured multi-element layout template on the page (in the next
 * open vertical space, or on a newly created page if the current page is full).
 */
export async function applyAgentLayout(params: {
  userId: string;
  notebookId: string;
  pageId: string;
  agentRunId: string | null;
  layoutId: string;
  title?: string;
  slotValues?: LayoutSlotValues;
  pagesAlreadyCreated?: number;
}): Promise<ApplyAddResult> {
  const db = getDb();
  const page = await assertPageInNotebook(params);
  const existing = await loadPageCanvasElements(page.id);
  const startZIndex = (existing.at(-1)?.zIndex ?? 0) + 1;

  const built = buildInsertLayoutElements(
    params.layoutId,
    page.id,
    startZIndex,
    "agent",
    params.title,
    params.slotValues,
  );
  const { placed, needsNewPage } = positionLayoutInPageSpace(built, existing);

  const createdPages: AgentPageInfo[] = [];
  let targetPageId = page.id;
  let finalElements: CanvasElement[] = placed;

  const pageBudget = Math.max(0, MAX_PAGES_PER_RUN - (params.pagesAlreadyCreated ?? 0));
  const preliminaryChunks = isSinglePageLayout(params.layoutId)
    ? [placed]
    : splitLayoutOverflowPages(placed);
  const needsPageNumber = (needsNewPage && pageBudget > 0) || preliminaryChunks.length > 1;
  let nextPageNum = needsPageNumber ? await nextPageNumber(params.notebookId) : 0;

  if (needsNewPage && pageBudget > 0) {
    const newPageId = crypto.randomUUID();
    createdPages.push({
      id: newPageId,
      notebookId: params.notebookId,
      pageNumber: nextPageNum++,
      template: page.template,
      version: 1,
    });
    targetPageId = newPageId;
    finalElements = built.map((item, idx) => ({
      ...item,
      id: crypto.randomUUID(),
      pageId: newPageId,
      zIndex: idx + 1,
    }));
  }

  // Multi-page notes can spill onto overflow pages; 1-page CVs, applications,
  // and vouchers stay compacted on a single A4 page.
  const chunks = isSinglePageLayout(params.layoutId)
    ? [finalElements]
    : splitLayoutOverflowPages(finalElements);
  if (chunks.length > 1) {
    const remainingBudget = Math.max(0, pageBudget - createdPages.length);
    const [firstChunk, ...extraChunks] = chunks;
    const expanded: CanvasElement[] = [...(firstChunk ?? [])];
    for (const chunk of extraChunks.slice(0, remainingBudget)) {
      const overflowPageId = crypto.randomUUID();
      createdPages.push({
        id: overflowPageId,
        notebookId: params.notebookId,
        pageNumber: nextPageNum++,
        template: page.template,
        version: 1,
      });
      targetPageId = overflowPageId;
      chunk.forEach((item, idx) => {
        expanded.push({
          ...item,
          id: crypto.randomUUID(),
          pageId: overflowPageId,
          zIndex: idx + 1,
        });
      });
    }
    if (extraChunks.length > 0 && remainingBudget > 0) {
      finalElements = expanded;
    }
  }

  await db.transaction(async (tx) => {
    if (createdPages.length > 0) {
      await tx.insert(pages).values(
        createdPages.map((p) => ({
          id: p.id,
          notebookId: p.notebookId,
          pageNumber: p.pageNumber,
          template: p.template,
        })),
      );
      await tx
        .update(notebooks)
        .set({
          pageCount: sql`${notebooks.pageCount} + ${createdPages.length}`,
          updatedAt: new Date(),
        })
        .where(and(eq(notebooks.id, params.notebookId), eq(notebooks.userId, params.userId)));
    }

    if (finalElements.length > 0) {
      await tx.insert(pageElements).values(
        finalElements.map((element) =>
          canvasToRow(element, { userId: params.userId, agentRunId: params.agentRunId }),
        ),
      );
      await tx
        .update(notebooks)
        .set({
          elementCount: sql`${notebooks.elementCount} + ${finalElements.length}`,
          updatedAt: new Date(),
        })
        .where(and(eq(notebooks.id, params.notebookId), eq(notebooks.userId, params.userId)));
    }
  });

  const applied: AppliedElement[] = finalElements.map((element) => ({
    id: element.id,
    pageId: element.pageId,
    type: element.type,
    x: element.x,
    y: element.y,
    width: element.width,
    height: element.height,
    rotation: element.rotation,
    zIndex: element.zIndex,
    content: element.content,
    style: element.style,
    createdBy: "agent",
    agentRunId: params.agentRunId,
  }));

  return {
    ok: true,
    kind: "elements",
    pageId: targetPageId,
    elements: applied,
    pages: createdPages,
    droppedCount: 0,
  };
}

export async function applyAgentElementUpdate(params: {
  userId: string;
  notebookId: string;
  elementId: string;
  patch: AgentElementPatch;
  agentRunId: string | null;
}): Promise<AppliedElement> {
  const db = getDb();
  const [row] = await db
    .select({ element: pageElements, notebookId: pages.notebookId })
    .from(pageElements)
    .innerJoin(pages, eq(pageElements.pageId, pages.id))
    .innerJoin(notebooks, eq(pages.notebookId, notebooks.id))
    .where(
      and(
        eq(pageElements.id, params.elementId),
        eq(pageElements.userId, params.userId),
        eq(notebooks.userId, params.userId),
      ),
    )
    .limit(1);

  if (!row || row.notebookId !== params.notebookId) {
    throw new AppError({
      code: "ELEMENT_NOT_FOUND",
      status: 404,
      messageBn: "এলিমেন্টটি পাওয়া যায়নি বা আপনার অ্যাক্সেস নেই।",
      messageEn: "Element not found or you do not have access.",
    });
  }

  // Updates keep the element's original run id: the discard cleanup for a run
  // must never delete pre-existing user/agent content that was edited.
  const update: Partial<typeof pageElements.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (params.patch.content) {
    const measured = measureContent(params.patch.content);
    update.content = measured.content;
    update.type = measured.type;
  }
  if (params.patch.style) update.style = params.patch.style;
  if (params.patch.width !== undefined) update.width = params.patch.width;
  if (params.patch.height !== undefined) update.height = params.patch.height;

  const [updated] = await db
    .update(pageElements)
    .set(update)
    .where(and(eq(pageElements.id, params.elementId), eq(pageElements.userId, params.userId)))
    .returning();

  if (!updated) {
    throw new AppError({
      code: "ELEMENT_NOT_FOUND",
      status: 404,
      messageBn: "এলিমেন্টটি পাওয়া যায়নি।",
      messageEn: "Element not found.",
    });
  }

  return {
    id: updated.id,
    pageId: updated.pageId,
    type: ElementTypeSchema.parse(updated.type),
    x: updated.x,
    y: updated.y,
    width: updated.width,
    height: updated.height,
    rotation: updated.rotation,
    zIndex: updated.zIndex,
    content: ElementContentSchema.parse(updated.content),
    style: ElementStyleSchema.parse(updated.style ?? {}),
    createdBy: "agent",
    agentRunId: updated.agentRunId,
  };
}

export async function createAgentPage(params: {
  userId: string;
  notebookId: string;
  template: string;
}): Promise<AgentPageInfo> {
  const db = getDb();
  const pageNumber = await nextPageNumber(params.notebookId);
  const id = crypto.randomUUID();
  const template = PAGE_TEMPLATES.some((candidate) => candidate.id === params.template)
    ? params.template
    : "lined";

  const [created] = await db
    .insert(pages)
    .values({ id, notebookId: params.notebookId, pageNumber, template })
    .returning();

  await db
    .update(notebooks)
    .set({
      pageCount: sql`${notebooks.pageCount} + 1`,
      updatedAt: new Date(),
    })
    .where(and(eq(notebooks.id, params.notebookId), eq(notebooks.userId, params.userId)));

  return {
    id: created.id,
    notebookId: created.notebookId,
    pageNumber: created.pageNumber,
    template: created.template,
    version: created.version,
  };
}

/**
 * Used by the DELETE ?runId= cleanup path for discarded previews. Only rows
 * stamped with that run are removed, so pre-existing content is never touched.
 */
export async function deleteElementsForRun(userId: string, agentRunId: string): Promise<number> {
  const db = getDb();
  const rows = await db
    .select({ id: pageElements.id, notebookId: pages.notebookId })
    .from(pageElements)
    .innerJoin(pages, eq(pageElements.pageId, pages.id))
    .where(and(eq(pageElements.userId, userId), eq(pageElements.agentRunId, agentRunId)));

  if (rows.length === 0) return 0;

  const deleted = await db
    .delete(pageElements)
    .where(and(eq(pageElements.userId, userId), eq(pageElements.agentRunId, agentRunId)))
    .returning({ id: pageElements.id });

  const perNotebook = new Map<string, number>();
  for (const row of rows) {
    perNotebook.set(row.notebookId, (perNotebook.get(row.notebookId) ?? 0) + 1);
  }
  for (const [notebookId, count] of perNotebook) {
    await db
      .update(notebooks)
      .set({
        elementCount: sql`greatest(${notebooks.elementCount} - ${count}, 0)`,
        updatedAt: new Date(),
      })
      .where(and(eq(notebooks.id, notebookId), eq(notebooks.userId, userId)));
  }

  return deleted.length;
}

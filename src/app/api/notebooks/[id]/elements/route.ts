import { NextResponse } from "next/server";
import { and, asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { notebooks, pageElements, pages } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { getNotebookOrThrow, getPageOrThrow } from "@/lib/notebooks/access";
import { ElementContentSchema, ElementStyleSchema, ElementTypeSchema } from "@/lib/notebooks/elements";
import { handleApiError } from "@/lib/api-response";

const ElementUpsertSchema = z.object({
  id: z.string().min(1),
  type: ElementTypeSchema,
  x: z.number(),
  y: z.number(),
  width: z.number().min(1),
  height: z.number().min(1),
  rotation: z.number().default(0),
  zIndex: z.number().int().default(1),
  content: ElementContentSchema,
  style: ElementStyleSchema.default({}),
  createdBy: z.enum(["user", "agent", "voice", "import"]).default("user"),
});

const BatchElementsSchema = z.object({
  pageId: z.string().min(1),
  upserts: z.array(ElementUpsertSchema).max(100).default([]),
  deletes: z.array(z.string().min(1)).max(100).default([]),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user } = await requireUser();
    const { id: notebookId } = await context.params;
    await getNotebookOrThrow(user.id, notebookId);

    const db = getDb();
    const notebookPages = await db
      .select()
      .from(pages)
      .where(eq(pages.notebookId, notebookId))
      .orderBy(asc(pages.pageNumber));

    const pageIds = notebookPages.map((p) => p.id);
    const elements =
      pageIds.length > 0
        ? await db
            .select()
            .from(pageElements)
            .where(inArray(pageElements.pageId, pageIds))
            .orderBy(asc(pageElements.zIndex))
        : [];

    return NextResponse.json({ pages: notebookPages, elements });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user } = await requireUser();
    const { id: notebookId } = await context.params;
    await getNotebookOrThrow(user.id, notebookId);

    const body = await req.json();
    const input = BatchElementsSchema.parse(body);
    const { page } = await getPageOrThrow(user.id, input.pageId);

    const db = getDb();

    if (input.deletes.length > 0) {
      await db
        .delete(pageElements)
        .where(
          and(
            eq(pageElements.pageId, input.pageId),
            eq(pageElements.userId, user.id),
            inArray(pageElements.id, input.deletes),
          ),
        );
    }

    for (const el of input.upserts) {
      await db
        .insert(pageElements)
        .values({
          id: el.id,
          pageId: input.pageId,
          userId: user.id,
          type: el.type,
          x: el.x,
          y: el.y,
          width: el.width,
          height: el.height,
          rotation: el.rotation,
          zIndex: el.zIndex,
          content: el.content,
          style: el.style,
          createdBy: el.createdBy,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: pageElements.id,
          set: {
            x: el.x,
            y: el.y,
            width: el.width,
            height: el.height,
            rotation: el.rotation,
            zIndex: el.zIndex,
            content: el.content,
            style: el.style,
            updatedAt: new Date(),
          },
        });
    }

    const nextVersion = page.version + 1;
    await db
      .update(pages)
      .set({ version: nextVersion, updatedAt: new Date() })
      .where(eq(pages.id, input.pageId));

    await db
      .update(notebooks)
      .set({ updatedAt: new Date() })
      .where(and(eq(notebooks.id, notebookId), eq(notebooks.userId, user.id)));

    return NextResponse.json({
      savedAt: new Date().toISOString(),
      version: nextVersion,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

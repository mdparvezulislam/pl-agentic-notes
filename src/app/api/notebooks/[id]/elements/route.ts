import { NextResponse } from "next/server";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { notebooks, pageElements, pages } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { getNotebookForRead, getNotebookForWrite, getPageForWrite } from "@/lib/notebooks/access";
import { ElementContentSchema, ElementStyleSchema, ElementTypeSchema } from "@/lib/notebooks/elements";
import { handleApiError } from "@/lib/api-response";
import { AppError } from "@/lib/errors";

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

/**
 * Autosave batch. The workspace sends ≤100 upserts per request; the ceiling is
 * 500 so a big paste or an AI commit that slips through the client batching
 * still saves in one round-trip instead of failing.
 */
const MAX_BATCH = 500;

const BatchElementsSchema = z.object({
  pageId: z.string().min(1),
  upserts: z.array(ElementUpsertSchema).max(MAX_BATCH).default([]),
  deletes: z.array(z.string().min(1)).max(MAX_BATCH).default([]),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user } = await requireUser();
    const { id: notebookId } = await context.params;
    // Read: owner + view/edit collaborators.
    const { role } = await getNotebookForRead(user.id, notebookId);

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

    return NextResponse.json({ pages: notebookPages, elements, role });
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
    // Write: owner + edit collaborators only.
    await getNotebookForWrite(user.id, notebookId);

    const body = await req.json();
    const input = BatchElementsSchema.parse(body);
    const { page } = await getPageForWrite(user.id, input.pageId);

    // The page must belong to the notebook named in the URL — otherwise an
    // editor of notebook A could write into a page of notebook B.
    if (page.notebookId !== notebookId) {
      throw new AppError({
        code: "PAGE_NOTEBOOK_MISMATCH",
        status: 403,
        messageBn: "পেজটি এই নোটবুকের নয়।",
        messageEn: "The page does not belong to this notebook.",
      });
    }

    const db = getDb();

    // IDOR guard: an upsert must never move/overwrite an element that already
    // lives on a different page.
    const upsertIds = input.upserts.map((el) => el.id);
    if (upsertIds.length > 0) {
      const existing = await db
        .select({ id: pageElements.id, pageId: pageElements.pageId })
        .from(pageElements)
        .where(inArray(pageElements.id, upsertIds));
      const foreign = existing.find((row) => row.pageId !== input.pageId);
      if (foreign) {
        throw new AppError({
          code: "ELEMENT_PAGE_MISMATCH",
          status: 403,
          messageBn: "এই এলিমেন্টটি অন্য পেজের, এখানে সংরক্ষণ করা যাবে না।",
          messageEn: "This element belongs to another page.",
        });
      }
    }

    if (input.deletes.length > 0) {
      await db
        .delete(pageElements)
        .where(
          and(inArray(pageElements.id, input.deletes), eq(pageElements.pageId, input.pageId)),
        );
    }

    if (input.upserts.length > 0) {
      const now = new Date();
      await db
        .insert(pageElements)
        .values(
          input.upserts.map((el) => ({
            id: el.id,
            pageId: input.pageId,
            // `userId` is always the current writer — never trusted from the body.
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
            updatedAt: now,
          })),
        )
        .onConflictDoUpdate({
          target: pageElements.id,
          set: {
            x: sql`excluded.x`,
            y: sql`excluded.y`,
            width: sql`excluded.width`,
            height: sql`excluded.height`,
            rotation: sql`excluded.rotation`,
            zIndex: sql`excluded.z_index`,
            content: sql`excluded.content`,
            style: sql`excluded.style`,
            updatedAt: sql`excluded.updated_at`,
          },
        });
    }

    const nextVersion = page.version + 1;
    const savedAt = new Date();
    await Promise.all([
      db
        .update(pages)
        .set({ version: nextVersion, updatedAt: savedAt })
        .where(eq(pages.id, input.pageId)),
      // Collaborators write too, so only scope by notebook id here.
      db
        .update(notebooks)
        .set({ updatedAt: savedAt })
        .where(eq(notebooks.id, notebookId)),
    ]);

    return NextResponse.json({
      savedAt: savedAt.toISOString(),
      version: nextVersion,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { notebooks, pageElements, pages } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { getNotebookOrThrow, getPageOrThrow } from "@/lib/notebooks/access";
import { handleApiError } from "@/lib/api-response";
import { AppError } from "@/lib/errors";

const CreatePageSchema = z.object({
  template: z.string().trim().min(1).max(60).optional(),
  duplicateFromPageId: z.string().optional(),
});

const UpdatePageSchema = z.object({
  pageId: z.string().min(1),
  template: z.string().trim().min(1).max(60),
});

const DeletePageSchema = z.object({
  pageId: z.string().min(1),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user } = await requireUser();
    const { id: notebookId } = await context.params;
    const notebook = await getNotebookOrThrow(user.id, notebookId);

    const body = await req.json();
    const input = CreatePageSchema.parse(body);
    const db = getDb();

    const existingPages = await db
      .select()
      .from(pages)
      .where(eq(pages.notebookId, notebookId))
      .orderBy(asc(pages.pageNumber));

    const nextPageNumber = (existingPages.at(-1)?.pageNumber ?? 0) + 1;
    const newPageId = crypto.randomUUID();
    let template = input.template ?? notebook.defaultTemplate;

    if (input.duplicateFromPageId) {
      const { page: sourcePage } = await getPageOrThrow(user.id, input.duplicateFromPageId);
      template = sourcePage.template;
    }

    const [createdPage] = await db
      .insert(pages)
      .values({
        id: newPageId,
        notebookId,
        pageNumber: nextPageNumber,
        template,
      })
      .returning();

    let copiedElements: (typeof pageElements.$inferSelect)[] = [];
    if (input.duplicateFromPageId) {
      const sourceEls = await db
        .select()
        .from(pageElements)
        .where(eq(pageElements.pageId, input.duplicateFromPageId));

      if (sourceEls.length > 0) {
        copiedElements = await db
          .insert(pageElements)
          .values(
            sourceEls.map((el) => ({
              id: crypto.randomUUID(),
              pageId: newPageId,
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
            })),
          )
          .returning();
      }
    }

    await db
      .update(notebooks)
      .set({ pageCount: existingPages.length + 1, updatedAt: new Date() })
      .where(and(eq(notebooks.id, notebookId), eq(notebooks.userId, user.id)));

    return NextResponse.json({ page: createdPage, elements: copiedElements }, { status: 201 });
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
    const input = UpdatePageSchema.parse(body);
    await getPageOrThrow(user.id, input.pageId);

    const db = getDb();
    const [updated] = await db
      .update(pages)
      .set({ template: input.template, updatedAt: new Date() })
      .where(and(eq(pages.id, input.pageId), eq(pages.notebookId, notebookId)))
      .returning();

    return NextResponse.json({ page: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user } = await requireUser();
    const { id: notebookId } = await context.params;
    await getNotebookOrThrow(user.id, notebookId);

    const body = await req.json();
    const input = DeletePageSchema.parse(body);
    await getPageOrThrow(user.id, input.pageId);

    const db = getDb();
    const allPages = await db
      .select()
      .from(pages)
      .where(eq(pages.notebookId, notebookId))
      .orderBy(asc(pages.pageNumber));

    if (allPages.length <= 1) {
      throw new AppError({
        code: "LAST_PAGE",
        status: 400,
        messageBn: "নোটবুকের শেষ পেজটি ডিলিট করা যাবে না।",
        messageEn: "Cannot delete the last remaining page.",
      });
    }

    await db.delete(pages).where(eq(pages.id, input.pageId));

    const remaining = allPages.filter((p) => p.id !== input.pageId);
    for (let i = 0; i < remaining.length; i++) {
      if (remaining[i].pageNumber !== i + 1) {
        await db
          .update(pages)
          .set({ pageNumber: i + 1 })
          .where(eq(pages.id, remaining[i].id));
      }
    }

    await db
      .update(notebooks)
      .set({ pageCount: remaining.length, updatedAt: new Date() })
      .where(and(eq(notebooks.id, notebookId), eq(notebooks.userId, user.id)));

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

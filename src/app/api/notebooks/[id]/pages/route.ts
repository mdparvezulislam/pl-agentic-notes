import { NextResponse } from "next/server";
import { asc, count, eq, max } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { notebooks, pageElements, pages } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { getNotebookForWrite, getPageForRead, getPageForWrite } from "@/lib/notebooks/access";
import { handleApiError } from "@/lib/api-response";
import { AppError } from "@/lib/errors";

const CreatePageSchema = z.object({
  id: z.string().uuid().optional(),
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
    // Owner + edit collaborators can add pages; viewers cannot.
    const { notebook } = await getNotebookForWrite(user.id, notebookId);

    const body = await req.json();
    const input = CreatePageSchema.parse(body);
    const db = getDb();

    const [stats] = await db
      .select({
        maxPageNumber: max(pages.pageNumber),
        totalPages: count(),
      })
      .from(pages)
      .where(eq(pages.notebookId, notebookId));

    const nextPageNumber = (stats?.maxPageNumber ?? 0) + 1;
    const totalPages = Number(stats?.totalPages ?? 0);
    const newPageId = input.id ?? crypto.randomUUID();
    let template = input.template ?? notebook.defaultTemplate;

    if (input.duplicateFromPageId) {
      const source = await getPageForRead(user.id, input.duplicateFromPageId);
      if (source.page.notebookId !== notebookId) {
        throw new AppError({
          code: "PAGE_NOTEBOOK_MISMATCH",
          status: 403,
          messageBn: "এই পেজটি অন্য নোটবুকের, এখানে কপি করা যাবে না।",
          messageEn: "The source page belongs to another notebook.",
        });
      }
      template = source.page.template;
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
        const idMap = new Map<string, string>(
          sourceEls.map((el) => [el.id, crypto.randomUUID()]),
        );
        copiedElements = await db
          .insert(pageElements)
          .values(
            sourceEls.map((el) => {
              let nextContent = el.content;
              if (
                nextContent.kind === "shape" &&
                (nextContent.fromId || nextContent.toId)
              ) {
                nextContent = {
                  ...nextContent,
                  fromId: nextContent.fromId
                    ? (idMap.get(nextContent.fromId) ?? nextContent.fromId)
                    : undefined,
                  toId: nextContent.toId
                    ? (idMap.get(nextContent.toId) ?? nextContent.toId)
                    : undefined,
                };
              }
              return {
                id: idMap.get(el.id) ?? crypto.randomUUID(),
                pageId: newPageId,
                // The copier owns the new rows, whoever drew the originals.
                userId: user.id,
                type: el.type,
                x: el.x,
                y: el.y,
                width: el.width,
                height: el.height,
                rotation: el.rotation,
                zIndex: el.zIndex,
                content: nextContent,
                style: el.style,
                createdBy: el.createdBy,
              };
            }),
          )
          .returning();
      }
    }

    await db
      .update(notebooks)
      .set({ pageCount: totalPages + 1, updatedAt: new Date() })
      .where(eq(notebooks.id, notebookId));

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
    await getNotebookForWrite(user.id, notebookId);

    const body = await req.json();
    const input = UpdatePageSchema.parse(body);
    const { page } = await getPageForWrite(user.id, input.pageId);
    if (page.notebookId !== notebookId) {
      throw new AppError({
        code: "PAGE_NOTEBOOK_MISMATCH",
        status: 403,
        messageBn: "পেজটি এই নোটবুকের নয়।",
        messageEn: "The page does not belong to this notebook.",
      });
    }

    const db = getDb();
    const [updated] = await db
      .update(pages)
      .set({ template: input.template, updatedAt: new Date() })
      .where(eq(pages.id, input.pageId))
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
    await getNotebookForWrite(user.id, notebookId);

    const body = await req.json();
    const input = DeletePageSchema.parse(body);
    const { page } = await getPageForWrite(user.id, input.pageId);
    if (page.notebookId !== notebookId) {
      throw new AppError({
        code: "PAGE_NOTEBOOK_MISMATCH",
        status: 403,
        messageBn: "পেজটি এই নোটবুকের নয়।",
        messageEn: "The page does not belong to this notebook.",
      });
    }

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
      .where(eq(notebooks.id, notebookId));

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

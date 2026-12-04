import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { notebooks, pageElements, pages } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { getNotebookOrThrow } from "@/lib/notebooks/access";
import { handleApiError } from "@/lib/api-response";
import { assertPlanAllows } from "@/lib/quotas";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user } = await requireUser();
    await assertPlanAllows(user.id, "create_notebook");
    const { id } = await context.params;
    const source = await getNotebookOrThrow(user.id, id);

    const db = getDb();
    const newNotebookId = crypto.randomUUID();
    const sourcePages = await db
      .select()
      .from(pages)
      .where(eq(pages.notebookId, source.id))
      .orderBy(asc(pages.pageNumber));

    const [copied] = await db
      .insert(notebooks)
      .values({
        id: newNotebookId,
        userId: user.id,
        title: `${source.title} (Copy)`,
        description: source.description,
        category: source.category,
        coverUrl: source.coverUrl,
        coverKind: source.coverKind,
        defaultTemplate: source.defaultTemplate,
        pageCount: sourcePages.length || 1,
      })
      .returning();

    for (const p of sourcePages) {
      const newPageId = crypto.randomUUID();
      await db.insert(pages).values({
        id: newPageId,
        notebookId: newNotebookId,
        pageNumber: p.pageNumber,
        template: p.template,
      });

      const els = await db
        .select()
        .from(pageElements)
        .where(eq(pageElements.pageId, p.id));

      if (els.length > 0) {
        await db.insert(pageElements).values(
          els.map((el) => ({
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
        );
      }
    }

    return NextResponse.json({ notebook: copied }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

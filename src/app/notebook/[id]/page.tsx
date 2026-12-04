import { redirect } from "next/navigation";
import { asc, eq, inArray } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { getNotebookOrThrow } from "@/lib/notebooks/access";
import { getDb } from "@/db";
import { pageElements, pages } from "@/db/schema";
import { NotebookWorkspace } from "@/components/workspace/notebook-workspace";
import type { CanvasElement } from "@/store/use-notebook-doc";
import type { ElementType } from "@/lib/notebooks/elements";

export default async function NotebookWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await getSession();
  if (!ctx) {
    redirect("/login");
  }

  const { id } = await params;
  const notebook = await getNotebookOrThrow(ctx.user.id, id);

  const db = getDb();
  const notebookPages = await db
    .select()
    .from(pages)
    .where(eq(pages.notebookId, notebook.id))
    .orderBy(asc(pages.pageNumber));

  const pageIds = notebookPages.map((p) => p.id);
  const rawElements =
    pageIds.length > 0
      ? await db
          .select()
          .from(pageElements)
          .where(inArray(pageElements.pageId, pageIds))
          .orderBy(asc(pageElements.zIndex))
      : [];

  const elements: CanvasElement[] = rawElements.map((el) => ({
    id: el.id,
    pageId: el.pageId,
    type: el.type as ElementType,
    x: el.x,
    y: el.y,
    width: el.width,
    height: el.height,
    rotation: el.rotation,
    zIndex: el.zIndex,
    content: el.content,
    style: el.style,
    createdBy: el.createdBy as "user" | "agent" | "voice" | "import",
  }));

  return (
    <NotebookWorkspace
      notebookId={notebook.id}
      notebookTitle={notebook.title}
      initialPages={notebookPages.map((p) => ({
        id: p.id,
        notebookId: p.notebookId,
        pageNumber: p.pageNumber,
        template: p.template,
        version: p.version,
      }))}
      initialElements={elements}
    />
  );
}

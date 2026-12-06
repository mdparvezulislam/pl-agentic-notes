import { redirect } from "next/navigation";
import { asc, eq, inArray } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { getNotebookForRead } from "@/lib/notebooks/access";
import { getDb } from "@/db";
import { pageElements, pages } from "@/db/schema";
import { NotebookWorkspace } from "@/components/workspace/notebook-workspace";
import type { CanvasElement } from "@/store/use-notebook-doc";
import type { ElementType } from "@/lib/notebooks/elements";

export const dynamic = "force-dynamic";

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
  // Access resolution covers the owner plus accepted view/edit collaborators.
  const { notebook, role } = await getNotebookForRead(ctx.user.id, id);
  if (role === "view") {
    // Read-only collaborators get the dedicated reader, not an editable canvas.
    if (notebook.shareToken) redirect(`/share/${notebook.shareToken}`);
    redirect("/dashboard");
  }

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

  const dp = ctx.user.settings?.documentProfile;
  const userProfile = {
    fullNameBn: dp?.fullNameBn,
    fullNameEn: dp?.fullNameEn || ctx.user.name || undefined,
    phone: dp?.phone,
    email: dp?.email || ctx.user.email || undefined,
    address: dp?.address,
    organization: dp?.organization,
    designation: dp?.designation,
    guardianName: dp?.guardianName,
  };

  return (
    <NotebookWorkspace
      notebookId={notebook.id}
      notebookTitle={notebook.title}
      defaultTemplate={notebook.defaultTemplate}
      initialToolSettings={ctx.user.settings?.toolSettings ?? null}
      userProfile={userProfile}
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

import { redirect } from "next/navigation";
import { asc, eq, getTableColumns } from "drizzle-orm";
import { getAuthIdentity, getUserRecord } from "@/lib/auth";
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
  // Identity from the signed cookie: no database round trip to decide access.
  const identity = await getAuthIdentity();
  if (!identity) {
    redirect("/login");
  }
  const userId = identity.userId;

  const { id } = await params;
  const db = getDb();

  // Opening a notebook used to cost four sequential database round trips
  // (~300 ms each to the remote Postgres). The page rows, the access check and
  // the elements are now issued together, so postgres.js pipelines them over
  // the one request connection and the whole load costs a single round trip.
  //
  // The elements are fetched by notebook id through a join instead of waiting
  // for the page list first, which is what removed the last dependency.
  const userPromise = getUserRecord(userId);
  const [user, access, notebookPages, rawElements] = await Promise.all([
    userPromise,
    getNotebookForRead(userId, id),
    db
      .select()
      .from(pages)
      .where(eq(pages.notebookId, id))
      .orderBy(asc(pages.pageNumber)),
    db
      .select(getTableColumns(pageElements))
      .from(pageElements)
      .innerJoin(pages, eq(pageElements.pageId, pages.id))
      .where(eq(pages.notebookId, id))
      .orderBy(asc(pages.pageNumber), asc(pageElements.zIndex)),
  ]);

  if (!user) {
    redirect("/login");
  }

  const { notebook, role } = access;
  if (role === "view") {
    // Read-only collaborators get the dedicated reader, not an editable canvas.
    if (notebook.shareToken) redirect(`/share/${notebook.shareToken}`);
    redirect("/dashboard");
  }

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

  const dp = user.settings?.documentProfile;
  const userProfile = {
    fullNameBn: dp?.fullNameBn,
    fullNameEn: dp?.fullNameEn || user.name || undefined,
    phone: dp?.phone,
    email: dp?.email || user.email || undefined,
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
      initialToolSettings={user.settings?.toolSettings ?? null}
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

import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { notebooks, pageElements, pages } from "@/db/schema";
import { PAGE_HEIGHT, PAGE_WIDTH } from "@/lib/notebooks/geometry";
import { TemplateRenderer } from "@/components/workspace/template-renderer";

export default async function SharedNotebookPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const db = getDb();

  const [notebook] = await db
    .select()
    .from(notebooks)
    .where(eq(notebooks.shareToken, token))
    .limit(1);

  if (!notebook || notebook.sharePermission === "private") {
    notFound();
  }

  const notebookPages = await db
    .select()
    .from(pages)
    .where(eq(pages.notebookId, notebook.id))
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

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-surface px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <Link href="/" className="font-semibold text-accent">
            PL
          </Link>
          <h1 className="truncate text-sm font-semibold">{notebook.title}</h1>
          <span className="rounded-full bg-paper-deep px-2.5 py-0.5 text-[11px] font-medium capitalize text-muted">
            {notebook.sharePermission === "edit" ? "Shared (Editable)" : "Read Only"}
          </span>
        </div>
        <Link
          href="/register"
          className="rounded-[var(--radius-md)] bg-accent px-3 py-1.5 text-xs font-medium text-white"
        >
          Open in PL Notebook
        </Link>
      </header>

      <main className="mx-auto flex max-w-4xl flex-col items-center gap-8 p-6">
        {notebookPages.map((p) => {
          const pageEls = elements.filter((e) => e.pageId === p.id);
          return (
            <div
              key={p.id}
              style={{ width: PAGE_WIDTH, minHeight: PAGE_HEIGHT }}
              className="relative max-w-full overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface shadow-paper"
            >
              <TemplateRenderer templateId={p.template} />
              {pageEls.map((el) => (
                <div
                  key={el.id}
                  style={{
                    left: el.x,
                    top: el.y,
                    width: el.width,
                    height: el.height,
                    zIndex: el.zIndex,
                  }}
                  className="absolute p-2 text-sm text-ink"
                >
                  {(el.content.kind === "text" || el.content.kind === "sticky") && (
                    <div
                      className={
                        el.content.kind === "sticky"
                          ? "h-full w-full rounded-[var(--radius-md)] bg-[var(--sticky-yellow)] p-3 text-[var(--sticky-yellow-ink)]"
                          : "whitespace-pre-wrap"
                      }
                    >
                      {el.content.text}
                    </div>
                  )}
                  {el.content.kind === "code" && (
                    <pre className="h-full overflow-auto rounded bg-[#18181B] p-3 font-mono text-xs text-white">
                      {el.content.code}
                    </pre>
                  )}
                  {el.content.kind === "image" && (
                    <img
                      src={el.content.url}
                      alt={el.content.alt ?? "Image"}
                      className="h-full w-full object-contain"
                    />
                  )}
                </div>
              ))}
            </div>
          );
        })}
      </main>
    </div>
  );
}

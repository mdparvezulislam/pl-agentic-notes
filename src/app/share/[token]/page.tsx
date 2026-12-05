import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, inArray } from "drizzle-orm";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon, Download04Icon, Share08Icon } from "@hugeicons/core-free-icons";
import { getDb } from "@/db";
import { assets, notebooks, pageElements, pages, users } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { acceptShareForViewer, getNotebookAccessOrNull } from "@/lib/notebooks/access";
import { buildShareUrl, parseShareToken, type ShareRole } from "@/lib/notebooks/share-access";
import { getEnv } from "@/lib/env";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { CopyLinkButton } from "./copy-link-button";
import {
  SharedNotebookView,
  type SharedElement,
  type SharedPageData,
} from "./shared-notebook-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shared notebook",
  description: "A notebook shared from PL Agentic Notebook, the Bangla-first AI paper notebook.",
  referrer: "no-referrer",
  robots: { index: false, follow: false, nocache: true },
  openGraph: {
    title: "Shared notebook",
    description: "Read a notebook shared from PL Agentic Notebook.",
    type: "article",
  },
};

/**
 * Cover artwork must never hit an auth-only URL on a public page: preset
 * gradients render directly, while uploaded assets are only shown when the
 * asset is actually attached to this notebook (the asset route is share-aware).
 */
async function resolveCoverBackground(
  coverUrl: string | null,
  notebookId: string,
): Promise<string | undefined> {
  if (!coverUrl) return undefined;
  if (coverUrl.startsWith("linear-gradient") || coverUrl.startsWith("radial-gradient")) {
    return coverUrl;
  }
  if (coverUrl.startsWith("data:")) return `url(${coverUrl})`;
  if (coverUrl.startsWith("/api/assets/")) {
    const assetId = coverUrl.slice("/api/assets/".length).split(/[/?#]/)[0];
    if (!assetId) return undefined;
    const [asset] = await getDb()
      .select({ id: assets.id })
      .from(assets)
      .where(and(eq(assets.id, assetId), eq(assets.notebookId, notebookId)))
      .limit(1);
    return asset ? `url(${coverUrl})` : undefined;
  }
  if (coverUrl.startsWith("https://") || coverUrl.startsWith("http://")) return `url(${coverUrl})`;
  return undefined;
}

function roleLabel(role: ShareRole | null, permission: string): { en: string; bn: string } {
  if (role === null) {
    return permission === "edit"
      ? { en: "Shared · editable link", bn: "শেয়ার করা লিংক · সম্পাদনাযোগ্য" }
      : { en: "Read only", bn: "শুধু পড়ার জন্য" };
  }
  if (role === "edit") return { en: "Editable", bn: "সম্পাদনা করা যাবে" };
  return { en: "Read only", bn: "শুধু পড়ার জন্য" };
}

export default async function SharedNotebookPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token: rawToken } = await params;
  const token = parseShareToken(rawToken);
  if (!token) notFound();

  const db = getDb();
  const [notebook] = await db
    .select()
    .from(notebooks)
    .where(eq(notebooks.shareToken, token))
    .limit(1);

  // Private notebooks (and revoked / unknown tokens) are 404 for everyone.
  if (!notebook || notebook.sharePermission === "private") notFound();

  const [owner] = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(eq(users.id, notebook.userId))
    .limit(1);

  // Session is optional: signed-out readers get the same content.
  const ctx = await getSession().catch(() => null);

  let viewerRole: ShareRole | null = null;
  if (ctx) {
    const access = await getNotebookAccessOrNull(ctx.user.id, notebook.id);
    viewerRole = access?.role ?? null;
    if (viewerRole === "edit" || viewerRole === "view") {
      // First view by an invitee → remember acceptance (idempotent).
      await acceptShareForViewer(notebook.id, ctx.user.id, ctx.user.email);
    }
  }

  const notebookPages = await db
    .select()
    .from(pages)
    .where(eq(pages.notebookId, notebook.id))
    .orderBy(asc(pages.pageNumber));

  const pageIds = notebookPages.map((page) => page.id);
  const rawElements =
    pageIds.length > 0
      ? await db
          .select()
          .from(pageElements)
          .where(inArray(pageElements.pageId, pageIds))
          .orderBy(asc(pageElements.zIndex))
      : [];

  const sharedPages: SharedPageData[] = notebookPages.map((page) => ({
    id: page.id,
    pageNumber: page.pageNumber,
    template: page.template,
  }));

  const sharedElements: SharedElement[] = rawElements.map((element) => ({
    id: element.id,
    pageId: element.pageId,
    type: element.type as SharedElement["type"],
    x: element.x,
    y: element.y,
    width: element.width,
    height: element.height,
    rotation: element.rotation,
    zIndex: element.zIndex,
    content: element.content,
    style: element.style,
  }));

  const canEdit =
    viewerRole === "owner" || viewerRole === "edit" || notebook.userId === ctx?.user.id;
  const coverBackgroundValue = await resolveCoverBackground(notebook.coverUrl, notebook.id);
  const shareUrl = buildShareUrl(getEnv().APP_URL, token);
  const workspaceHref = `/notebook/${notebook.id}`;
  const signInHref = `/login?next=${encodeURIComponent(workspaceHref)}`;
  const badge = roleLabel(viewerRole, notebook.sharePermission);

  return (
    <div className="flex min-h-app flex-col bg-paper text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 pt-safe backdrop-blur-md supports-[backdrop-filter]:bg-surface/85">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Link
              href="/"
              aria-label="PL Agentic Notebook home"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 sm:min-h-0"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] bg-accent text-sm font-semibold text-white">
                PL
              </span>
              <span className="hidden text-sm font-semibold tracking-tight sm:inline">
                PL Agentic Notebook
              </span>
            </Link>
            <span className="hidden h-5 w-px bg-line sm:block" aria-hidden="true" />
            <div className="min-w-0">
              <h1 className="max-w-[40vw] truncate text-app-base font-semibold sm:max-w-[28vw]">
                {notebook.title}
              </h1>
              <p className="hidden truncate text-xs text-muted sm:block">
                {owner ? `by ${owner.name}` : "Shared notebook"}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-paper-deep px-2.5 py-0.5 text-xs font-medium text-ink-soft">
              {badge.en}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <ThemeToggle />
            <div className="hidden sm:block">
              <CopyLinkButton url={shareUrl} />
            </div>
            {canEdit ? (
              <>
                <Link
                  href={workspaceHref}
                  aria-label="Export from the workspace"
                  className="hidden h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-line bg-surface px-3 text-xs font-medium text-ink hover:bg-paper-deep sm:inline-flex"
                >
                  <HugeiconsIcon icon={Download04Icon} size={16} strokeWidth={1.8} />
                  <span>Export</span>
                </Link>
                <Link
                  href={workspaceHref}
                  className="inline-flex h-11 items-center gap-1.5 rounded-[var(--radius-md)] bg-accent px-3 text-xs font-semibold text-white hover:opacity-95 sm:h-9"
                >
                  <HugeiconsIcon icon={Share08Icon} size={16} strokeWidth={1.8} />
                  <span className="hidden sm:inline">Open in workspace</span>
                  <span className="sm:hidden">Open</span>
                </Link>
              </>
            ) : (
              <Link
                href={ctx ? "/dashboard" : signInHref}
                className="inline-flex h-11 items-center rounded-[var(--radius-md)] bg-accent px-3 text-xs font-semibold text-white hover:opacity-95 sm:h-9"
              >
                {ctx ? "Dashboard" : "Sign in"}
              </Link>
            )}
          </div>
        </div>
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-3 pb-2 sm:hidden">
          <CopyLinkButton url={shareUrl} label="Copy link" className="inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-md)] border border-line bg-surface px-3 text-xs font-medium text-ink" />
          <span lang="bn" className="truncate text-xs text-muted">
            {badge.bn}
          </span>
        </div>
      </header>

      {coverBackgroundValue && (
        <div
          aria-hidden="true"
          className="h-24 w-full bg-cover bg-center sm:h-32"
          style={{ backgroundImage: coverBackgroundValue }}
        />
      )}

      <main className="mx-auto w-full max-w-7xl flex-1 px-0 py-4 sm:px-6 sm:py-8">
        <div className="mb-4 flex flex-col gap-2 px-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between sm:px-0">
          <div>
            <h2 className="text-app-2xl font-semibold tracking-tight sm:text-app-3xl">{notebook.title}</h2>
            <p lang="bn" className="mt-1 text-app-base leading-[1.7] text-ink-soft">
              {canEdit
                ? "আপনি এই নোটবুকটি সম্পাদনা করতে পারবেন — ওয়ার্কস্পেসে খুলুন।"
                : "এই নোটবুকটি শুধু পড়ার জন্য শেয়ার করা হয়েছে।"}
            </p>
          </div>
          <p className="text-app-xs text-muted">
            {notebookPages.length} {notebookPages.length === 1 ? "page" : "pages"}
            {notebook.sharePermission === "edit" ? " · link allows editing" : " · link is read only"}
          </p>
        </div>

        {rawElements.length === 0 && (
          <p className="rounded-[var(--radius-lg)] border border-dashed border-line bg-surface/60 px-5 py-10 text-center text-sm text-muted">
            This notebook is still empty.
          </p>
        )}

        <SharedNotebookView pages={sharedPages} elements={sharedElements} />
      </main>

      <footer className="border-t border-line bg-surface px-3 py-6 pb-safe sm:px-6">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 text-xs text-muted sm:flex-row">
          <p className="inline-flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] bg-accent text-[11px] font-semibold text-white">
              PL
            </span>
            <span>
              PL Agentic Notebook · <strong className="font-semibold text-ink">by - Projukti Labs</strong>
            </span>
          </p>
          <div className="flex items-center gap-3">
            <Link href="/register" className="inline-flex min-h-[44px] items-center font-medium text-accent hover:underline sm:min-h-0">
              Create your own notebook
            </Link>
            <Link
              href={canEdit ? workspaceHref : signInHref}
              className="inline-flex min-h-[44px] items-center gap-1 hover:underline sm:min-h-0"
            >
              <HugeiconsIcon icon={ArrowLeft01Icon} size={14} strokeWidth={1.8} />
              {canEdit ? "Workspace" : "Sign in"}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

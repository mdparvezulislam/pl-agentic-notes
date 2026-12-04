import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { notebookShares, notebooks, pages, users } from "@/db/schema";
import { AppError } from "@/lib/errors";
import {
  normalizeEmail,
  resolveShareRole,
  roleCanWrite,
  type ShareRole,
} from "@/lib/notebooks/share-access";

export type NotebookRecord = typeof notebooks.$inferSelect;
export type PageRecord = typeof pages.$inferSelect;
export type ShareRoleValue = ShareRole;

export interface NotebookAccess {
  role: ShareRole;
  notebook: NotebookRecord;
}

export interface PageAccess {
  role: ShareRole;
  page: PageRecord;
  notebook: NotebookRecord;
}

function notebookNotFound(): AppError {
  return new AppError({
    code: "NOTEBOOK_NOT_FOUND",
    status: 404,
    messageBn: "নোটবুকটি পাওয়া যায়নি বা আপনার অ্যাক্সেস নেই।",
    messageEn: "Notebook not found.",
  });
}

function pageNotFound(): AppError {
  return new AppError({
    code: "PAGE_NOT_FOUND",
    status: 404,
    messageBn: "পেজটি পাওয়া যায়নি বা আপনার অ্যাক্সেস নেই।",
    messageEn: "Page not found.",
  });
}

function writeForbidden(): AppError {
  return new AppError({
    code: "NOTEBOOK_READ_ONLY",
    status: 403,
    messageBn: "এই নোটবুকটি শুধু পড়ার জন্য শেয়ার করা হয়েছে।",
    messageEn: "You only have read access to this notebook.",
  });
}

function pageWriteForbidden(): AppError {
  return new AppError({
    code: "PAGE_READ_ONLY",
    status: 403,
    messageBn: "এই পেজটি সম্পাদনা করার অনুমতি নেই।",
    messageEn: "You do not have permission to edit this page.",
  });
}

/**
 * Effective access for a user: owner → `owner`; else an active
 * `notebook_shares` row matched by current email or accepted user id →
 * `edit` / `view`. Throws the standard 404 when no access exists so other
 * people's notebooks stay indistinguishable from missing ones.
 */
export async function getNotebookAccess(
  userId: string,
  notebookId: string,
): Promise<NotebookAccess> {
  const access = await getNotebookAccessOrNull(userId, notebookId);
  if (!access) throw notebookNotFound();
  return access;
}

/** Same resolution as `getNotebookAccess` but returns `null` instead of 404. */
export async function getNotebookAccessOrNull(
  userId: string,
  notebookId: string,
): Promise<NotebookAccess | null> {
  if (!userId) return null;

  const db = getDb();
  const [notebook] = await db
    .select()
    .from(notebooks)
    .where(eq(notebooks.id, notebookId))
    .limit(1);

  if (!notebook) return null;
  if (notebook.userId === userId) return { role: "owner", notebook };

  const [user] = await db
    .select({ email: users.email })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  const shares = await db
    .select({
      invitedEmail: notebookShares.invitedEmail,
      role: notebookShares.role,
      acceptedByUserId: notebookShares.acceptedByUserId,
    })
    .from(notebookShares)
    .where(eq(notebookShares.notebookId, notebookId));

  const role = resolveShareRole({
    ownerId: notebook.userId,
    userId,
    userEmail: user?.email ?? "",
    shares,
  });

  return role ? { role, notebook } : null;
}

/** Owner, edit or view — every read path should use this. */
export async function getNotebookForRead(
  userId: string,
  notebookId: string,
): Promise<NotebookAccess> {
  return getNotebookAccess(userId, notebookId);
}

/** Owner or edit — every mutating path should use this. */
export async function getNotebookForWrite(
  userId: string,
  notebookId: string,
): Promise<NotebookAccess> {
  const access = await getNotebookAccess(userId, notebookId);
  if (!roleCanWrite(access.role)) throw writeForbidden();
  return access;
}

/** Owner-only notebook (share management, delete). */
export async function getNotebookOwner(
  userId: string,
  notebookId: string,
): Promise<NotebookAccess> {
  const access = await getNotebookAccess(userId, notebookId);
  if (access.role !== "owner") throw notebookNotFound();
  return access;
}

/**
 * @deprecated Owner-only wrapper kept for call sites that must never accept
 * collaborators (agent tools, duplicate, share management). New read paths
 * should use `getNotebookForRead`; new write paths `getNotebookForWrite`.
 */
export async function getNotebookOrThrow(userId: string, notebookId: string) {
  const db = getDb();
  const [nb] = await db
    .select()
    .from(notebooks)
    .where(and(eq(notebooks.id, notebookId), eq(notebooks.userId, userId)))
    .limit(1);

  if (!nb) throw notebookNotFound();
  return nb;
}

/** Page access with the notebook resolved through the ACL. */
export async function getPageAccessOrNull(
  userId: string,
  pageId: string,
): Promise<PageAccess | null> {
  if (!userId) return null;
  const db = getDb();
  const [page] = await db.select().from(pages).where(eq(pages.id, pageId)).limit(1);
  if (!page) return null;

  const access = await getNotebookAccessOrNull(userId, page.notebookId);
  if (!access) return null;
  return { page, notebook: access.notebook, role: access.role };
}

export async function getPageAccess(userId: string, pageId: string): Promise<PageAccess> {
  const access = await getPageAccessOrNull(userId, pageId);
  if (!access) throw pageNotFound();
  return access;
}

export async function getPageForRead(userId: string, pageId: string): Promise<PageAccess> {
  return getPageAccess(userId, pageId);
}

export async function getPageForWrite(userId: string, pageId: string): Promise<PageAccess> {
  const access = await getPageAccess(userId, pageId);
  if (!roleCanWrite(access.role)) throw pageWriteForbidden();
  return access;
}

/**
 * @deprecated Owner-only page lookup kept for legacy call sites; new code
 * should use `getPageForRead` / `getPageForWrite`.
 */
export async function getPageOrThrow(userId: string, pageId: string) {
  const db = getDb();
  const [row] = await db
    .select({
      page: pages,
      notebook: notebooks,
    })
    .from(pages)
    .innerJoin(notebooks, eq(pages.notebookId, notebooks.id))
    .where(and(eq(pages.id, pageId), eq(notebooks.userId, userId)))
    .limit(1);

  if (!row) throw pageNotFound();
  return row;
}

/**
 * First view by an invited user: remember the acceptance so the collaborator
 * list can distinguish "Invited" from "Accepted". Idempotent — only writes
 * once, and only for a row that targets this user's email.
 */
export async function acceptShareForViewer(
  notebookId: string,
  viewerId: string,
  viewerEmail: string,
): Promise<void> {
  const email = normalizeEmail(viewerEmail);
  if (!email) return;

  const db = getDb();
  const [share] = await db
    .select({
      id: notebookShares.id,
      acceptedAt: notebookShares.acceptedAt,
      acceptedByUserId: notebookShares.acceptedByUserId,
    })
    .from(notebookShares)
    .where(
      and(
        eq(notebookShares.notebookId, notebookId),
        eq(notebookShares.invitedEmail, email),
      ),
    )
    .limit(1);

  if (!share) return;
  if (share.acceptedAt && share.acceptedByUserId === viewerId) return;

  await db
    .update(notebookShares)
    .set({
      acceptedAt: share.acceptedAt ?? new Date(),
      acceptedByUserId: viewerId,
      updatedAt: new Date(),
    })
    .where(eq(notebookShares.id, share.id));
}

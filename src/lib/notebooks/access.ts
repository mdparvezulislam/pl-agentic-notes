import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { notebooks, pages } from "@/db/schema";
import { AppError } from "@/lib/errors";

export async function getNotebookOrThrow(userId: string, notebookId: string) {
  const db = getDb();
  const [nb] = await db
    .select()
    .from(notebooks)
    .where(and(eq(notebooks.id, notebookId), eq(notebooks.userId, userId)))
    .limit(1);

  if (!nb) {
    throw new AppError({
      code: "NOTEBOOK_NOT_FOUND",
      status: 404,
      messageBn: "নোটবুকটি পাওয়া যায়নি বা আপনার অ্যাক্সেস নেই।",
      messageEn: "Notebook not found.",
    });
  }
  return nb;
}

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

  if (!row) {
    throw new AppError({
      code: "PAGE_NOT_FOUND",
      status: 404,
      messageBn: "পেজটি পাওয়া যায়নি বা আপনার অ্যাক্সেস নেই।",
      messageEn: "Page not found.",
    });
  }
  return row;
}

import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { notebooks, notebookShares } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { getNotebookOrThrow } from "@/lib/notebooks/access";
import { handleApiError } from "@/lib/api-response";

const UpdateShareSchema = z.object({
  sharePermission: z.enum(["private", "view", "edit"]).optional(),
  inviteEmail: z.string().email().optional(),
  inviteRole: z.enum(["view", "edit"]).default("view"),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user } = await requireUser();
    const { id } = await context.params;
    const notebook = await getNotebookOrThrow(user.id, id);

    const db = getDb();
    const invites = await db
      .select()
      .from(notebookShares)
      .where(eq(notebookShares.notebookId, id));

    return NextResponse.json({
      shareToken: notebook.shareToken,
      sharePermission: notebook.sharePermission,
      invites,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user } = await requireUser();
    const { id } = await context.params;
    const notebook = await getNotebookOrThrow(user.id, id);

    const body = await req.json();
    const input = UpdateShareSchema.parse(body);
    const db = getDb();

    let shareToken = notebook.shareToken;
    let sharePermission = notebook.sharePermission;

    if (input.sharePermission) {
      sharePermission = input.sharePermission;
      if (sharePermission !== "private" && !shareToken) {
        shareToken = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
      }
      await db
        .update(notebooks)
        .set({ shareToken, sharePermission, updatedAt: new Date() })
        .where(and(eq(notebooks.id, id), eq(notebooks.userId, user.id)));
    }

    if (input.inviteEmail) {
      await db
        .insert(notebookShares)
        .values({
          id: crypto.randomUUID(),
          notebookId: id,
          invitedEmail: input.inviteEmail.toLowerCase(),
          role: input.inviteRole,
          invitedBy: user.id,
        })
        .onConflictDoUpdate({
          target: [notebookShares.notebookId, notebookShares.invitedEmail],
          set: { role: input.inviteRole },
        });
    }

    const invites = await db
      .select()
      .from(notebookShares)
      .where(eq(notebookShares.notebookId, id));

    return NextResponse.json({ shareToken, sharePermission, invites });
  } catch (err) {
    return handleApiError(err);
  }
}

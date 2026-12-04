import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { notebooks } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { getNotebookForRead, getNotebookForWrite, getNotebookOwner } from "@/lib/notebooks/access";
import { handleApiError } from "@/lib/api-response";

const UpdateNotebookSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(300).nullable().optional(),
  category: z.enum(["study", "project", "idea", "personal"]).optional(),
  coverUrl: z.string().min(1).optional(),
  defaultTemplate: z.string().trim().min(1).max(60).optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user } = await requireUser();
    const { id } = await context.params;
    // Read access: owner, editor or viewer of a shared notebook.
    const { notebook, role } = await getNotebookForRead(user.id, id);
    return NextResponse.json({ notebook, role });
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
    const { id } = await context.params;
    // Editable collaborators may rename the notebook; viewers may not.
    await getNotebookForWrite(user.id, id);

    const body = await req.json();
    const input = UpdateNotebookSchema.parse(body);

    const db = getDb();
    const [updated] = await db
      .update(notebooks)
      .set({
        ...input,
        updatedAt: new Date(),
      })
      .where(eq(notebooks.id, id))
      .returning();

    return NextResponse.json({ notebook: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user } = await requireUser();
    const { id } = await context.params;
    // Only the owner can delete the notebook.
    await getNotebookOwner(user.id, id);

    const db = getDb();
    await db.delete(notebooks).where(eq(notebooks.id, id));

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

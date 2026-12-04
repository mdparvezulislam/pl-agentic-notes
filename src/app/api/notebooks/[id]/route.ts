import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { notebooks } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { getNotebookOrThrow } from "@/lib/notebooks/access";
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
    const notebook = await getNotebookOrThrow(user.id, id);
    return NextResponse.json({ notebook });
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
    await getNotebookOrThrow(user.id, id);

    const body = await req.json();
    const input = UpdateNotebookSchema.parse(body);

    const db = getDb();
    const [updated] = await db
      .update(notebooks)
      .set({
        ...input,
        updatedAt: new Date(),
      })
      .where(and(eq(notebooks.id, id), eq(notebooks.userId, user.id)))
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
    await getNotebookOrThrow(user.id, id);

    const db = getDb();
    await db
      .delete(notebooks)
      .where(and(eq(notebooks.id, id), eq(notebooks.userId, user.id)));

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

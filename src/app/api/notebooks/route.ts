import { NextResponse } from "next/server";
import { and, desc, eq, ilike } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { notebooks, pages } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-response";
import { assertPlanAllows } from "@/lib/quotas";
import { COVER_PRESETS } from "@/lib/notebooks/templates";

const CreateNotebookSchema = z.object({
  title: z.string().trim().min(1, "Notebook name is required").max(120),
  description: z.string().trim().max(300).optional(),
  category: z.enum(["study", "project", "idea", "personal"]).default("study"),
  coverUrl: z.string().min(1).optional(),
  coverKind: z.enum(["preset", "upload", "gradient"]).default("preset"),
  defaultTemplate: z.string().trim().min(1).max(60).default("lined"),
});

export async function GET(req: Request) {
  try {
    const { user } = await requireUser();
    const url = new URL(req.url);
    const q = url.searchParams.get("q")?.trim();
    const category = url.searchParams.get("category")?.trim();

    const conditions = [eq(notebooks.userId, user.id)];
    if (category && category !== "all") {
      conditions.push(eq(notebooks.category, category));
    }
    if (q) {
      conditions.push(ilike(notebooks.title, `%${q}%`));
    }

    const db = getDb();
    const rows = await db
      .select()
      .from(notebooks)
      .where(and(...conditions))
      .orderBy(desc(notebooks.updatedAt));

    return NextResponse.json({ notebooks: rows });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user } = await requireUser();
    await assertPlanAllows(user.id, "create_notebook");

    const body = await req.json();
    const input = CreateNotebookSchema.parse(body);

    const db = getDb();
    const notebookId = crypto.randomUUID();
    const pageId = crypto.randomUUID();
    const coverUrl = input.coverUrl ?? COVER_PRESETS[0].gradient;

    const [created] = await db
      .insert(notebooks)
      .values({
        id: notebookId,
        userId: user.id,
        title: input.title,
        description: input.description ?? null,
        category: input.category,
        coverUrl,
        coverKind: input.coverKind,
        defaultTemplate: input.defaultTemplate,
        pageCount: 1,
      })
      .returning();

    await db.insert(pages).values({
      id: pageId,
      notebookId,
      pageNumber: 1,
      template: input.defaultTemplate,
    });

    return NextResponse.json({ notebook: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

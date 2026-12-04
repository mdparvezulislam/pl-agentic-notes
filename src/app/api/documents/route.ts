import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-response";
import { assertAndConsume } from "@/lib/quotas";
import {
  createDocumentRecord,
  extractDocument,
  listDocuments,
} from "@/lib/documents/ingest";

const CreateDocumentSchema = z.object({
  assetId: z.string().min(1),
  notebookId: z.string().min(1).optional(),
  title: z.string().min(1).max(200).optional(),
  /**
   * The drawer uses `defer: true`: it gets the document id immediately, then
   * kicks off `POST /api/documents/:id` and polls `GET /api/documents/:id` so it
   * can show "Reading PDF… p.4/28" progress.
   */
  defer: z.boolean().default(false),
});

export async function POST(req: Request) {
  try {
    const { user } = await requireUser();
    const rawBody: unknown = await req.json();
    const input = CreateDocumentSchema.parse(rawBody);

    // PDF analysis is an AI action: charge it before extraction work starts.
    await assertAndConsume(user.id, "pdf_analyze", { amount: 1 });

    const created = await createDocumentRecord({
      userId: user.id,
      assetId: input.assetId,
      notebookId: input.notebookId ?? null,
      title: input.title,
    });

    if (input.defer) {
      return NextResponse.json({ document: created }, { status: 202 });
    }

    const document = await extractDocument({ userId: user.id, documentId: created.id });
    return NextResponse.json({ document }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function GET(req: Request) {
  try {
    const { user } = await requireUser();
    const url = new URL(req.url);
    const notebookId = url.searchParams.get("notebookId");
    const documents = await listDocuments({ userId: user.id, notebookId });
    return NextResponse.json({ documents });
  } catch (err) {
    return handleApiError(err);
  }
}

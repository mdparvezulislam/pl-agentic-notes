import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-response";
import {
  deleteDocumentForUser,
  extractDocument,
  getDocumentForUser,
} from "@/lib/documents/ingest";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user } = await requireUser();
    const { id } = await context.params;
    const document = await getDocumentForUser(user.id, id);
    return NextResponse.json({ document });
  } catch (err) {
    return handleApiError(err);
  }
}

/** Extraction job (also used as the retry path after a failure). */
export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { user } = await requireUser();
    const { id } = await context.params;
    const document = await extractDocument({ userId: user.id, documentId: id });
    return NextResponse.json({ document });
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
    await deleteDocumentForUser(user.id, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

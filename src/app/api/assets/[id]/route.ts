import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { assets } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { handleApiError } from "@/lib/api-response";
import { getObjectBytes } from "@/lib/storage";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { user } = await requireUser();
    const { id } = await params;

    const [asset] = await getDb()
      .select()
      .from(assets)
      .where(and(eq(assets.id, id), eq(assets.userId, user.id)))
      .limit(1);

    if (!asset) {
      throw new AppError({
        code: "ASSET_NOT_FOUND",
        status: 404,
        messageBn: "ফাইলটি পাওয়া যায়নি।",
        messageEn: "Asset not found.",
      });
    }

    const { bytes, contentType } = await getObjectBytes(asset.storageKey);
    return new NextResponse(Buffer.from(bytes), {
      headers: {
        "content-type": asset.mime || contentType || "application/octet-stream",
        "content-length": String(bytes.byteLength),
        "cache-control": "private, max-age=3600",
        "x-content-type-options": "nosniff",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

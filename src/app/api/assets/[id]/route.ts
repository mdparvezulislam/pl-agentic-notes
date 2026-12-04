import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { assets, notebooks } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { handleApiError } from "@/lib/api-response";
import { getObjectBytes } from "@/lib/storage";

function parseInline(storageKey: string): { mime: string; bytes: Uint8Array } | null {
  if (!storageKey.startsWith("inline:")) return null;
  const rest = storageKey.slice("inline:".length);
  const sep = rest.indexOf(";base64,");
  if (sep === -1) return null;
  const mime = rest.slice(0, sep) || "application/octet-stream";
  const bytes = Buffer.from(rest.slice(sep + ";base64,".length), "base64");
  return { mime, bytes: new Uint8Array(bytes) };
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const [asset] = await getDb().select().from(assets).where(eq(assets.id, id)).limit(1);

    if (!asset) {
      throw new AppError({
        code: "ASSET_NOT_FOUND",
        status: 404,
        messageBn: "ফাইলটি পাওয়া যায়নি।",
        messageEn: "Asset not found.",
      });
    }

    const ctx = await getSession().catch(() => null);
    let allowed = ctx?.user.id === asset.userId;

    // Shared notebooks need their covers/images to load for signed-out viewers.
    if (!allowed && asset.notebookId) {
      const [nb] = await getDb()
        .select({
          sharePermission: notebooks.sharePermission,
          shareToken: notebooks.shareToken,
        })
        .from(notebooks)
        .where(eq(notebooks.id, asset.notebookId))
        .limit(1);
      allowed = Boolean(nb && nb.shareToken && nb.sharePermission !== "private");
    }

    if (!allowed) {
      throw new AppError({
        code: "ASSET_FORBIDDEN",
        status: 403,
        messageBn: "এই ফাইলটি দেখার অনুমতি নেই।",
        messageEn: "You do not have access to this asset.",
      });
    }

    const inline = parseInline(asset.storageKey);
    const bytes = inline ? inline.bytes : (await getObjectBytes(asset.storageKey)).bytes;
    const contentType = inline?.mime || asset.mime || "application/octet-stream";

    return new NextResponse(Buffer.from(bytes), {
      headers: {
        "content-type": contentType,
        "content-length": String(bytes.byteLength),
        "cache-control": "private, max-age=3600",
        "x-content-type-options": "nosniff",
        ...(asset.originalName
          ? {
              "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(
                asset.originalName,
              )}`,
            }
          : {}),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

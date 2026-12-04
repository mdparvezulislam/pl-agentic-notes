import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-response";
import { AppError } from "@/lib/errors";
import { getDb } from "@/db";
import { assets } from "@/db/schema";
import { getStorageProvider, isStorageConfigured, putObject } from "@/lib/storage";

const IMAGE_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

const MAX_COVER_BYTES = 2 * 1024 * 1024;

export async function POST(req: Request) {
  try {
    const { user } = await requireUser();
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      throw new AppError({
        code: "MISSING_FILE",
        status: 400,
        messageBn: "অনুগ্রহ করে একটি ফাইল সিলেক্ট করুন।",
        messageEn: "No file provided.",
      });
    }

    const ext = IMAGE_TYPES[file.type];
    if (!ext) {
      throw new AppError({
        code: "INVALID_FILE_TYPE",
        status: 400,
        messageBn: "শুধুমাত্র PNG, JPG বা WEBP ছবি আপলোড করা যাবে।",
        messageEn: "Only PNG, JPG, or WEBP images are allowed.",
      });
    }

    if (file.size > MAX_COVER_BYTES) {
      throw new AppError({
        code: "FILE_TOO_LARGE",
        status: 413,
        messageBn: "কভার ছবির সাইজ সর্বোচ্চ ২ মেগাবাইট হতে পারবে।",
        messageEn: "Cover image must be 2 MB or smaller.",
      });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());

    if (!isStorageConfigured()) {
      // Local development only. Never used in production because S3 is required.
      const base64 = Buffer.from(bytes).toString("base64");
      return NextResponse.json({
        url: `data:${file.type};base64,${base64}`,
        storage: "inline-dev",
        assetId: null,
      });
    }

    const assetId = crypto.randomUUID();
    const key = `u/${user.id}/cover/${assetId}.${ext}`;
    const { provider } = await putObject({
      key,
      body: bytes,
      contentType: file.type,
    });

    await getDb().insert(assets).values({
      id: assetId,
      userId: user.id,
      kind: "cover",
      storageKey: key,
      mime: file.type,
      sizeBytes: file.size,
    });

    return NextResponse.json({
      url: `/api/assets/${assetId}`,
      assetId,
      storage: provider ?? getStorageProvider(),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

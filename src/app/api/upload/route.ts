import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-response";
import { AppError } from "@/lib/errors";
import { getDb } from "@/db";
import { assets, notebooks } from "@/db/schema";
import { getStorageProvider, isStorageConfigured, putObject } from "@/lib/storage";
import { assertPlanAllows } from "@/lib/quotas";

type UploadKind = "cover" | "image" | "pdf" | "doc" | "file" | "audio" | "export";

const IMAGE_MIME: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

const DOC_MIME: Record<string, string> = {
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "text/plain": "txt",
  "text/markdown": "md",
  "text/csv": "csv",
  "application/json": "json",
  "application/rtf": "rtf",
};

const AUDIO_MIME: Record<string, string> = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
};

/** Max bytes per kind — mirrored in the client file inputs. */
const MAX_BYTES: Record<UploadKind, number> = {
  cover: 8 * 1024 * 1024,
  image: 8 * 1024 * 1024,
  pdf: 5 * 1024 * 1024,
  doc: 5 * 1024 * 1024,
  file: 10 * 1024 * 1024,
  audio: 20 * 1024 * 1024,
  export: 25 * 1024 * 1024,
};

function resolveKind(rawKind: string | null, mime: string): UploadKind {
  if (rawKind && rawKind in MAX_BYTES) return rawKind as UploadKind;
  if (IMAGE_MIME[mime]) return "image";
  if (mime === "application/pdf") return "pdf";
  if (DOC_MIME[mime]) return "doc";
  return "file";
}

function extensionFor(kind: UploadKind, mime: string, originalName: string): string {
  const fromMime = IMAGE_MIME[mime] ?? DOC_MIME[mime] ?? AUDIO_MIME[mime];
  if (fromMime) return fromMime;
  const ext = originalName.split(".").pop()?.toLowerCase();
  if (ext && /^[a-z0-9]{1,8}$/.test(ext)) return ext;
  return kind === "file" ? "bin" : kind;
}

function folderFor(kind: UploadKind): string {
  if (kind === "cover") return "cover";
  if (kind === "image") return "image";
  if (kind === "audio") return "audio";
  if (kind === "pdf" || kind === "doc") return "document";
  return "file";
}

export async function POST(req: Request) {
  try {
    const { user } = await requireUser();
    await assertPlanAllows(user.id, "upload");

    const formData = await req.formData();
    const file = formData.get("file");
    const rawKind = formData.get("kind");
    const notebookIdRaw = formData.get("notebookId");
    const notebookId = typeof notebookIdRaw === "string" && notebookIdRaw ? notebookIdRaw : null;

    if (!(file instanceof File)) {
      throw new AppError({
        code: "MISSING_FILE",
        status: 400,
        messageBn: "অনুগ্রহ করে একটি ফাইল সিলেক্ট করুন।",
        messageEn: "No file provided.",
      });
    }

    if (notebookId) {
      const [nb] = await getDb()
        .select({ id: notebooks.id })
        .from(notebooks)
        .where(and(eq(notebooks.id, notebookId), eq(notebooks.userId, user.id)))
        .limit(1);
      if (!nb) {
        throw new AppError({
          code: "NOTEBOOK_NOT_FOUND",
          status: 404,
          messageBn: "নোটবুকটি পাওয়া যায়নি।",
          messageEn: "Notebook not found.",
        });
      }
    }

    const kind = resolveKind(typeof rawKind === "string" ? rawKind : null, file.type);
    const maxBytes = MAX_BYTES[kind];
    if (file.size > maxBytes) {
      throw new AppError({
        code: "FILE_TOO_LARGE",
        status: 413,
        messageBn: `ফাইলের সাইজ সর্বোচ্চ ${Math.round(maxBytes / (1024 * 1024))} মেগাবাইট হতে পারবে।`,
        messageEn: `File must be ${Math.round(maxBytes / (1024 * 1024))} MB or smaller.`,
      });
    }

    const imageOnly = kind === "cover" || kind === "image";
    if (imageOnly && !IMAGE_MIME[file.type]) {
      throw new AppError({
        code: "INVALID_FILE_TYPE",
        status: 400,
        messageBn: "শুধুমাত্র PNG, JPG, WEBP, GIF বা AVIF ছবি আপলোড করা যাবে।",
        messageEn: "Only PNG, JPG, WEBP, GIF or AVIF images are allowed.",
      });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const assetId = crypto.randomUUID();
    const ext = extensionFor(kind, file.type, file.name);
    const key = `u/${user.id}/${folderFor(kind)}/${assetId}.${ext}`;
    const name = file.name || `${kind}.${ext}`;

    let storageKey = key;
    let storage: string;

    if (isStorageConfigured()) {
      const result = await putObject({ key, body: bytes, contentType: file.type });
      storageKey = result.key;
      storage = result.provider;
    } else {
      // Local/dev fallback: keep the bytes in the private assets row so the
      // client still receives an assetId and every feature works without S3.
      storageKey = `inline:${file.type || "application/octet-stream"};base64,${Buffer.from(
        bytes,
      ).toString("base64")}`;
      storage = "inline-dev";
    }

    await getDb().insert(assets).values({
      id: assetId,
      userId: user.id,
      notebookId: notebookId,
      kind,
      storageKey,
      mime: file.type || "application/octet-stream",
      sizeBytes: file.size,
      originalName: name,
    });

    return NextResponse.json({
      assetId,
      url: `/api/assets/${assetId}`,
      kind,
      mime: file.type || "application/octet-stream",
      name,
      size: file.size,
      storage: storage ?? getStorageProvider(),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { assets, documentChunks, documents, notebooks } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { getObjectBytes } from "@/lib/storage";
import { getNotebookOrThrow } from "@/lib/notebooks/access";
import {
  chunkPages,
  guessLanguage,
  looksScanned,
  normalizePageText,
  type TextChunk,
} from "@/lib/documents/chunking";

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
export const MAX_PDF_PAGES = 200;
const MAX_EXTRACT_MS = 20_000;

export type DocumentKind = "pdf" | "text" | "docx" | "legacy_doc" | "unsupported";

export type DocumentView = {
  id: string;
  assetId: string;
  notebookId: string | null;
  title: string;
  status: string;
  pageCount: number;
  totalPages: number;
  textChars: number;
  language: string | null;
  error: string | null;
  createdAt: string;
};

type DocumentRow = typeof documents.$inferSelect;
type AssetRow = typeof assets.$inferSelect;

const extracting = new Set<string>();

export function detectDocumentKind(mime: string, name: string | null): DocumentKind {
  const lowerName = (name ?? "").toLowerCase();
  const lowerMime = mime.toLowerCase();
  if (lowerMime === "application/pdf" || lowerName.endsWith(".pdf")) return "pdf";
  if (
    lowerMime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    lowerName.endsWith(".docx")
  ) {
    return "docx";
  }
  if (lowerMime === "application/msword" || lowerName.endsWith(".doc")) return "legacy_doc";
  if (
    lowerMime === "text/plain" ||
    lowerMime === "text/markdown" ||
    lowerMime === "text/x-markdown" ||
    lowerName.endsWith(".txt") ||
    lowerName.endsWith(".md") ||
    lowerName.endsWith(".markdown")
  ) {
    return "text";
  }
  return "unsupported";
}

async function loadAsset(userId: string, assetId: string): Promise<AssetRow> {
  const [asset] = await getDb()
    .select()
    .from(assets)
    .where(and(eq(assets.id, assetId), eq(assets.userId, userId)))
    .limit(1);

  if (!asset) {
    throw new AppError({
      code: "ASSET_NOT_FOUND",
      status: 404,
      messageBn: "ফাইলটি পাওয়া যায়নি বা আপনার অ্যাক্সেস নেই।",
      messageEn: "Asset not found or you do not have access.",
    });
  }
  return asset;
}

function decodeInline(storageKey: string): Uint8Array | null {
  if (!storageKey.startsWith("inline:")) return null;
  const rest = storageKey.slice("inline:".length);
  const separator = rest.indexOf(";base64,");
  if (separator === -1) return null;
  return new Uint8Array(Buffer.from(rest.slice(separator + ";base64,".length), "base64"));
}

async function readAssetBytes(asset: AssetRow): Promise<Uint8Array> {
  const inline = decodeInline(asset.storageKey);
  if (inline) return inline;
  const { bytes } = await getObjectBytes(asset.storageKey);
  return bytes;
}

function toDocumentView(doc: DocumentRow, totalPages = doc.pageCount): DocumentView {
  return {
    id: doc.id,
    assetId: doc.assetId,
    notebookId: doc.notebookId,
    title: doc.title,
    status: doc.status,
    pageCount: doc.pageCount,
    totalPages: Math.max(doc.pageCount, totalPages),
    textChars: doc.textChars,
    language: doc.language,
    error: doc.error,
    createdAt: doc.createdAt.toISOString(),
  };
}

function unsupportedMessage(kind: DocumentKind): string {
  if (kind === "docx" || kind === "legacy_doc") {
    return "DOC/DOCX ফাইল এখনো সাপোর্টেড নয়। অনুগ্রহ করে PDF হিসেবে আপলোড করুন। (DOCX is not supported yet — upload a PDF.)";
  }
  return "এই ফাইল ধরনটি সাপোর্টেড নয়। PDF, TXT বা MD আপলোড করুন। (Unsupported file type — upload PDF, TXT or MD.)";
}

/**
 * Creates the `documents` row immediately (status `extracting`) so the client
 * can render a chip and poll progress while extraction runs in a second
 * request (`POST /api/documents/:id`).
 */
export async function createDocumentRecord(params: {
  userId: string;
  assetId: string;
  notebookId?: string | null;
  title?: string;
}): Promise<DocumentView> {
  const asset = await loadAsset(params.userId, params.assetId);

  if (asset.sizeBytes > MAX_DOCUMENT_BYTES) {
    throw new AppError({
      code: "FILE_TOO_LARGE",
      status: 413,
      messageBn: "ডকুমেন্ট সর্বোচ্চ ৫ মেগাবাইট হতে পারবে।",
      messageEn: "Document must be 5 MB or smaller.",
    });
  }

  if (params.notebookId) {
    await getNotebookOrThrow(params.userId, params.notebookId);
  }

  const db = getDb();
  const assetKind = detectDocumentKind(asset.mime, asset.originalName);
  if (assetKind === "docx" || assetKind === "legacy_doc" || assetKind === "unsupported") {
    throw new AppError({
      code: "UNSUPPORTED_DOCUMENT",
      status: 415,
      messageBn: unsupportedMessage(assetKind),
      messageEn:
        assetKind === "unsupported"
          ? "Unsupported file type."
          : "DOC/DOCX is not supported yet — please upload a PDF.",
    });
  }

  // Re-uploading the same asset replaces the previous extraction.
  await db
    .delete(documents)
    .where(and(eq(documents.assetId, asset.id), eq(documents.userId, params.userId)));

  const id = crypto.randomUUID();
  const notebookId = params.notebookId ?? asset.notebookId ?? null;
  const [row] = await db
    .insert(documents)
    .values({
      id,
      userId: params.userId,
      assetId: asset.id,
      notebookId,
      title: params.title?.trim() || asset.originalName || "Study document",
      status: "extracting",
      pageCount: 0,
      textChars: 0,
    })
    .returning();

  if (notebookId) {
    await db
      .update(notebooks)
      .set({ updatedAt: new Date() })
      .where(and(eq(notebooks.id, notebookId), eq(notebooks.userId, params.userId)));
  }

  return toDocumentView(row, 0);
}

async function updateDocument(id: string, patch: Partial<typeof documents.$inferInsert>): Promise<void> {
  await getDb()
    .update(documents)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(documents.id, id));
}

interface PdfExtraction {
  pages: string[];
  totalPages: number;
  truncated: boolean;
}

async function extractPdfPages(
  bytes: Uint8Array,
  onProgress: (processed: number, totalPages: number, chars: number) => Promise<void>,
): Promise<PdfExtraction> {
  const { getDocumentProxy } = await import("unpdf");
  const proxy = await getDocumentProxy(bytes);
  const totalPages = Math.min(proxy.numPages, MAX_PDF_PAGES);
  const startedAt = Date.now();
  const pages: string[] = [];
  let chars = 0;
  let truncated = proxy.numPages > MAX_PDF_PAGES;

  for (let pageNumber = 1; pageNumber <= totalPages; pageNumber++) {
    if (Date.now() - startedAt > MAX_EXTRACT_MS) {
      truncated = true;
      break;
    }
    const page = await proxy.getPage(pageNumber);
    const content = await page.getTextContent();
    let pageText = "";
    for (const item of content.items) {
      if ("str" in item) {
        pageText += item.str;
        pageText += item.hasEOL ? "\n" : " ";
      }
    }
    const normalized = normalizePageText(pageText);
    pages.push(normalized);
    chars += normalized.length;
    await onProgress(pageNumber, proxy.numPages, chars);
  }

  await proxy.cleanup().catch(() => undefined);
  return { pages, totalPages: proxy.numPages, truncated };
}

function failureMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message.slice(0, 280);
  return "Extraction failed.";
}

/**
 * Runs (or resumes) text extraction for a document. Idempotent: returns early
 * when the document is already ready or already extracting.
 */
export async function extractDocument(params: {
  userId: string;
  documentId: string;
}): Promise<DocumentView> {
  const existing = await getDocumentForUser(params.userId, params.documentId);
  if (existing.status === "ready" || existing.status === "needs_ocr") return existing;
  if (extracting.has(params.documentId)) return existing;

  extracting.add(params.documentId);
  const db = getDb();

  try {
    const [doc] = await db
      .select()
      .from(documents)
      .where(and(eq(documents.id, params.documentId), eq(documents.userId, params.userId)))
      .limit(1);

    if (!doc) {
      throw new AppError({
        code: "DOCUMENT_NOT_FOUND",
        status: 404,
        messageBn: "ডকুমেন্টটি পাওয়া যায়নি।",
        messageEn: "Document not found.",
      });
    }

    const asset = await loadAsset(params.userId, doc.assetId);
    const kind = detectDocumentKind(asset.mime, asset.originalName);
    if (kind === "docx" || kind === "legacy_doc" || kind === "unsupported") {
      await updateDocument(doc.id, { status: "unsupported", error: unsupportedMessage(kind) });
      return getDocumentForUser(params.userId, doc.id);
    }

    const bytes = await readAssetBytes(asset);

    if (kind === "text") {
      const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
      const pages = [normalizePageText(text)];
      const textChars = pages[0].length;
      if (textChars < 20) {
        await updateDocument(doc.id, {
          status: "needs_ocr",
          error: "ফাইলটিতে পড়ার মতো টেক্সট পাওয়া যায়নি। (No readable text in this file.)",
          pageCount: 1,
          textChars,
        });
        return getDocumentForUser(params.userId, doc.id);
      }
      await persistChunks(doc.id, pages, textChars);
      return getDocumentForUser(params.userId, doc.id);
    }

    // PDF ------------------------------------------------------------------
    const extraction = await extractPdfPages(bytes, async (processed, total, chars) => {
      await updateDocument(doc.id, { pageCount: processed, textChars: chars });
      await db.update(assets).set({ pageCount: total }).where(eq(assets.id, asset.id));
    });

    const totalChars = extraction.pages.reduce((sum, page) => sum + page.length, 0);
    await db
      .update(assets)
      .set({ pageCount: extraction.totalPages })
      .where(eq(assets.id, asset.id));

    if (looksScanned(extraction.pages)) {
      await updateDocument(doc.id, {
        status: "needs_ocr",
        pageCount: extraction.totalPages,
        textChars: totalChars,
        error:
          "এই PDF-এ টেক্সট স্তর নেই (সম্ভবত স্ক্যান করা)। প্রথমে OCR দরকার — আপাতত পেজের ছবি হিসেবে পড়ুন। (This PDF has no text layer; OCR is required.)",
      });
      return getDocumentForUser(params.userId, doc.id);
    }

    await persistChunks(doc.id, extraction.pages, totalChars, extraction.truncated);
    return getDocumentForUser(params.userId, doc.id);
  } catch (err) {
    if (err instanceof AppError) throw err;
    await updateDocument(params.documentId, {
      status: "failed",
      error: failureMessage(err),
    }).catch(() => undefined);
    return getDocumentForUser(params.userId, params.documentId);
  } finally {
    extracting.delete(params.documentId);
  }
}

async function persistChunks(
  documentId: string,
  pages: string[],
  textChars: number,
  truncated = false,
): Promise<void> {
  const chunks: TextChunk[] = chunkPages(pages);
  const language = guessLanguage(pages.join("\n"));
  const db = getDb();

  await db.transaction(async (tx) => {
    await tx.delete(documentChunks).where(eq(documentChunks.documentId, documentId));
    if (chunks.length > 0) {
      await tx.insert(documentChunks).values(
        chunks.map((chunk) => ({
          id: crypto.randomUUID(),
          documentId,
          ord: chunk.ord,
          pageFrom: chunk.pageFrom,
          pageTo: chunk.pageTo,
          content: chunk.content,
          tokenCount: chunk.tokenCount,
        })),
      );
    }
    await tx
      .update(documents)
      .set({
        status: "ready",
        pageCount: pages.length,
        textChars,
        language,
        error: truncated
          ? "ডকুমেন্টটি বড় হওয়ায় প্রথম অংশ প্রসেস করা হয়েছে। (Large document — first pages processed.)"
          : null,
        updatedAt: new Date(),
      })
      .where(eq(documents.id, documentId));
  });
}

export async function getDocumentForUser(
  userId: string,
  documentId: string,
): Promise<DocumentView> {
  const [row] = await getDb()
    .select({ doc: documents, asset: assets })
    .from(documents)
    .innerJoin(assets, eq(documents.assetId, assets.id))
    .where(and(eq(documents.id, documentId), eq(documents.userId, userId)))
    .limit(1);

  if (!row) {
    throw new AppError({
      code: "DOCUMENT_NOT_FOUND",
      status: 404,
      messageBn: "ডকুমেন্টটি পাওয়া যায়নি বা আপনার অ্যাক্সেস নেই।",
      messageEn: "Document not found or you do not have access.",
    });
  }
  return toDocumentView(row.doc, row.asset.pageCount ?? row.doc.pageCount);
}

export async function listDocuments(params: {
  userId: string;
  notebookId?: string | null;
}): Promise<DocumentView[]> {
  if (params.notebookId) {
    await getNotebookOrThrow(params.userId, params.notebookId);
  }

  const where = params.notebookId
    ? and(eq(documents.userId, params.userId), eq(documents.notebookId, params.notebookId))
    : eq(documents.userId, params.userId);

  const rows = await getDb()
    .select({ doc: documents, asset: assets })
    .from(documents)
    .innerJoin(assets, eq(documents.assetId, assets.id))
    .where(where)
    .orderBy(asc(documents.createdAt))
    .limit(50);

  return rows.map((row) => toDocumentView(row.doc, row.asset.pageCount ?? row.doc.pageCount));
}

export async function deleteDocumentForUser(userId: string, documentId: string): Promise<void> {
  const db = getDb();
  const [row] = await db
    .select({ id: documents.id })
    .from(documents)
    .where(and(eq(documents.id, documentId), eq(documents.userId, userId)))
    .limit(1);

  if (!row) {
    throw new AppError({
      code: "DOCUMENT_NOT_FOUND",
      status: 404,
      messageBn: "ডকুমেন্টটি পাওয়া যায়নি।",
      messageEn: "Document not found.",
    });
  }

  await db.delete(documents).where(and(eq(documents.id, documentId), eq(documents.userId, userId)));
}

/** Convenience used by tests/tools: create + extract in one call. */
export async function ingestDocument(params: {
  userId: string;
  assetId: string;
  notebookId?: string | null;
}): Promise<DocumentView> {
  const created = await createDocumentRecord(params);
  return extractDocument({ userId: params.userId, documentId: created.id });
}

export interface TextChunk {
  ord: number;
  pageFrom: number;
  pageTo: number;
  content: string;
  tokenCount: number;
}

export interface ChunkOptions {
  /** Target characters per chunk. */
  maxChars?: number;
  /** Characters repeated from the previous chunk for continuity. */
  overlap?: number;
  /** Hard cap on chunks per document (cost + DB size guard). */
  maxChunks?: number;
}

export const DEFAULT_CHUNK_MAX_CHARS = 1200;
export const DEFAULT_CHUNK_OVERLAP = 200;
export const MAX_CHUNKS_PER_DOCUMENT = 300;

export function normalizePageText(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/[\t\f\v]+/g, " ")
    .replace(/[ \u00A0]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .trim();
}

/** Rough token estimate that works for Bangla and English alike. */
export function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

/**
 * Splits page-aware extracted text into overlapping chunks.
 *
 * Chunks never span pages, so every citation points at an exact page range.
 */
export function chunkPages(pages: string[], opts: ChunkOptions = {}): TextChunk[] {
  const maxChars = Math.max(200, opts.maxChars ?? DEFAULT_CHUNK_MAX_CHARS);
  const overlap = Math.min(maxChars - 100, Math.max(0, opts.overlap ?? DEFAULT_CHUNK_OVERLAP));
  const step = Math.max(100, maxChars - overlap);
  const maxChunks = Math.max(1, opts.maxChunks ?? MAX_CHUNKS_PER_DOCUMENT);

  const chunks: TextChunk[] = [];
  let ord = 0;

  for (let pageIndex = 0; pageIndex < pages.length; pageIndex++) {
    const pageNumber = pageIndex + 1;
    const text = normalizePageText(pages[pageIndex] ?? "");
    if (!text) continue;

    let start = 0;
    while (start < text.length) {
      if (chunks.length >= maxChunks) return chunks;
      const end = Math.min(text.length, start + maxChars);
      let slice = text.slice(start, end);

      // Prefer to end on a paragraph/sentence/word boundary.
      if (end < text.length) {
        const boundary = Math.max(
          slice.lastIndexOf("\n\n"),
          slice.lastIndexOf("। "),
          slice.lastIndexOf(". "),
          slice.lastIndexOf(" "),
        );
        if (boundary > maxChars * 0.55) {
          slice = slice.slice(0, boundary + 1);
        }
      }

      const content = slice.trim();
      if (content.length > 0) {
        chunks.push({
          ord: ord++,
          pageFrom: pageNumber,
          pageTo: pageNumber,
          content,
          tokenCount: estimateTokens(content),
        });
      }

      const consumed = Math.max(content.length, 1);
      const nextStart = start + Math.max(consumed, step);
      if (nextStart <= start) break;
      start = nextStart >= text.length ? text.length : nextStart;
    }
  }

  return chunks;
}

export type DocumentLanguage = "bn" | "en" | "mixed";

/** Cheap script ratio heuristic — no model call on the upload path. */
export function guessLanguage(text: string): DocumentLanguage {
  if (!text) return "en";
  let bangla = 0;
  let latin = 0;
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    if (code >= 0x0980 && code <= 0x09ff) bangla++;
    else if ((code >= 0x41 && code <= 0x5a) || (code >= 0x61 && code <= 0x7a)) latin++;
  }
  const total = bangla + latin;
  if (total === 0) return "en";
  const banglaRatio = bangla / total;
  if (banglaRatio > 0.65) return "bn";
  if (banglaRatio < 0.12) return "en";
  return "mixed";
}

/** A page is considered scanned when it has almost no extractable text. */
export function looksScanned(pages: string[], minimumCharsPerPage = 40): boolean {
  const nonEmpty = pages.filter((page) => normalizePageText(page).length > 0);
  if (pages.length === 0) return false;
  if (nonEmpty.length === 0) return true;
  const average = pages.reduce((sum, page) => sum + normalizePageText(page).length, 0) / pages.length;
  return average < minimumCharsPerPage;
}

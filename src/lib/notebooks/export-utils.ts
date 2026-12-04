/**
 * Client-side export helpers, kept pure so file naming and progress maths are
 * unit-testable without a DOM.
 */

/** Strip characters that are illegal or awkward in filenames (Windows + POSIX). */
export function sanitizeFileBaseName(title: string, fallback = "notebook"): string {
  const cleaned = title
    .normalize("NFC")
    .replace(/[\\/:*?"<>|#%{}^~[\]`]/g, " ")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[.\s]+|[.\s]+$/g, "");

  if (!cleaned) return fallback;
  return cleaned.slice(0, 80).trim() || fallback;
}

export function pageImageFileName(pageIndex: number): string {
  const number = Math.max(1, Math.floor(pageIndex) + 1);
  return `page-${String(number).padStart(3, "0")}.png`;
}

export function singlePagePngFileName(title: string): string {
  return `${sanitizeFileBaseName(title)}-page.png`;
}

export function pagesZipFileName(title: string): string {
  return `${sanitizeFileBaseName(title)}-pages.zip`;
}

export function pdfFileName(title: string, scope: "page" | "notebook"): string {
  const base = sanitizeFileBaseName(title);
  return scope === "page" ? `${base}-page.pdf` : `${base}.pdf`;
}

export function exportProgressPercent(done: number, total: number): number {
  if (!Number.isFinite(total) || total <= 0) return 0;
  const ratio = Math.min(1, Math.max(0, done / total));
  return Math.round(ratio * 100);
}

export type ExportKind = "current-png" | "current-pdf" | "zip-png" | "notebook-pdf";

export const EXPORT_KIND_LABEL: Record<ExportKind, string> = {
  "current-png": "Export current page as PNG",
  "current-pdf": "Export current page as PDF",
  "zip-png": "Export all pages as PNG (ZIP)",
  "notebook-pdf": "Export whole notebook as PDF",
};

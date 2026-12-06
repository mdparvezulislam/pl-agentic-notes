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

export function pageImageFileName(pageIndex: number, ext: "png" | "jpg" = "png"): string {
  const number = Math.max(1, Math.floor(pageIndex) + 1);
  return `page-${String(number).padStart(3, "0")}.${ext}`;
}

export function singlePagePngFileName(title: string): string {
  return `${sanitizeFileBaseName(title)}-page.png`;
}

export function singlePageJpgFileName(title: string): string {
  return `${sanitizeFileBaseName(title)}-page.jpg`;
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

export type ExportPreset = "compact" | "hd";

export interface ExportProfile {
  preset: ExportPreset;
  pixelRatio: number;
  pdfJpegQuality: number;
  imageExt: "jpg" | "png";
  imageQuality: number;
  label: string;
}

/**
 * Resolves capture density & compression so exports stay crisp on A4 paper
 * while keeping multi-page PDFs & ZIPs tiny (~120-350 KB/page vs 3+ MB PNGs).
 */
export function getExportProfile(preset: ExportPreset): ExportProfile {
  if (preset === "hd") {
    return {
      preset: "hd",
      pixelRatio: 2.2,
      pdfJpegQuality: 0.91,
      imageExt: "png",
      imageQuality: 0.95,
      label: "Print A4 HD",
    };
  }
  return {
    preset: "compact",
    pixelRatio: 1.75,
    pdfJpegQuality: 0.84,
    imageExt: "jpg",
    imageQuality: 0.86,
    label: "Compact (~150 KB/page)",
  };
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export type ExportKind = "current-png" | "current-pdf" | "zip-png" | "notebook-pdf";

export const EXPORT_KIND_LABEL: Record<ExportKind, string> = {
  "current-png": "Export current page as image",
  "current-pdf": "Export current page as A4 PDF",
  "zip-png": "Export all pages as images (ZIP)",
  "notebook-pdf": "Export whole notebook as A4 PDF",
};

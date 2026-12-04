import { describe, expect, it } from "vitest";
import {
  exportProgressPercent,
  pageImageFileName,
  pagesZipFileName,
  pdfFileName,
  sanitizeFileBaseName,
  singlePagePngFileName,
} from "@/lib/notebooks/export-utils";

describe("export file names", () => {
  it("strips characters that are unsafe in file names", () => {
    expect(sanitizeFileBaseName('Physics: "Lecture" / 04')).toBe("Physics Lecture 04");
    expect(sanitizeFileBaseName("  ")).toBe("notebook");
    expect(sanitizeFileBaseName("", "untitled")).toBe("untitled");
    expect(sanitizeFileBaseName("a<b>c|d?e*f")).toBe("a b c d e f");
  });

  it("truncates very long titles and trims trailing dots", () => {
    const long = sanitizeFileBaseName("x".repeat(200));
    expect(long.length).toBeLessThanOrEqual(80);
    expect(sanitizeFileBaseName("report...")).toBe("report");
  });

  it("keeps Bangla titles intact", () => {
    expect(sanitizeFileBaseName("জীববিজ্ঞান নোট")).toBe("জীববিজ্ঞান নোট");
  });

  it("zero-pads ZIP page images", () => {
    expect(pageImageFileName(0)).toBe("page-001.png");
    expect(pageImageFileName(9)).toBe("page-010.png");
    expect(pageImageFileName(123)).toBe("page-124.png");
  });

  it("builds PNG, PDF and ZIP names from the notebook title", () => {
    expect(singlePagePngFileName("My Notebook")).toBe("My Notebook-page.png");
    expect(pagesZipFileName("My Notebook")).toBe("My Notebook-pages.zip");
    expect(pdfFileName("My Notebook", "page")).toBe("My Notebook-page.pdf");
    expect(pdfFileName("My Notebook", "notebook")).toBe("My Notebook.pdf");
  });
});

describe("exportProgressPercent", () => {
  it("returns whole percentages clamped to 0-100", () => {
    expect(exportProgressPercent(0, 4)).toBe(0);
    expect(exportProgressPercent(1, 4)).toBe(25);
    expect(exportProgressPercent(3, 3)).toBe(100);
    expect(exportProgressPercent(5, 3)).toBe(100);
    expect(exportProgressPercent(1, 0)).toBe(0);
    expect(exportProgressPercent(1, Number.NaN)).toBe(0);
  });
});

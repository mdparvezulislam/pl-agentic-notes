import type { CanvasElement } from "@/store/use-notebook-doc";
import type { ElementContent, ElementStyle } from "@/lib/notebooks/elements";
import { placeElementsNonOverlapping } from "@/lib/notebooks/placement";

export const MAX_TEXT_BLOCK_CHARS = 900;
const MIN_ELEMENT_WIDTH = 80;
const MIN_ELEMENT_HEIGHT = 24;
const MAX_ELEMENT_WIDTH = 700;
const MAX_ELEMENT_HEIGHT = 1000;

const HEADING_FONT_SIZES = [34, 28, 23, 20, 18, 17];

export function hasBangla(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text);
}

export function estimateTextHeight(
  text: string,
  charsPerLine = 65,
  fontSize = 17,
  isBn = hasBangla(text),
): number {
  const lines = text
    .split("\n")
    .reduce((sum, line) => sum + Math.max(1, Math.ceil(Math.max(1, line.length) / charsPerLine)), 0);
  const lineHeightPx = Math.ceil(fontSize * (isBn ? 1.72 : fontSize >= 20 ? 1.48 : 1.6));
  return Math.max(56, lines * lineHeightPx + 24);
}

/** Splits long paragraphs so a single text element stays editable. */
export function splitLongText(text: string, maxChars = MAX_TEXT_BLOCK_CHARS): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.length <= maxChars) return [trimmed];

  const chunks: string[] = [];
  let remaining = trimmed;
  while (remaining.length > maxChars) {
    const slice = remaining.slice(0, maxChars);
    // Prefer a sentence boundary, then a word boundary.
    const sentenceBreak = Math.max(
      slice.lastIndexOf("। "),
      slice.lastIndexOf(". "),
      slice.lastIndexOf("? "),
      slice.lastIndexOf("! "),
    );
    const wordBreak = slice.lastIndexOf(" ");
    const cut = sentenceBreak > maxChars * 0.5 ? sentenceBreak + 1 : Math.max(wordBreak, maxChars);
    chunks.push(remaining.slice(0, cut).trim());
    remaining = remaining.slice(cut).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

function stripInlineMarkdown(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,;:!?]|$)/g, "$1$2")
    .replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,;:!?]|$)/g, "$1$2")
    .replace(/`([^`\n]+)`/g, "$1")
    .trim();
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function makeBase(params: {
  pageId: string;
  type: CanvasElement["type"];
  content: ElementContent;
  style?: ElementStyle;
  width?: number;
  height?: number;
  zIndex: number;
}): CanvasElement {
  return {
    id: crypto.randomUUID(),
    pageId: params.pageId,
    type: params.type,
    x: 56,
    y: 56,
    width: clamp(params.width ?? 560, MIN_ELEMENT_WIDTH, MAX_ELEMENT_WIDTH),
    height: clamp(params.height ?? 96, MIN_ELEMENT_HEIGHT, MAX_ELEMENT_HEIGHT),
    rotation: 0,
    zIndex: params.zIndex,
    content: params.content,
    style: params.style ?? {},
    createdBy: "agent",
  };
}

function textElement(text: string, pageId: string, zIndex: number, fontSize: number): CanvasElement {
  const isBn = hasBangla(text);
  const lang = isBn ? "bn" : "en";
  const charsPerLine = Math.max(20, Math.floor(620 / (fontSize * (isBn ? 0.68 : 0.55))));
  return makeBase({
    pageId,
    type: "text",
    content: { kind: "text", text, lang },
    style: { fontFamily: lang === "bn" ? "bn" : "sans", fontSize },
    width: 640,
    height: Math.max(fontSize * (isBn ? 1.72 : 1.6) + 24, estimateTextHeight(text, charsPerLine, fontSize, isBn)),
    zIndex,
  });
}

interface MarkdownBlock {
  type: "heading" | "text" | "quote" | "list" | "table" | "code" | "equation" | "divider" | "image";
  text?: string;
  level?: number;
  fontScale?: number;
  listVariant?: "bullet" | "ordered" | "checklist";
  listItems?: { text: string; checked?: boolean }[];
  tableRows?: string[][];
  tableAlign?: "left" | "center" | "right";
  code?: string;
  language?: string;
  latex?: string;
  imageUrl?: string;
  imageAlt?: string;
}

const LIST_LINE = /^([-*+]|\d+[.)])\s+/;
const CHECKLIST_LINE = /^[-*+]\s+\[[ xX]\]\s+/;
const HEADING_LINE = /^(#{1,6})\s+(.*)$/;
const DIVIDER_LINE = /^(-{3,}|\*{3,}|_{3,})$/;
const IMAGE_LINE = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)$/;

function isBlockStarter(line: string): boolean {
  const trimmed = line.trim();
  return (
    trimmed.startsWith("```") ||
    trimmed.startsWith("$$") ||
    trimmed.startsWith("|") ||
    trimmed.startsWith(">") ||
    HEADING_LINE.test(trimmed) ||
    LIST_LINE.test(trimmed) ||
    CHECKLIST_LINE.test(trimmed) ||
    DIVIDER_LINE.test(trimmed) ||
    IMAGE_LINE.test(trimmed)
  );
}

/**
 * Parses markdown into untitled text blocks. Exported separately so tests can
 * assert on the conversion without depending on placement.
 */
export function parseMarkdownBlocks(markdown: string): MarkdownBlock[] {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const line = rawLine.trimEnd();
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block -----------------------------------------------------
    if (trimmed.startsWith("```")) {
      const language = trimmed.slice(3).trim().split(/\s+/)[0] || "typescript";
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ type: "code", code: codeLines.join("\n"), language });
      continue;
    }

    // Display equation ------------------------------------------------------
    if (trimmed.startsWith("$$") || trimmed.startsWith("\\[")) {
      const closeToken = trimmed.startsWith("$$") ? "$$" : "\\]";
      let latex = trimmed.startsWith("$$") ? trimmed.slice(2) : trimmed.slice(2);
      if (latex.endsWith(closeToken)) {
        latex = latex.slice(0, -closeToken.length);
        i++;
      } else {
        const body: string[] = [];
        i++;
        while (i < lines.length && !lines[i].trim().endsWith(closeToken)) {
          body.push(lines[i]);
          i++;
        }
        if (i < lines.length) {
          body.push(lines[i].trim().slice(0, -closeToken.length));
          i++;
        }
        latex = [latex, ...body].join("\n");
      }
      const clean = latex.trim();
      if (clean) blocks.push({ type: "equation", latex: clean });
      continue;
    }

    // Pipe table ------------------------------------------------------------
    if (trimmed.startsWith("|")) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        tableLines.push(lines[i].trim());
        i++;
      }
      const rows: string[][] = [];
      let align: MarkdownBlock["tableAlign"] = "left";
      for (let idx = 0; idx < tableLines.length; idx++) {
        const rowLine = tableLines[idx];
        if (/^\|[\s:|-]+\|?$/.test(rowLine) && rowLine.includes("-")) {
          const sepCells = rowLine
            .replace(/^\|/, "")
            .replace(/\|$/, "")
            .split("|")
            .map((c) => c.trim());
          const cell = sepCells[0] ?? "";
          if (cell.startsWith(":") && cell.endsWith(":")) align = "center";
          else if (cell.endsWith(":")) align = "right";
          else align = "left";
          continue;
        }
        rows.push(
          rowLine
            .replace(/^\|/, "")
            .replace(/\|$/, "")
            .split("|")
            .map((cell) => stripInlineMarkdown(cell.trim())),
        );
      }
      if (rows.length > 0) blocks.push({ type: "table", tableRows: rows, tableAlign: align });
      continue;
    }

    // Blockquote ------------------------------------------------------------
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      const text = stripInlineMarkdown(quoteLines.join("\n").trim());
      if (text) blocks.push({ type: "quote", text });
      continue;
    }

    // Divider ---------------------------------------------------------------
    if (DIVIDER_LINE.test(trimmed)) {
      blocks.push({ type: "divider" });
      i++;
      continue;
    }

    // Image ----------------------------------------------------------------
    const imageMatch = trimmed.match(IMAGE_LINE);
    if (imageMatch) {
      const [, alt, url] = imageMatch;
      // Only our own asset URLs become image elements (no remote SSRF surface).
      if (url.startsWith("/api/assets/")) {
        blocks.push({ type: "image", imageUrl: url, imageAlt: alt });
      }
      i++;
      continue;
    }

    // Heading ---------------------------------------------------------------
    const headingMatch = line.match(HEADING_LINE);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = stripInlineMarkdown(headingMatch[2].trim());
      if (text) blocks.push({ type: "heading", level, text });
      i++;
      continue;
    }

    // List ------------------------------------------------------------------
    if (LIST_LINE.test(trimmed) || CHECKLIST_LINE.test(trimmed)) {
      const isChecklist = CHECKLIST_LINE.test(trimmed);
      const isOrdered = /^\d+[.)]\s+/.test(trimmed);
      const items: { text: string; checked?: boolean }[] = [];
      while (i < lines.length) {
        const itemLine = lines[i].trim();
        if (!LIST_LINE.test(itemLine) && !CHECKLIST_LINE.test(itemLine)) break;
        if (CHECKLIST_LINE.test(itemLine)) {
          items.push({
            text: stripInlineMarkdown(itemLine.replace(CHECKLIST_LINE, "")),
            checked: /^[-*+]\s+\[[xX]\]/.test(itemLine),
          });
        } else {
          items.push({ text: stripInlineMarkdown(itemLine.replace(LIST_LINE, "")) });
        }
        i++;
      }
      if (items.length > 0) {
        blocks.push({
          type: "list",
          listVariant: isChecklist ? "checklist" : isOrdered ? "ordered" : "bullet",
          listItems: items,
        });
      }
      continue;
    }

    // Paragraph -------------------------------------------------------------
    const paragraphLines: string[] = [line.trim()];
    i++;
    while (i < lines.length && lines[i].trim().length > 0 && !isBlockStarter(lines[i])) {
      paragraphLines.push(lines[i].trim());
      i++;
    }
    const paragraph = stripInlineMarkdown(paragraphLines.join("\n"));
    for (const part of splitLongText(paragraph)) {
      blocks.push({ type: "text", text: part });
    }
  }

  return blocks;
}

function blockToElement(block: MarkdownBlock, pageId: string, zIndex: number): CanvasElement {
  switch (block.type) {
    case "heading": {
      const level = clamp(block.level ?? 2, 1, 6);
      const fontSize = HEADING_FONT_SIZES[level - 1] ?? 18;
      return textElement(block.text ?? "", pageId, zIndex, fontSize);
    }
    case "quote": {
      const lang = hasBangla(block.text ?? "") ? "bn" : "en";
      return makeBase({
        pageId,
        type: "text",
        content: { kind: "text", text: block.text ?? "", lang },
        style: { fontFamily: lang === "bn" ? "serif-bn" : "sans", fontSize: 16 },
        width: 600,
        height: Math.max(64, estimateTextHeight(block.text ?? "", 60)),
        zIndex,
      });
    }
    case "list": {
      const items = block.listItems ?? [];
      const hasBnItems = items.some((item) => hasBangla(item.text));
      const charsPerLine = hasBnItems ? 44 : 54;
      const rowStep = hasBnItems ? 29 : 26;
      const totalLines = items.reduce(
        (sum, item) =>
          sum +
          item.text
            .split("\n")
            .reduce((acc, seg) => acc + Math.max(1, Math.ceil(Math.max(1, seg.length) / charsPerLine)), 0),
        0,
      );
      return makeBase({
        pageId,
        type: "list",
        content: {
          kind: "list",
          variant: block.listVariant ?? "bullet",
          items: items.map((item) => ({
            text: item.text,
            ...(item.checked === undefined ? {} : { checked: item.checked }),
          })),
        },
        width: 600,
        height: Math.max(72, totalLines * rowStep + items.length * 6 + 28),
        zIndex,
      });
    }
    case "table": {
      const rows = block.tableRows ?? [];
      const colCount = Math.max(1, ...rows.map((r) => r.length));
      const colWidth = Math.max(56, Math.floor(680 / colCount) - 18);
      const isBn = hasBangla(rows.flat().join(" "));
      const charsPerLine = Math.max(8, Math.floor(colWidth / (isBn ? 8.5 : 7.0)));
      const rowStep = isBn ? 22 : 19;
      const totalHeight = rows.reduce((sum, row) => {
        const maxLines = Math.max(
          1,
          ...row.map((cell) => Math.max(1, Math.ceil((cell || " ").length / charsPerLine))),
        );
        return sum + maxLines * rowStep + 14;
      }, 16);
      return makeBase({
        pageId,
        type: "table",
        content: { kind: "table", rows, hasHeader: true },
        style: { textAlign: block.tableAlign ?? "left" },
        width: 680,
        height: Math.max(100, totalHeight),
        zIndex,
      });
    }
    case "code": {
      const code = block.code ?? "";
      const codeLines = code.split("\n");
      return makeBase({
        pageId,
        type: "code",
        content: { kind: "code", code, language: block.language || "typescript" },
        style: { fontFamily: "mono" },
        width: 680,
        height: Math.max(96, codeLines.length * 20 + 36),
        zIndex,
      });
    }
    case "equation": {
      return makeBase({
        pageId,
        type: "equation",
        content: { kind: "equation", latex: block.latex ?? "", displayMode: true },
        width: 460,
        height: Math.max(84, Math.min(360, (block.latex ?? "").length * 1.2 + 64)),
        zIndex,
      });
    }
    case "divider": {
      return makeBase({
        pageId,
        type: "divider",
        content: { kind: "divider" },
        width: 640,
        height: 12,
        zIndex,
      });
    }
    case "image": {
      const alt = block.imageAlt || "notebook image";
      return makeBase({
        pageId,
        type: "image",
        content: { kind: "image", assetId: "", url: block.imageUrl ?? "", alt },
        width: 480,
        height: 320,
        zIndex,
      });
    }
    case "text":
    default: {
      if (block.text) return textElement(block.text, pageId, zIndex, 17);
      return makeBase({
        pageId,
        type: "divider",
        content: { kind: "divider" },
        zIndex,
      });
    }
  }
}

/**
 * Markdown → positioned notebook elements.
 *
 * All coordinates come from `placement.ts`; this function only estimates sizes.
 * Zero-size elements are impossible by construction (clamped to 80×24).
 */
export function markdownToElements(params: {
  markdown: string;
  pageId: string;
  existing: CanvasElement[];
  template?: string;
}): { placed: CanvasElement[]; overflowed: CanvasElement[] } {
  const blocks = parseMarkdownBlocks(params.markdown);
  const incoming = markdownBlocksToElements(blocks, {
    pageId: params.pageId,
    existing: params.existing,
  });

  return placeElementsNonOverlapping({
    existing: params.existing,
    incoming,
    template: params.template,
  });
}

/** Conversion without placement — used by the chat "Add to notebook" action. */
export function markdownBlocksToElements(
  blocks: MarkdownBlock[],
  params: { pageId: string; existing: CanvasElement[] },
): CanvasElement[] {
  let zIndex = (params.existing.at(-1)?.zIndex ?? 0) + 1;
  return blocks.map((block) => blockToElement(block, params.pageId, zIndex++));
}

/** Exact raw conversion (no placement) — handy for tests and previews. */
export function markdownToRawElements(markdown: string, pageId: string): CanvasElement[] {
  return markdownBlocksToElements(parseMarkdownBlocks(markdown), {
    pageId,
    existing: [],
  });
}

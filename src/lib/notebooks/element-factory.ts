import type { CanvasElement } from "@/store/use-notebook-doc";
import { placeElementsNonOverlapping } from "@/lib/notebooks/placement";

function estimateTextHeight(text: string, charsPerLine = 65): number {
  const lines = text
    .split("\n")
    .reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / charsPerLine)), 0);
  return Math.max(56, lines * 28 + 24);
}

export function markdownToElements(params: {
  markdown: string;
  pageId: string;
  existing: CanvasElement[];
  template?: string;
}): { placed: CanvasElement[]; overflowed: CanvasElement[] } {
  const lines = params.markdown.split("\n");
  const raw: CanvasElement[] = [];
  let zIndex = (params.existing.at(-1)?.zIndex ?? 0) + 1;

  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trimEnd();

    // Fenced code block
    if (line.startsWith("```")) {
      const lang = line.slice(3).trim() || "typescript";
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      const code = codeLines.join("\n");
      raw.push({
        id: crypto.randomUUID(),
        pageId: params.pageId,
        type: "code",
        x: 56,
        y: 56,
        width: 560,
        height: Math.max(96, codeLines.length * 20 + 36),
        rotation: 0,
        zIndex: zIndex++,
        content: { kind: "code", code, language: lang },
        style: { fontFamily: "mono" },
        createdBy: "agent",
      });
      i++;
      continue;
    }

    // Block equation $$ ... $$
    if (line.startsWith("$$")) {
      let latex = line.slice(2).trim();
      if (!latex.endsWith("$$")) {
        i++;
        while (i < lines.length && !lines[i].trim().endsWith("$$")) {
          latex += "\n" + lines[i];
          i++;
        }
        if (i < lines.length) {
          latex += "\n" + lines[i].replace(/\$\$$/, "");
        }
      } else {
        latex = latex.slice(0, -2).trim();
      }
      raw.push({
        id: crypto.randomUUID(),
        pageId: params.pageId,
        type: "equation",
        x: 56,
        y: 56,
        width: 440,
        height: 84,
        rotation: 0,
        zIndex: zIndex++,
        content: { kind: "equation", latex: latex.trim(), displayMode: true },
        style: {},
        createdBy: "agent",
      });
      i++;
      continue;
    }

    // Markdown table
    if (line.startsWith("|") && i + 1 < lines.length && lines[i + 1].includes("---")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        const rowLine = lines[i].trim();
        if (!/^\|[\s-|:]+\|$/.test(rowLine)) {
          const cells = rowLine
            .slice(1, -1)
            .split("|")
            .map((c) => c.trim());
          rows.push(cells);
        }
        i++;
      }
      if (rows.length > 0) {
        raw.push({
          id: crypto.randomUUID(),
          pageId: params.pageId,
          type: "table",
          x: 56,
          y: 56,
          width: 560,
          height: Math.max(100, rows.length * 36 + 24),
          rotation: 0,
          zIndex: zIndex++,
          content: { kind: "table", rows, hasHeader: true },
          style: {},
          createdBy: "agent",
        });
      }
      continue;
    }

    // Bullet / ordered / checklist
    if (/^([-*]|\d+\.)\s+/.test(line)) {
      const isChecklist = /^[-*]\s+\[[ xX]\]\s+/.test(line);
      const isOrdered = /^\d+\.\s+/.test(line);
      const items: { text: string; checked?: boolean }[] = [];

      while (i < lines.length && /^([-*]|\d+\.)\s+/.test(lines[i].trim())) {
        const l = lines[i].trim();
        if (/^[-*]\s+\[[ xX]\]\s+/.test(l)) {
          items.push({
            checked: /^[-*]\s+\[[xX]\]/.test(l),
            text: l.replace(/^[-*]\s+\[[ xX]\]\s+/, ""),
          });
        } else {
          items.push({
            text: l.replace(/^([-*]|\d+\.)\s+/, ""),
            checked: false,
          });
        }
        i++;
      }

      raw.push({
        id: crypto.randomUUID(),
        pageId: params.pageId,
        type: "list",
        x: 56,
        y: 56,
        width: 560,
        height: Math.max(72, items.length * 30 + 28),
        rotation: 0,
        zIndex: zIndex++,
        content: {
          kind: "list",
          variant: isChecklist ? "checklist" : isOrdered ? "ordered" : "bullet",
          items,
        },
        style: {},
        createdBy: "agent",
      });
      continue;
    }

    // Plain paragraph / heading
    if (line.trim().length > 0) {
      const paraLines: string[] = [line.replace(/^#+\s*/, "")];
      i++;
      while (
        i < lines.length &&
        lines[i].trim().length > 0 &&
        !lines[i].startsWith("```") &&
        !lines[i].startsWith("$$") &&
        !lines[i].startsWith("|") &&
        !/^([-*]|\d+\.)\s+/.test(lines[i].trim())
      ) {
        paraLines.push(lines[i].replace(/^#+\s*/, ""));
        i++;
      }
      const text = paraLines.join("\n");
      const hasBangla = /[\u0980-\u09FF]/.test(text);
      raw.push({
        id: crypto.randomUUID(),
        pageId: params.pageId,
        type: "text",
        x: 56,
        y: 56,
        width: 640,
        height: estimateTextHeight(text),
        rotation: 0,
        zIndex: zIndex++,
        content: { kind: "text", text, lang: hasBangla ? "bn" : "en" },
        style: { fontFamily: hasBangla ? "bn" : "sans", fontSize: 16 },
        createdBy: "agent",
      });
      continue;
    }

    i++;
  }

  return placeElementsNonOverlapping({
    existing: params.existing,
    incoming: raw,
    template: params.template,
  });
}

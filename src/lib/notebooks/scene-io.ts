import { z } from "zod";
import {
  ElementContentSchema,
  ElementStyleSchema,
  ElementTypeSchema,
  type StrokeStyle,
} from "@/lib/notebooks/elements";
import { PAGE_HEIGHT, PAGE_WIDTH } from "@/lib/notebooks/geometry";
import { PAGE_TEMPLATES } from "@/lib/notebooks/templates";
import type { CanvasElement, NotebookPageModel } from "@/store/use-notebook-doc";

export const SCENE_FORMAT = "pl-notebook-scene" as const;
export const SCENE_VERSION = 1 as const;

export const ScenePageSchema = z.object({
  id: z.string().min(1),
  notebookId: z.string().min(1),
  pageNumber: z.number().int().min(1),
  template: z.string().min(1),
  version: z.number().int().min(0).default(0),
});

export const SceneElementSchema = z
  .object({
    id: z.string().min(1),
    pageId: z.string().min(1),
    type: ElementTypeSchema,
    x: z.number().finite(),
    y: z.number().finite(),
    width: z.number().finite().min(0),
    height: z.number().finite().min(0),
    rotation: z.number().finite().default(0),
    zIndex: z.number().finite().default(0),
    content: ElementContentSchema,
    style: ElementStyleSchema.default({}),
    createdBy: z.enum(["user", "agent", "voice", "import"]).default("import"),
  })
  .refine((el) => el.type === el.content.kind, {
    message: "Element type must match content.kind",
    path: ["content", "kind"],
  });

export const PageSceneSchema = z.object({
  format: z.literal(SCENE_FORMAT),
  version: z.literal(SCENE_VERSION),
  exportedAt: z.string().min(1),
  page: ScenePageSchema,
  elements: z.array(SceneElementSchema),
});

export type PageScenePayload = z.infer<typeof PageSceneSchema>;

export type ParseSceneResult =
  | { ok: true; scene: PageScenePayload }
  | { ok: false; error: string };

/**
 * Serializes a notebook page and its elements to a versioned JSON scene string.
 */
export function exportPageSceneJson(
  page: NotebookPageModel,
  elements: readonly CanvasElement[],
): string {
  const ordered = [...elements].sort((a, b) => a.zIndex - b.zIndex);
  const payload: PageScenePayload = {
    format: SCENE_FORMAT,
    version: SCENE_VERSION,
    exportedAt: new Date().toISOString(),
    page: {
      id: page.id,
      notebookId: page.notebookId,
      pageNumber: page.pageNumber,
      template: page.template,
      version: page.version,
    },
    elements: ordered.map((el) => ({
      id: el.id,
      pageId: el.pageId,
      type: el.type,
      x: el.x,
      y: el.y,
      width: el.width,
      height: el.height,
      rotation: el.rotation,
      zIndex: el.zIndex,
      content: el.content,
      style: el.style,
      createdBy: el.createdBy,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Parses and zod-validates a raw JSON scene string.
 */
export function parseSceneJson(raw: string): ParseSceneResult {
  if (typeof raw !== "string" || raw.trim().length === 0) {
    return { ok: false, error: "Scene JSON input is empty" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Malformed JSON";
    return { ok: false, error: `Invalid JSON: ${message}` };
  }

  const result = PageSceneSchema.safeParse(parsed);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    const path = firstIssue?.path.length ? `${firstIssue.path.join(".")}: ` : "";
    return {
      ok: false,
      error: `Invalid scene schema: ${path}${firstIssue?.message ?? "validation failed"}`,
    };
  }

  return { ok: true, scene: result.data };
}

const STICKY_BG_MAP: Record<string, string> = {
  yellow: "#FEF3C7",
  pink: "#FCE7F3",
  blue: "#DBEAFE",
  green: "#DCFCE7",
  purple: "#F3E8FF",
  orange: "#FFEDD5",
};

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function strokeDashAttr(strokeStyle: StrokeStyle | undefined): string {
  if (strokeStyle === "dashed") return ' stroke-dasharray="8 6"';
  if (strokeStyle === "dotted") return ' stroke-dasharray="2 5"';
  return "";
}

function fontFamilyCss(fontFamily: CanvasElement["style"]["fontFamily"]): string {
  switch (fontFamily) {
    case "mono":
      return "ui-monospace, SFMono-Regular, Menlo, monospace";
    case "serif-bn":
      return "Georgia, 'Noto Serif Bengali', serif";
    case "hand-bn":
    case "hand-en":
      return "'Segoe Print', 'Comic Sans MS', cursive";
    case "bn":
      return "'Noto Sans Bengali', system-ui, sans-serif";
    default:
      return "system-ui, -apple-system, 'Noto Sans Bengali', sans-serif";
  }
}

function renderMultilineText(
  text: string,
  x: number,
  y: number,
  fontSize: number,
  color: string,
  fontFamily: string,
  textAlign: "left" | "center" | "right" = "left",
  boxWidth = 0,
): string {
  const lines = text.split("\n");
  const lineHeight = Math.round(fontSize * 1.5);
  const anchor = textAlign === "center" ? "middle" : textAlign === "right" ? "end" : "start";
  const anchorX =
    textAlign === "center" ? x + boxWidth / 2 : textAlign === "right" ? x + boxWidth : x;

  const tspans = lines
    .map(
      (line, index) =>
        `<tspan x="${anchorX}" dy="${index === 0 ? 0 : lineHeight}">${escapeXml(line || " ")}</tspan>`,
    )
    .join("");

  return `<text x="${anchorX}" y="${y + fontSize}" fill="${escapeXml(color)}" font-family="${escapeXml(fontFamily)}" font-size="${fontSize}" text-anchor="${anchor}">${tspans}</text>`;
}

function renderTemplateBackground(templateId: string): string {
  const tpl = PAGE_TEMPLATES.find((t) => t.id === templateId);
  const paperTint = tpl?.paperTint ?? "#FFFFFF";
  const pattern = tpl?.pattern ?? "blank";
  const parts: string[] = [
    `<rect x="0" y="0" width="${PAGE_WIDTH}" height="${PAGE_HEIGHT}" fill="${escapeXml(paperTint)}" />`,
  ];

  if (pattern === "lined") {
    const lines: string[] = [];
    for (let y = 64; y < PAGE_HEIGHT; y += 32) {
      lines.push(`<line x1="0" y1="${y}" x2="${PAGE_WIDTH}" y2="${y}" stroke="#E5E0D5" stroke-width="1" />`);
    }
    parts.push(`<g data-template="lined">${lines.join("")}</g>`);
  } else if (pattern === "grid") {
    const lines: string[] = [];
    for (let x = 32; x < PAGE_WIDTH; x += 32) {
      lines.push(`<line x1="${x}" y1="0" x2="${x}" y2="${PAGE_HEIGHT}" stroke="#E5E7EB" stroke-width="1" />`);
    }
    for (let y = 32; y < PAGE_HEIGHT; y += 32) {
      lines.push(`<line x1="0" y1="${y}" x2="${PAGE_WIDTH}" y2="${y}" stroke="#E5E7EB" stroke-width="1" />`);
    }
    parts.push(`<g data-template="grid">${lines.join("")}</g>`);
  } else if (pattern === "dotted") {
    const dots: string[] = [];
    for (let y = 32; y < PAGE_HEIGHT; y += 32) {
      for (let x = 32; x < PAGE_WIDTH; x += 32) {
        dots.push(`<circle cx="${x}" cy="${y}" r="1" fill="#D1CBC0" />`);
      }
    }
    parts.push(`<g data-template="dotted">${dots.join("")}</g>`);
  }

  return parts.join("\n  ");
}

function renderElementSvg(el: CanvasElement): string {
  const { x, y, width, height, rotation, style, content } = el;
  const strokeColor = style.color ?? "#1B1712";
  const strokeWidth = style.strokeWidth ?? 2;
  const fillColor = style.fillColor ?? style.backgroundColor ?? "none";
  const dashAttr = strokeDashAttr(style.strokeStyle);
  const opacityAttr = style.opacity !== undefined && style.opacity !== 1 ? ` opacity="${style.opacity}"` : "";
  const cx = x + width / 2;
  const cy = y + height / 2;
  const transformAttr = rotation !== 0 ? ` transform="rotate(${rotation} ${cx} ${cy})"` : "";
  const groupOpen = `<g data-element-id="${escapeXml(el.id)}" data-type="${escapeXml(el.type)}"${opacityAttr}${transformAttr}>`;
  const groupClose = "</g>";

  let inner = "";

  switch (content.kind) {
    case "stroke": {
      if (content.points.length === 0) return "";
      const pts = content.points
        .map(([px, py]) => `${(x + px).toFixed(2)},${(y + py).toFixed(2)}`)
        .join(" ");
      inner = `<polyline points="${pts}" fill="none" stroke="${escapeXml(strokeColor)}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round"${dashAttr} />`;
      break;
    }

    case "text": {
      const fontSize = style.fontSize ?? 16;
      const font = fontFamilyCss(style.fontFamily);
      const bg = style.backgroundColor
        ? `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="4" fill="${escapeXml(style.backgroundColor)}" />`
        : "";
      inner = `${bg}${renderMultilineText(content.text, x + 4, y + 4, fontSize, strokeColor, font, style.textAlign ?? "left", Math.max(0, width - 8))}`;
      break;
    }

    case "sticky": {
      const bg = style.backgroundColor ?? STICKY_BG_MAP[style.stickyColor ?? "yellow"] ?? "#FEF3C7";
      const fontSize = style.fontSize ?? 15;
      const font = fontFamilyCss(style.fontFamily);
      inner = `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="8" fill="${escapeXml(bg)}" stroke="#D6C9A5" stroke-width="1" />${renderMultilineText(content.text, x + 12, y + 12, fontSize, strokeColor, font, style.textAlign ?? "left", Math.max(0, width - 24))}`;
      break;
    }

    case "shape": {
      if (content.shape === "rectangle") {
        inner = `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="4" fill="${escapeXml(fillColor)}" stroke="${escapeXml(strokeColor)}" stroke-width="${strokeWidth}"${dashAttr} />`;
      } else if (content.shape === "ellipse") {
        inner = `<ellipse cx="${cx}" cy="${cy}" rx="${width / 2}" ry="${height / 2}" fill="${escapeXml(fillColor)}" stroke="${escapeXml(strokeColor)}" stroke-width="${strokeWidth}"${dashAttr} />`;
      } else if (content.shape === "diamond") {
        const pts = `${cx},${y} ${x + width},${cy} ${cx},${y + height} ${x},${cy}`;
        inner = `<polygon points="${pts}" fill="${escapeXml(fillColor)}" stroke="${escapeXml(strokeColor)}" stroke-width="${strokeWidth}"${dashAttr} />`;
      } else if (content.shape === "line") {
        inner = `<line x1="${x}" y1="${y}" x2="${x + width}" y2="${y + height}" stroke="${escapeXml(strokeColor)}" stroke-width="${strokeWidth}" stroke-linecap="round"${dashAttr} />`;
      } else {
        inner = `<line x1="${x}" y1="${y}" x2="${x + width}" y2="${y + height}" stroke="${escapeXml(strokeColor)}" stroke-width="${strokeWidth}" stroke-linecap="round"${dashAttr} marker-end="url(#scene-arrowhead)" />`;
      }
      if (content.label) {
        inner += `<text x="${cx}" y="${cy + 5}" fill="${escapeXml(strokeColor)}" font-family="${escapeXml(fontFamilyCss(style.fontFamily))}" font-size="${style.fontSize ?? 14}" text-anchor="middle">${escapeXml(content.label)}</text>`;
      }
      break;
    }

    case "divider": {
      const midY = y + height / 2;
      inner = `<line x1="${x}" y1="${midY}" x2="${x + width}" y2="${midY}" stroke="${escapeXml(strokeColor)}" stroke-width="${strokeWidth}"${dashAttr} />`;
      break;
    }

    case "list": {
      const fontSize = style.fontSize ?? 15;
      const font = fontFamilyCss(style.fontFamily);
      const lines = content.items.map((item, idx) => {
        const prefix =
          content.variant === "ordered"
            ? `${idx + 1}. `
            : content.variant === "checklist"
              ? item.checked
                ? "[x] "
                : "[ ] "
              : "• ";
        return `${prefix}${item.text}`;
      });
      inner = renderMultilineText(lines.join("\n"), x + 6, y + 6, fontSize, strokeColor, font);
      break;
    }

    case "code": {
      const fontSize = style.fontSize ?? 13;
      const bg = style.backgroundColor ?? "#1E293B";
      const fg = style.color ?? "#F8FAFC";
      inner = `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="6" fill="${escapeXml(bg)}" />${renderMultilineText(content.code, x + 12, y + 12, fontSize, fg, fontFamilyCss("mono"))}`;
      break;
    }

    case "equation": {
      const fontSize = style.fontSize ?? 16;
      inner = `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="4" fill="${escapeXml(style.backgroundColor ?? "#F8FAFC")}" stroke="#CBD5E1" stroke-width="1" /><text x="${cx}" y="${cy + fontSize / 3}" fill="${escapeXml(strokeColor)}" font-family="Georgia, serif" font-size="${fontSize}" text-anchor="middle">${escapeXml(content.latex)}</text>`;
      break;
    }

    case "table": {
      const rowCount = Math.max(1, content.rows.length);
      const colCount = Math.max(1, ...content.rows.map((r) => r.length));
      const cellW = width / colCount;
      const cellH = height / rowCount;
      const cells: string[] = [];
      content.rows.forEach((row, rIdx) => {
        row.forEach((cell, cIdx) => {
          const rx = x + cIdx * cellW;
          const ry = y + rIdx * cellH;
          const cellBg = content.hasHeader && rIdx === 0 ? "#F1F5F9" : "#FFFFFF";
          cells.push(
            `<rect x="${rx}" y="${ry}" width="${cellW}" height="${cellH}" fill="${cellBg}" stroke="#CBD5E1" stroke-width="1" />` +
              `<text x="${rx + 8}" y="${ry + cellH / 2 + 5}" fill="${escapeXml(strokeColor)}" font-family="${escapeXml(fontFamilyCss(style.fontFamily))}" font-size="${style.fontSize ?? 13}">${escapeXml(cell)}</text>`,
          );
        });
      });
      inner = cells.join("");
      break;
    }

    case "image": {
      inner = `<image x="${x}" y="${y}" width="${width}" height="${height}" href="${escapeXml(content.url)}" preserveAspectRatio="xMidYMid meet" />`;
      break;
    }

    case "link": {
      const label = content.title || content.url;
      inner = `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="6" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1" /><text x="${x + 12}" y="${y + 26}" fill="#2563EB" font-family="${escapeXml(fontFamilyCss("sans"))}" font-size="14" text-decoration="underline">${escapeXml(label)}</text>`;
      break;
    }

    case "file": {
      inner = `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="6" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1" /><text x="${x + 12}" y="${y + 26}" fill="${escapeXml(strokeColor)}" font-family="${escapeXml(fontFamilyCss("sans"))}" font-size="14">${escapeXml(content.fileName)}</text>`;
      break;
    }

    case "diagram": {
      const nodesById = new Map(content.nodes.map((n) => [n.id, n]));
      const parts: string[] = [
        `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="8" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1" />`,
      ];
      for (const edge of content.edges) {
        const from = nodesById.get(edge.from);
        const to = nodesById.get(edge.to);
        if (!from || !to) continue;
        parts.push(
          `<line x1="${x + from.x + from.width / 2}" y1="${y + from.y + from.height / 2}" x2="${x + to.x + to.width / 2}" y2="${y + to.y + to.height / 2}" stroke="${escapeXml(strokeColor)}" stroke-width="1.5" marker-end="url(#scene-arrowhead)" />`,
        );
      }
      for (const node of content.nodes) {
        const nx = x + node.x;
        const ny = y + node.y;
        parts.push(
          `<rect x="${nx}" y="${ny}" width="${node.width}" height="${node.height}" rx="6" fill="${escapeXml(node.color ?? "#F8FAFC")}" stroke="${escapeXml(strokeColor)}" stroke-width="1.5" />` +
            `<text x="${nx + node.width / 2}" y="${ny + node.height / 2 + 5}" fill="${escapeXml(strokeColor)}" font-family="${escapeXml(fontFamilyCss("sans"))}" font-size="13" text-anchor="middle">${escapeXml(node.label)}</text>`,
        );
      }
      inner = parts.join("");
      break;
    }
  }

  return `${groupOpen}${inner}${groupClose}`;
}

/**
 * Renders a notebook page and its elements to a standalone SVG string.
 */
export function exportPageSvg(
  page: NotebookPageModel,
  elements: readonly CanvasElement[],
): string {
  const ordered = [...elements].sort((a, b) => a.zIndex - b.zIndex);
  const renderedElements = ordered.map(renderElementSvg).filter(Boolean).join("\n  ");

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${PAGE_WIDTH}" height="${PAGE_HEIGHT}" viewBox="0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}" data-page-id="${escapeXml(page.id)}" data-template="${escapeXml(page.template)}">`,
    `  <defs>`,
    `    <marker id="scene-arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">`,
    `      <polygon points="0 0, 10 3.5, 0 7" fill="currentColor" />`,
    `    </marker>`,
    `  </defs>`,
    `  ${renderTemplateBackground(page.template)}`,
    renderedElements ? `  ${renderedElements}` : "",
    `</svg>`,
  ]
    .filter(Boolean)
    .join("\n");
}

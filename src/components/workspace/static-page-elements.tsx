"use client";

import { useMemo } from "react";
import { getStroke } from "perfect-freehand";
import { useKatex } from "@/lib/use-katex";
import {
  computeConnectorEndpoints,
  isBoundConnector,
  type ConnectorCurve,
} from "@/lib/notebooks/connectors";
import type { ElementContent, ElementStyle, TextRun } from "@/lib/notebooks/elements";

const STICKY_COLORS = new Set(["yellow", "pink", "blue", "green", "purple", "orange"]);

export const STATIC_FONT_FAMILIES: Record<NonNullable<ElementStyle["fontFamily"]>, string> = {
  sans: "var(--font-sans)",
  bn: "var(--font-bn)",
  "hand-bn": "var(--font-hand-bn)",
  "hand-en": "var(--font-hand-en)",
  "serif-bn": "var(--font-bn)",
  mono: "var(--font-mono)",
};

export function strokeDashArrayFor(
  strokeStyle?: ElementStyle["strokeStyle"],
  strokeWidth = 2,
): string | undefined {
  if (strokeStyle === "dashed") {
    return `${Math.max(6, strokeWidth * 3)} ${Math.max(4, strokeWidth * 2)}`;
  }
  if (strokeStyle === "dotted") {
    return `${Math.max(1.5, strokeWidth)} ${Math.max(4, strokeWidth * 2)}`;
  }
  return undefined;
}

function svgPathFromStroke(stroke: number[][]): string {
  if (!stroke.length) return "";
  const d = stroke.reduce(
    (acc, [x0, y0], i, arr) => {
      const [x1, y1] = arr[(i + 1) % arr.length];
      acc.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
      return acc;
    },
    ["M", ...stroke[0], "Q"] as (string | number)[],
  );
  d.push("Z");
  return d.join(" ");
}

/** Public and print pages resolve relative/asset-id paths without private leaks. */
export function resolveStaticAssetUrl(assetId: string, url: string): string {
  if (url.startsWith("data:")) return url;
  if (url.startsWith("/")) return url;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return assetId ? `/api/assets/${assetId}` : url;
}

function StrokePath({ content, style }: { content: ElementContent; style: ElementStyle }) {
  const path = useMemo(() => {
    if (content.kind !== "stroke" || content.points.length === 0) return "";
    const outline = getStroke(
      content.points.map(([x, y, p]) => [x, y, p ?? 0.5]),
      {
        size: style.strokeWidth ?? 3,
        thinning: style.tool === "highlighter" ? 0 : 0.45,
        smoothing: 0.5,
        streamline: 0.5,
        simulatePressure: true,
      },
    );
    return svgPathFromStroke(outline);
  }, [content, style.strokeWidth, style.tool]);

  if (!path) return null;
  return (
    <svg className="h-full w-full overflow-visible" aria-hidden="true">
      <path
        d={path}
        fill={style.color ?? "var(--canvas-ink)"}
        fillOpacity={style.opacity ?? 1}
        style={style.tool === "highlighter" ? { mixBlendMode: "multiply" } : undefined}
      />
    </svg>
  );
}

function Equation({ latex }: { latex: string }) {
  const katex = useKatex();
  const html = useMemo(() => {
    if (!katex) return "";
    try {
      return katex.renderToString(latex, {
        throwOnError: false,
        displayMode: true,
        trust: false,
        strict: "ignore",
      });
    } catch {
      return "";
    }
  }, [katex, latex]);

  if (!html) {
    return <p className="text-sm text-ink-soft">{latex}</p>;
  }
  return (
    <div
      className="flex h-full w-full items-center justify-center overflow-visible rounded-[var(--radius-md)] border border-line bg-surface p-3 text-ink"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function ShapeBlock({ content, style }: { content: ElementContent; style: ElementStyle }) {
  if (content.kind !== "shape") return null;
  if (isBoundConnector({ content })) return null;
  const stroke = style.color ?? "var(--canvas-ink)";
  const strokeWidth = style.strokeWidth ?? 2;
  const dashArray = strokeDashArrayFor(style.strokeStyle, strokeWidth);
  const fill =
    style.fillColor === "transparent"
      ? "transparent"
      : (style.fillColor ?? "var(--canvas-paper)");
  const fillOpacity = style.fillColor === "transparent" ? 0 : 0.92;
  const label = content.label ?? "";
  return (
    <div
      className="relative h-full w-full"
      style={{ opacity: style.opacity ?? 1 }}
      data-locked={style.locked ? "1" : undefined}
    >
      <svg className="h-full w-full overflow-visible" aria-hidden="true">
        {content.shape === "rectangle" && (
          <rect
            x="1%"
            y="1%"
            width="98%"
            height="98%"
            rx={8}
            fill={fill}
            fillOpacity={fillOpacity}
            stroke={stroke}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
          />
        )}
        {content.shape === "ellipse" && (
          <ellipse
            cx="50%"
            cy="50%"
            rx="48%"
            ry="48%"
            fill={fill}
            fillOpacity={fillOpacity}
            stroke={stroke}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
          />
        )}
        {content.shape === "diamond" && (
          <polygon
            points="50%,2% 98%,50% 50%,98% 2%,50%"
            fill={fill}
            fillOpacity={fillOpacity}
            stroke={stroke}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
            strokeLinejoin="round"
          />
        )}
        {content.shape === "line" && (
          <line
            x1="0"
            y1="50%"
            x2="100%"
            y2="50%"
            stroke={stroke}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
          />
        )}
        {content.shape === "arrow" && (
          <g>
            <line
              x1="0"
              y1="50%"
              x2="94%"
              y2="50%"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeDasharray={dashArray}
            />
            <polygon points="100%,50% 92%,46% 92%,54%" fill={stroke} />
          </g>
        )}
      </svg>
      {label && (
        <div
          lang={/[\u0980-\u09FF]/.test(label) ? "bn" : "en"}
          className="pointer-events-none absolute inset-3 flex items-center justify-center whitespace-pre-wrap text-center leading-relaxed"
          style={{
            fontFamily: /[\u0980-\u09FF]/.test(label) ? "var(--font-bn)" : "var(--font-sans)",
            fontSize: style.fontSize ?? 14,
            color: style.color ?? "var(--canvas-ink)",
          }}
        >
          {label}
        </div>
      )}
    </div>
  );
}

export function renderStaticTextRuns(text: string, runs?: ReadonlyArray<TextRun>) {
  if (!runs || runs.length === 0 || runs.map((r) => r.text).join("") !== text) {
    return text;
  }
  return runs.map((run, idx) => (
    <span
      key={idx}
      style={{
        color: run.color,
        fontSize: run.fontSize,
        fontWeight: run.fontWeight,
        backgroundColor: run.backgroundColor,
      }}
    >
      {run.text}
    </span>
  ));
}

export interface StaticConnectorElement {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  content: ElementContent;
  style: ElementStyle;
}

/** Renders all bound connectors between elements inside a static/preview page. */
export function StaticConnectorsLayer({ elements }: { elements: readonly StaticConnectorElement[] }) {
  const connectors = elements.filter((el) => isBoundConnector(el));
  if (connectors.length === 0) return null;

  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
      style={{ zIndex: 1 }}
      aria-hidden="true"
    >
      {connectors.map((conn) => {
        if (conn.content.kind !== "shape" || !conn.content.fromId || !conn.content.toId) {
          return null;
        }
        const { fromId, toId } = conn.content;
        const fromEl = elements.find((item) => item.id === fromId);
        const toEl = elements.find((item) => item.id === toId);
        if (!fromEl || !toEl) return null;
        const curve: ConnectorCurve = conn.content.curve ?? "curved";
        const geom = computeConnectorEndpoints(fromEl, toEl, {
          fromAnchor: conn.content.fromAnchor ?? "auto",
          toAnchor: conn.content.toAnchor ?? "auto",
          curve,
        });
        const stroke = conn.style.color ?? "var(--canvas-ink)";
        const strokeWidth = conn.style.strokeWidth ?? 2;
        const dashArray = strokeDashArrayFor(conn.style.strokeStyle, strokeWidth);
        return (
          <g key={conn.id} opacity={conn.style.opacity ?? 1}>
            <path
              d={geom.path}
              fill="none"
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeDasharray={dashArray}
              strokeLinecap="round"
            />
            <polygon
              points="0,0 -11,-5 -11,5"
              fill={stroke}
              transform={`translate(${geom.end.x.toFixed(1)}, ${geom.end.y.toFixed(1)}) rotate(${geom.angleDeg.toFixed(1)})`}
            />
            {conn.content.label && (
              <g transform={`translate(${geom.mid.x.toFixed(1)}, ${geom.mid.y.toFixed(1)})`}>
                <rect
                  x={-Math.max(24, conn.content.label.length * 4.2 + 10)}
                  y={-11}
                  width={Math.max(48, conn.content.label.length * 8.4 + 20)}
                  height={22}
                  rx={11}
                  fill="var(--canvas-paper)"
                  stroke="var(--line-strong)"
                  strokeWidth={1}
                />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="11"
                  fontWeight="500"
                  fill="var(--canvas-ink)"
                >
                  {conn.content.label}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export function StaticElementBody({
  content,
  style,
}: {
  content: ElementContent;
  style: ElementStyle;
}) {
  switch (content.kind) {
    case "text": {
      const hasFill = Boolean(style.fillColor && style.fillColor !== "transparent");
      const hasBorder = Boolean(style.strokeStyle && style.strokeStyle !== "solid");
      return (
        <div
          lang={content.lang ?? "bn"}
          data-locked={style.locked ? "1" : undefined}
          className="h-full w-full overflow-visible whitespace-pre-wrap break-words p-1.5 leading-[1.7]"
          style={{
            fontFamily: STATIC_FONT_FAMILIES[style.fontFamily ?? "bn"],
            fontSize: style.fontSize ?? 16,
            color: style.color ?? "var(--canvas-ink)",
            textAlign: style.textAlign ?? "left",
            opacity: style.opacity ?? 1,
            backgroundColor: hasFill ? style.fillColor : undefined,
            borderRadius: hasFill || hasBorder ? "var(--radius-sm)" : undefined,
            border: hasBorder
              ? `1.5px ${style.strokeStyle} ${style.color ?? "var(--line-strong)"}`
              : undefined,
          }}
        >
          {renderStaticTextRuns(content.text, content.runs)}
        </div>
      );
    }

    case "sticky": {
      const color =
        style.stickyColor && STICKY_COLORS.has(style.stickyColor) ? style.stickyColor : "yellow";
      const hasCustomFill = Boolean(style.fillColor && style.fillColor !== "transparent");
      const hasBorder = Boolean(style.strokeStyle && style.strokeStyle !== "solid");
      return (
        <div
          lang={content.lang ?? "bn"}
          data-locked={style.locked ? "1" : undefined}
          className="h-full w-full overflow-visible rounded-[var(--radius-md)] p-3 leading-[1.7] shadow-paper"
          style={{
            backgroundColor: hasCustomFill ? style.fillColor : `var(--sticky-${color})`,
            color: `var(--sticky-${color}-ink)`,
            fontFamily: STATIC_FONT_FAMILIES[style.fontFamily ?? "bn"],
            fontSize: style.fontSize ?? 14,
            opacity: style.opacity ?? 1,
            border: hasBorder
              ? `1.5px ${style.strokeStyle} ${style.color ?? "var(--line-strong)"}`
              : undefined,
          }}
        >
          <div className="whitespace-pre-wrap break-words">
            {renderStaticTextRuns(content.text, content.runs)}
          </div>
        </div>
      );
    }

    case "stroke":
      return <StrokePath content={content} style={style} />;

    case "shape":
      return <ShapeBlock content={content} style={style} />;

    case "image": {
      const src = resolveStaticAssetUrl(content.assetId, content.url);
      return (
        <img
          src={src}
          alt={content.alt ?? "Notebook image"}
          className="h-full w-full rounded-[var(--radius-sm)] object-contain"
        />
      );
    }

    case "file": {
      const href = resolveStaticAssetUrl(content.assetId, content.url);
      return (
        <a
          href={href}
          download={content.fileName}
          className="flex h-full w-full items-center justify-between gap-2 rounded-[var(--radius-md)] border border-line bg-paper px-3 py-2 text-xs text-ink hover:bg-paper-deep"
        >
          <span className="truncate font-medium">{content.fileName}</span>
          <span className="shrink-0 rounded bg-accent-tint px-2 py-0.5 text-[11px] font-semibold text-accent-ink">
            Download
          </span>
        </a>
      );
    }

    case "code":
      return (
        <pre
          className="h-full w-full overflow-auto rounded-[var(--radius-md)] p-3 font-mono text-xs leading-[1.7]"
          style={{ backgroundColor: "var(--ink)", color: "var(--paper)" }}
        >
          <code>{content.code}</code>
        </pre>
      );

    case "equation":
      return <Equation latex={content.latex} />;

    case "table":
      return (
        <div className="h-full w-full overflow-visible rounded-[var(--radius-md)] border border-line bg-surface">
          <table className="w-full border-collapse text-xs">
            <tbody>
              {content.rows.map((row, rIdx) => (
                <tr key={rIdx} className={rIdx === 0 && content.hasHeader ? "bg-paper-deep font-semibold" : ""}>
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="border border-line px-2 py-1.5 text-ink">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

    case "link":
      return (
        <a
          href={content.url}
          target="_blank"
          rel="noreferrer noopener"
          className="flex h-full w-full overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface shadow-sm hover:border-accent"
        >
          {content.thumbnailUrl && (
            <img
              src={content.thumbnailUrl}
              alt=""
              className="h-full w-28 shrink-0 object-cover"
            />
          )}
          <div className="flex min-w-0 flex-1 flex-col justify-center p-2.5">
            <p className="truncate text-xs font-semibold text-ink">{content.title ?? content.url}</p>
            <p className="mt-0.5 truncate text-[11px] text-muted">{content.description ?? content.url}</p>
          </div>
        </a>
      );

    case "list":
      return (
        <div className="h-full w-full overflow-visible rounded-[var(--radius-md)] border border-line bg-surface/90 p-3 text-sm text-ink">
          {content.variant === "ordered" ? (
            <ol className="list-decimal space-y-1.5 pl-5">
              {content.items.map((item, idx) => (
                <li key={idx} className={item.checked ? "text-muted line-through" : undefined}>
                  {item.text}
                </li>
              ))}
            </ol>
          ) : (
            <ul
              className={`space-y-1.5 ${content.variant === "checklist" ? "list-none pl-0" : "list-disc pl-5"}`}
            >
              {content.items.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  {content.variant === "checklist" && (
                    <span
                      aria-hidden="true"
                      className="mt-0.5 inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border border-line-strong text-[11px] text-accent-ink"
                    >
                      {item.checked ? "✓" : ""}
                    </span>
                  )}
                  <span className={item.checked ? "text-muted line-through" : undefined}>{item.text}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      );

    case "divider":
      return (
        <div className="flex h-full w-full items-center px-1">
          <hr
            className="w-full border-t-2 border-line-strong"
            style={style.color ? { borderColor: style.color } : undefined}
          />
        </div>
      );

    case "diagram":
      return (
        <div className="flex h-full w-full flex-col rounded-[var(--radius-md)] border border-ai/40 bg-surface p-3 shadow-sm">
          {content.title && <p className="mb-1 text-xs font-semibold text-ai">{content.title}</p>}
          <svg className="h-full w-full flex-1 overflow-visible" role="img" aria-label={content.title ?? "Diagram"}>
            {content.edges.map((edge, idx) => {
              const from = content.nodes.find((node) => node.id === edge.from);
              const to = content.nodes.find((node) => node.id === edge.to);
              if (!from || !to) return null;
              return (
                <line
                  key={idx}
                  x1={from.x + from.width / 2}
                  y1={from.y + from.height / 2}
                  x2={to.x + to.width / 2}
                  y2={to.y + to.height / 2}
                  stroke="var(--ai)"
                  strokeWidth={1.8}
                />
              );
            })}
            {content.nodes.map((node) => (
              <g key={node.id}>
                <rect
                  x={node.x}
                  y={node.y}
                  width={node.width}
                  height={node.height}
                  rx={8}
                  fill={node.color ?? "var(--ai-tint)"}
                  stroke="var(--ai)"
                  strokeWidth={1.5}
                />
                <text
                  x={node.x + node.width / 2}
                  y={node.y + node.height / 2 + 4}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="600"
                  fill="var(--ink)"
                >
                  {node.label.slice(0, 22)}
                </text>
              </g>
            ))}
          </svg>
        </div>
      );

    default:
      return null;
  }
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useKatex } from "@/lib/use-katex";
import { getStroke } from "perfect-freehand";
import { TemplateRenderer } from "@/components/workspace/template-renderer";
import { PAGE_HEIGHT, PAGE_WIDTH } from "@/lib/notebooks/geometry";
import type { ElementContent, ElementStyle, ElementType } from "@/lib/notebooks/elements";

export interface SharedElement {
  id: string;
  pageId: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
  content: ElementContent;
  style: ElementStyle;
}

export interface SharedPageData {
  id: string;
  pageNumber: number;
  template: string;
}

interface SharedNotebookViewProps {
  pages: SharedPageData[];
  elements: SharedElement[];
}

const STICKY_COLORS = new Set(["yellow", "pink", "blue", "green", "purple", "orange"]);

const FONT_FAMILIES: Record<NonNullable<ElementStyle["fontFamily"]>, string> = {
  sans: "var(--font-sans)",
  bn: "var(--font-bn)",
  "hand-bn": "var(--font-hand-bn)",
  "hand-en": "var(--font-hand-en)",
  "serif-bn": "var(--font-bn)",
  mono: "var(--font-mono)",
};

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

/** Public pages must never require an authenticated asset request. */
function resolveAssetUrl(assetId: string, url: string): string {
  if (url.startsWith("data:")) return url;
  if (url.startsWith("/")) return url; // includes /api/assets/:id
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
      className="flex h-full w-full items-center justify-center overflow-auto rounded-[var(--radius-md)] border border-line bg-surface p-3 text-ink"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function ShapeBlock({ content, style }: { content: ElementContent; style: ElementStyle }) {
  if (content.kind !== "shape") return null;
  const stroke = style.color ?? "var(--canvas-ink)";
  return (
    <svg className="h-full w-full overflow-visible" aria-hidden="true">
      {content.shape === "rectangle" && (
        <rect
          x="1%"
          y="1%"
          width="98%"
          height="98%"
          rx={4}
          fill="none"
          stroke={stroke}
          strokeWidth={style.strokeWidth ?? 2}
        />
      )}
      {content.shape === "ellipse" && (
        <ellipse
          cx="50%"
          cy="50%"
          rx="48%"
          ry="48%"
          fill="none"
          stroke={stroke}
          strokeWidth={style.strokeWidth ?? 2}
        />
      )}
      {content.shape === "line" && (
        <line x1="0" y1="50%" x2="100%" y2="50%" stroke={stroke} strokeWidth={style.strokeWidth ?? 2} />
      )}
      {content.shape === "arrow" && (
        <g>
          <line
            x1="0"
            y1="50%"
            x2="94%"
            y2="50%"
            stroke={stroke}
            strokeWidth={style.strokeWidth ?? 2}
          />
          <polygon points="100%,50% 92%,46% 92%,54%" fill={stroke} />
        </g>
      )}
    </svg>
  );
}

function renderRuns(
  text: string,
  runs?: ReadonlyArray<{
    text: string;
    color?: string;
    fontSize?: number;
    fontWeight?: "normal" | "bold";
    backgroundColor?: string;
  }>,
) {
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

function ElementBody({ content, style }: { content: ElementContent; style: ElementStyle }) {
  switch (content.kind) {
    case "text":
      return (
        <div
          lang={content.lang ?? "bn"}
          className="h-full w-full overflow-hidden whitespace-pre-wrap break-words p-1.5 leading-[1.7]"
          style={{
            fontFamily: FONT_FAMILIES[style.fontFamily ?? "bn"],
            fontSize: style.fontSize ?? 16,
            color: style.color ?? "var(--canvas-ink)",
            textAlign: style.textAlign ?? "left",
            opacity: style.opacity ?? 1,
          }}
        >
          {renderRuns(content.text, content.runs)}
        </div>
      );

    case "sticky": {
      const color = style.stickyColor && STICKY_COLORS.has(style.stickyColor) ? style.stickyColor : "yellow";
      return (
        <div
          lang={content.lang ?? "bn"}
          className="h-full w-full overflow-hidden rounded-[var(--radius-md)] p-3 leading-[1.7] shadow-paper"
          style={{
            backgroundColor: `var(--sticky-${color})`,
            color: `var(--sticky-${color}-ink)`,
            fontFamily: FONT_FAMILIES[style.fontFamily ?? "bn"],
            fontSize: style.fontSize ?? 14,
          }}
        >
          <div className="whitespace-pre-wrap break-words">{renderRuns(content.text, content.runs)}</div>
        </div>
      );
    }

    case "stroke":
      return <StrokePath content={content} style={style} />;

    case "shape":
      return <ShapeBlock content={content} style={style} />;

    case "image": {
      const src = resolveAssetUrl(content.assetId, content.url);
      return (
        <img
          src={src}
          alt={content.alt ?? "Notebook image"}
          loading="lazy"
          className="h-full w-full rounded-[var(--radius-sm)] object-contain"
        />
      );
    }

    case "file": {
      const href = resolveAssetUrl(content.assetId, content.url);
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
        <div className="h-full w-full overflow-auto rounded-[var(--radius-md)] border border-line bg-surface">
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
              loading="lazy"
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
        <div className="h-full w-full overflow-auto rounded-[var(--radius-md)] border border-line bg-surface/90 p-3 text-sm text-ink">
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
      return <hr className="my-auto border-line-strong" />;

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

function PageFrame({
  page,
  elements,
  userZoom,
}: {
  page: SharedPageData;
  elements: SharedElement[];
  userZoom: number | null;
}) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [fitScale, setFitScale] = useState(1);

  useEffect(() => {
    const node = frameRef.current;
    if (!node) return;
    const update = () => {
      const width = node.clientWidth;
      if (width > 0) {
        // Fill full width on mobile; scale comfortably up to 1.25x on wide desktop.
        setFitScale(Math.min(1.25, width / PAGE_WIDTH));
      }
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const scale = userZoom ?? fitScale;
  const scaledW = Math.round(PAGE_WIDTH * scale);
  const scaledH = Math.round(PAGE_HEIGHT * scale);

  return (
    <figure id={`shared-page-${page.pageNumber}`} className="w-full">
      <div ref={frameRef} className="w-full overflow-x-auto">
        <div
          style={{ width: scaledW, height: scaledH }}
          className="relative mx-auto"
        >
          <div
            data-share-page-surface
            style={{
              width: PAGE_WIDTH,
              height: PAGE_HEIGHT,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
            }}
            className="relative overflow-hidden rounded-none border border-line bg-surface shadow-paper sm:rounded-[var(--radius-md)]"
          >
            <TemplateRenderer templateId={page.template} />
            {elements.map((el) => (
              <div
                key={el.id}
                style={{
                  left: el.x,
                  top: el.y,
                  width: el.width,
                  height: el.height,
                  zIndex: el.zIndex,
                  transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                }}
                className="absolute"
              >
                <ElementBody content={el.content} style={el.style} />
              </div>
            ))}
          </div>
        </div>
      </div>
      <figcaption className="mt-2 text-center text-xs text-muted">
        Page {page.pageNumber}
      </figcaption>
    </figure>
  );
}

export function SharedNotebookView({ pages, elements }: SharedNotebookViewProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [userZoom, setUserZoom] = useState<number | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const byPage = useMemo(() => {
    const map = new Map<string, SharedElement[]>();
    for (const page of pages) map.set(page.id, []);
    for (const element of elements) {
      map.get(element.pageId)?.push(element);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.zIndex - b.zIndex);
    }
    return map;
  }, [pages, elements]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  function jumpToPage(num: number) {
    const clamped = Math.max(1, Math.min(pages.length, num));
    setCurrentPage(clamped);
    document
      .getElementById(`shared-page-${clamped}`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function toggleFullscreen() {
    if (!document.fullscreenElement) {
      await rootRef.current?.requestFullscreen?.().catch(() => undefined);
    } else {
      await document.exitFullscreen?.().catch(() => undefined);
    }
  }

  return (
    <div ref={rootRef} className={isFullscreen ? "bg-paper p-3 overflow-auto" : undefined}>
      <div className="sticky top-[68px] z-20 mx-auto mb-5 flex w-fit max-w-[calc(100vw-16px)] flex-wrap items-center justify-center gap-1 rounded-full border border-line bg-surface/95 px-2.5 py-1 text-xs shadow-sm backdrop-blur-md">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setUserZoom((z) => Math.max(0.5, Number(((z ?? 1) - 0.15).toFixed(2))))}
            aria-label="Zoom out"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line text-sm font-medium text-ink-soft hover:bg-paper-deep sm:h-7 sm:w-7"
          >
            −
          </button>
          <button
            type="button"
            onClick={() => setUserZoom(null)}
            title="Click to auto-fit screen width"
            className="tnum inline-flex h-9 items-center rounded-full px-2.5 text-xs font-semibold text-ink hover:bg-paper-deep sm:h-7 sm:px-2"
          >
            {userZoom === null ? "Fit" : `${Math.round(userZoom * 100)}%`}
          </button>
          <button
            type="button"
            onClick={() => setUserZoom((z) => Math.min(1.8, Number(((z ?? 1) + 0.15).toFixed(2))))}
            aria-label="Zoom in"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line text-sm font-medium text-ink-soft hover:bg-paper-deep sm:h-7 sm:w-7"
          >
            +
          </button>
        </div>

        {pages.length > 1 && (
          <>
            <span className="h-4 w-px bg-line" />
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => jumpToPage(currentPage - 1)}
                className="inline-flex h-9 items-center rounded-full px-2.5 text-xs font-medium text-ink-soft hover:bg-paper-deep disabled:opacity-40 sm:h-7 sm:px-2"
              >
                Prev
              </button>
              <span className="tnum text-xs font-medium text-muted">
                {currentPage}/{pages.length}
              </span>
              <button
                type="button"
                disabled={currentPage >= pages.length}
                onClick={() => jumpToPage(currentPage + 1)}
                className="inline-flex h-9 items-center rounded-full px-2.5 text-xs font-medium text-ink-soft hover:bg-paper-deep disabled:opacity-40 sm:h-7 sm:px-2"
              >
                Next
              </button>
            </div>
          </>
        )}

        <span className="h-4 w-px bg-line" />
        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          className="inline-flex h-9 items-center rounded-full px-3 text-xs font-medium text-ink-soft hover:bg-paper-deep sm:h-7 sm:px-2.5"
        >
          {isFullscreen ? "Exit Full" : "Full Screen"}
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="hidden h-7 items-center rounded-full px-2.5 text-xs font-medium text-ink-soft hover:bg-paper-deep sm:inline-flex"
        >
          Print
        </button>
      </div>

      <div className="flex flex-col items-center gap-6 sm:gap-8">
        {pages.map((page) => (
          <PageFrame
            key={page.id}
            page={page}
            elements={byPage.get(page.id) ?? []}
            userZoom={userZoom}
          />
        ))}
      </div>
    </div>
  );
}

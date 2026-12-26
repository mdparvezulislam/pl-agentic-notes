"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { TemplateRenderer } from "@/components/workspace/template-renderer";
import { StaticConnectorsLayer, StaticElementBody } from "@/components/workspace/static-page-elements";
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
            <StaticConnectorsLayer elements={elements} />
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
                <StaticElementBody content={el.content} style={el.style} />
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

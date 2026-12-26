"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { TemplateRenderer } from "@/components/workspace/template-renderer";
import { StaticConnectorsLayer, StaticElementBody } from "@/components/workspace/static-page-elements";
import { PAGE_HEIGHT, PAGE_WIDTH } from "@/lib/notebooks/geometry";
import type { CanvasElement, NotebookPageModel } from "@/store/use-notebook-doc";

interface PrintableNotebookProps {
  pages: NotebookPageModel[];
  elementsByPage: Record<string, CanvasElement[]>;
  lightPaper?: boolean;
}

/**
 * Renders every notebook page as a crisp vector 1:1 A4 sheet (794×1123px) inside
 * `#print-notebook-root` when printing via `window.print()`. Hidden on screen.
 */
export function PrintableNotebook({
  pages,
  elementsByPage,
  lightPaper = true,
}: PrintableNotebookProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    document.body.classList.add("has-print-root");
    return () => {
      document.body.classList.remove("has-print-root");
    };
  }, []);

  if (!mounted || typeof document === "undefined") return null;

  const sortedPages = [...pages].sort((a, b) => a.pageNumber - b.pageNumber);

  return createPortal(
    <div
      id="print-notebook-root"
      aria-hidden="true"
      data-light-paper={lightPaper ? "1" : "0"}
      className="hidden print:block"
    >
      {sortedPages.map((page) => {
        const pageElements = [...(elementsByPage[page.id] ?? [])].sort(
          (a, b) => a.zIndex - b.zIndex,
        );
        return (
          <section
            key={page.id}
            data-print-page-id={page.id}
            style={{
              width: PAGE_WIDTH,
              height: PAGE_HEIGHT,
              backgroundColor: "var(--canvas-paper)",
            }}
            className="print-a4-page canvas-ink relative overflow-hidden"
          >
            <TemplateRenderer templateId={page.template} />
            <StaticConnectorsLayer elements={pageElements} />
            {pageElements.map((el) => (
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
          </section>
        );
      })}
    </div>,
    document.body,
  );
}

import { describe, expect, it } from "vitest";
import { buildPageSummary, getContextualSuggestions } from "@/lib/ai/context";
import { markdownToElements } from "@/lib/notebooks/element-factory";
import { boxesOverlap, findStickyPlacementNextTo } from "@/lib/notebooks/placement";
import { useNotebookDoc, type CanvasElement } from "@/store/use-notebook-doc";

describe("Phase 3 placement, element-factory & AI preview", () => {
  it("places markdown blocks without overlapping existing elements", () => {
    const existing: CanvasElement[] = [
      {
        id: "e1",
        pageId: "p1",
        type: "text",
        x: 56,
        y: 64,
        width: 400,
        height: 120,
        rotation: 0,
        zIndex: 1,
        content: { kind: "text", text: "Existing heading", lang: "en" },
        style: {},
        createdBy: "user",
      },
    ];

    const md = [
      "# সালোকসংশ্লেষণ",
      "- সূর্যালোক প্রয়োজন",
      "- ক্লোরোফিল প্রয়োজন",
      "",
      "```ts",
      "const o2 = true;",
      "```",
    ].join("\n");

    const { placed, overflowed } = markdownToElements({
      markdown: md,
      pageId: "p1",
      existing,
      template: "lined",
    });

    expect(overflowed).toHaveLength(0);
    expect(placed.length).toBeGreaterThanOrEqual(3);
    for (const item of placed) {
      expect(boxesOverlap(existing[0], item)).toBe(false);
    }
  });

  it("places sticky explanation next to target without overlap", () => {
    const target = { x: 60, y: 80, width: 280, height: 100 };
    const pos = findStickyPlacementNextTo(target, [target]);
    expect(pos.x).toBeGreaterThan(target.x + target.width);
  });

  it("generates contextual suggestions and commits preview as one undo step", () => {
    const store = useNotebookDoc.getState();
    store.hydrate({
      notebookId: "nb-3",
      notebookTitle: "AI Test",
      pages: [{ id: "p-1", notebookId: "nb-3", pageNumber: 1, template: "lined", version: 0 }],
      elements: [],
    });

    const emptyChips = getContextualSuggestions([]);
    expect(emptyChips.length).toBeGreaterThanOrEqual(3);

    const previewItems: CanvasElement[] = [
      {
        id: "pv-1",
        pageId: "p-1",
        type: "text",
        x: 56,
        y: 64,
        width: 400,
        height: 80,
        rotation: 0,
        zIndex: 1,
        content: { kind: "text", text: "AI Note 1", lang: "en" },
        style: {},
        createdBy: "agent",
      },
      {
        id: "pv-2",
        pageId: "p-1",
        type: "sticky",
        x: 56,
        y: 160,
        width: 220,
        height: 140,
        rotation: 0,
        zIndex: 2,
        content: { kind: "sticky", text: "AI Sticky 2", lang: "en" },
        style: { stickyColor: "yellow" },
        createdBy: "agent",
      },
    ];

    store.setPreviewElements(previewItems);
    store.commitPreview();

    expect(useNotebookDoc.getState().previewElements).toHaveLength(0);
    expect(useNotebookDoc.getState().elementsByPage["p-1"]).toHaveLength(2);
    expect(buildPageSummary(useNotebookDoc.getState().elementsByPage["p-1"])).toContain("AI Note 1");

    // Single undo removes both preview items
    useNotebookDoc.getState().undo();
    expect(useNotebookDoc.getState().elementsByPage["p-1"]).toHaveLength(0);
  });
});

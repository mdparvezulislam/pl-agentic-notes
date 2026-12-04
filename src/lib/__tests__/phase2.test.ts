import { describe, expect, it } from "vitest";
import { hitTestBox, pointInPolygon } from "@/lib/notebooks/geometry";
import { useNotebookDoc } from "@/store/use-notebook-doc";

describe("Phase 2 geometry & store", () => {
  it("detects points inside lasso polygon and bounding boxes", () => {
    const square = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ];
    expect(pointInPolygon({ x: 50, y: 50 }, square)).toBe(true);
    expect(pointInPolygon({ x: 150, y: 50 }, square)).toBe(false);
    expect(hitTestBox(15, 25, { x: 10, y: 20, width: 40, height: 30 })).toBe(true);
  });

  it("supports undo, redo, copy/paste, and dirty element tracking", () => {
    const store = useNotebookDoc.getState();
    store.hydrate({
      notebookId: "nb-1",
      notebookTitle: "Test NB",
      pages: [{ id: "p-1", notebookId: "nb-1", pageNumber: 1, template: "lined", version: 0 }],
      elements: [],
    });

    store.addElement({
      id: "el-1",
      pageId: "p-1",
      type: "sticky",
      x: 40,
      y: 40,
      width: 200,
      height: 160,
      rotation: 0,
      zIndex: 1,
      content: { kind: "sticky", text: "Test sticky", lang: "en" },
      style: { stickyColor: "yellow" },
      createdBy: "user",
    });

    expect(useNotebookDoc.getState().elementsByPage["p-1"]).toHaveLength(1);
    expect(Object.keys(useNotebookDoc.getState().dirtyUpserts["p-1"] ?? {})).toContain("el-1");

    useNotebookDoc.getState().setSelectedIds(["el-1"]);
    useNotebookDoc.getState().copySelected();
    useNotebookDoc.getState().pasteClipboard();
    expect(useNotebookDoc.getState().elementsByPage["p-1"]).toHaveLength(2);

    useNotebookDoc.getState().undo();
    expect(useNotebookDoc.getState().elementsByPage["p-1"]).toHaveLength(1);

    useNotebookDoc.getState().redo();
    expect(useNotebookDoc.getState().elementsByPage["p-1"]).toHaveLength(2);
  });
});

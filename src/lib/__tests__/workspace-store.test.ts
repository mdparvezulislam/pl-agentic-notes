import { beforeEach, describe, expect, it } from "vitest";
import {
  useNotebookDoc,
  type CanvasElement,
  type NotebookPageModel,
} from "@/store/use-notebook-doc";
import { eraseStrokePoints, toggleListItem } from "@/components/workspace/canvas-utils";
import type { ElementContent } from "@/lib/notebooks/elements";

const PAGE: NotebookPageModel = {
  id: "page-1",
  notebookId: "nb-1",
  pageNumber: 1,
  template: "lined",
  version: 0,
};

function hydrateEmpty() {
  useNotebookDoc.getState().hydrate({
    notebookId: "nb-1",
    notebookTitle: "Regression notebook",
    pages: [PAGE],
    elements: [],
  });
}

function findElement(id: string): CanvasElement | undefined {
  return useNotebookDoc.getState().elementsByPage[PAGE.id]?.find((el) => el.id === id);
}

function baseElement(overrides: Partial<CanvasElement> & { content: ElementContent }): CanvasElement {
  return {
    id: "el-1",
    pageId: PAGE.id,
    type: "stroke",
    x: 0,
    y: 0,
    width: 100,
    height: 40,
    rotation: 0,
    zIndex: 1,
    style: {},
    createdBy: "user",
    ...overrides,
  };
}

describe("notebook doc store regressions", () => {
  beforeEach(() => {
    hydrateEmpty();
  });

  it("pixel-erases a stroke without throwing on Immer state", () => {
    const points: [number, number, number?][] = [
      [0, 0],
      [50, 0],
      [100, 0],
    ];
    useNotebookDoc.getState().addElement(
      baseElement({ id: "stroke-1", content: { kind: "stroke", points } }),
    );

    const remaining = eraseStrokePoints(points, 50, 0, 10);
    expect(() => {
      useNotebookDoc.getState().updateElement(
        "stroke-1",
        { content: { kind: "stroke", points: remaining } },
        true,
      );
    }).not.toThrow();

    const updated = findElement("stroke-1");
    expect(updated?.content.kind).toBe("stroke");
    if (updated?.content.kind === "stroke") {
      expect(updated.content.points).toHaveLength(2);
    }

    // Undo restores the pre-erase stroke (one history step).
    useNotebookDoc.getState().undo();
    const restored = findElement("stroke-1");
    if (restored?.content.kind === "stroke") {
      expect(restored.content.points).toHaveLength(3);
    }
    // Redo applies the erase again.
    useNotebookDoc.getState().redo();
    const redone = findElement("stroke-1");
    if (redone?.content.kind === "stroke") {
      expect(redone.content.points).toHaveLength(2);
    }
  });

  it("toggles checklist items without throwing and tracks dirty state", () => {
    const items = [
      { text: "first", checked: false },
      { text: "second", checked: false },
    ];
    useNotebookDoc.getState().addElement(
      baseElement({
        id: "list-1",
        type: "list",
        content: { kind: "list", variant: "checklist", items },
      }),
    );

    expect(() => {
      useNotebookDoc.getState().updateElement(
        "list-1",
        {
          content: {
            kind: "list",
            variant: "checklist",
            items: toggleListItem(items, 0, true),
          },
        },
        true,
      );
    }).not.toThrow();

    const updated = findElement("list-1");
    expect(updated?.content.kind).toBe("list");
    if (updated?.content.kind === "list") {
      expect(updated.content.items[0].checked).toBe(true);
      expect(updated.content.items[1].checked).toBe(false);
    }
    expect(
      useNotebookDoc.getState().dirtyUpserts[PAGE.id]?.["list-1"],
    ).toBeDefined();

    // The original array must not be mutated by the toggle helper.
    expect(items[0].checked).toBe(false);
  });

  it("keeps default ink readable across theme changes and merges saved settings", () => {
    const store = useNotebookDoc.getState();
    store.syncThemeInk("#1b1712");
    expect(useNotebookDoc.getState().toolSettings.pen.color).toBe("#1b1712");

    useNotebookDoc.getState().hydrateToolSettings({
      pen: { color: "#D98324", strokeWidth: 5 },
      sticky: { color: "pink" },
    });
    expect(useNotebookDoc.getState().toolSettings.pen.color).toBe("#D98324");
    expect(useNotebookDoc.getState().toolSettings.pen.strokeWidth).toBe(5);
    expect(useNotebookDoc.getState().stickyColor).toBe("pink");

    // A theme flip re-inks only colours still using the old default ink.
    useNotebookDoc.getState().syncThemeInk("#f4ede1");
    expect(useNotebookDoc.getState().toolSettings.pen.color).toBe("#D98324");
    expect(useNotebookDoc.getState().toolSettings.shape.color).toBe("#f4ede1");

    expect(() => useNotebookDoc.getState().hydrateToolSettings(null)).not.toThrow();

    // A dark-mode ink saved on another device is re-inked for the light canvas.
    useNotebookDoc.getState().syncThemeInk("#1b1712");
    useNotebookDoc.getState().hydrateToolSettings({ pen: { color: "#f4ede1" } });
    expect(useNotebookDoc.getState().toolSettings.pen.color).toBe("#1b1712");
  });

  it("deleting a page removes its dirty state and cannot wedge autosave", () => {
    useNotebookDoc.getState().addElement(
      baseElement({ id: "stroke-2", content: { kind: "stroke", points: [[0, 0]] } }),
    );
    const secondPage: NotebookPageModel = { ...PAGE, id: "page-2", pageNumber: 2 };
    useNotebookDoc.getState().addPageLocal(secondPage);
    expect(useNotebookDoc.getState().dirtyUpserts[PAGE.id]).toBeDefined();

    useNotebookDoc.getState().removePageLocal(PAGE.id);
    const state = useNotebookDoc.getState();
    expect(state.pages.map((page) => page.id)).toEqual(["page-2"]);
    expect(state.elementsByPage[PAGE.id]).toBeUndefined();
    expect(state.dirtyUpserts[PAGE.id]).toBeUndefined();
    expect(state.dirtyDeletes[PAGE.id]).toBeUndefined();
    expect(state.activePageId).toBe("page-2");
  });
});

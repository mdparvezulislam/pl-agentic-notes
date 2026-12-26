import { beforeEach, describe, expect, it } from "vitest";
import { ElementStyleSchema } from "@/lib/notebooks/elements";
import {
  SCENE_FORMAT,
  SCENE_VERSION,
  exportPageSceneJson,
  exportPageSvg,
  parseSceneJson,
} from "@/lib/notebooks/scene-io";
import {
  useNotebookDoc,
  type CanvasElement,
  type NotebookPageModel,
} from "@/store/use-notebook-doc";

const SAMPLE_PAGE: NotebookPageModel = {
  id: "page-1",
  notebookId: "nb-1",
  pageNumber: 1,
  template: "lined",
  version: 2,
};

function makeEl(overrides: Partial<CanvasElement>): CanvasElement {
  return {
    id: "el-1",
    pageId: SAMPLE_PAGE.id,
    type: "shape",
    x: 40,
    y: 60,
    width: 120,
    height: 80,
    rotation: 0,
    zIndex: 1,
    content: { kind: "shape", shape: "rectangle", label: "Box" },
    style: {
      color: "#1B1712",
      fillColor: "#FEF3C7",
      strokeWidth: 2,
      strokeStyle: "dashed",
      roughness: 1,
      locked: false,
    },
    createdBy: "user",
    ...overrides,
  };
}

describe("ElementStyleSchema extensions", () => {
  it("accepts new optional style properties and remains backward compatible", () => {
    expect(ElementStyleSchema.parse({})).toEqual({});
    expect(
      ElementStyleSchema.parse({
        color: "#1B1712",
        strokeStyle: "dashed",
        fillColor: "#E2E8F0",
        roughness: 1.5,
        locked: true,
      }),
    ).toEqual({
      color: "#1B1712",
      strokeStyle: "dashed",
      fillColor: "#E2E8F0",
      roughness: 1.5,
      locked: true,
    });

    expect(ElementStyleSchema.safeParse({ strokeStyle: "wavy" }).success).toBe(false);
    expect(ElementStyleSchema.safeParse({ roughness: 3 }).success).toBe(false);
    expect(ElementStyleSchema.safeParse({ roughness: -0.1 }).success).toBe(false);
  });
});

describe("scene-io JSON export and parsing", () => {
  it("round-trips a page and elements through exportPageSceneJson and parseSceneJson", () => {
    const elements: CanvasElement[] = [
      makeEl({ id: "el-2", zIndex: 5 }),
      makeEl({
        id: "el-1",
        type: "text",
        zIndex: 1,
        content: { kind: "text", text: "বাংলা নোট", lang: "bn" },
        style: { color: "#1B1712", fontSize: 18, fontFamily: "bn" },
      }),
    ];

    const raw = exportPageSceneJson(SAMPLE_PAGE, elements);
    const parsed = parseSceneJson(raw);

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.scene.format).toBe(SCENE_FORMAT);
    expect(parsed.scene.version).toBe(SCENE_VERSION);
    expect(parsed.scene.page).toEqual(SAMPLE_PAGE);
    expect(parsed.scene.elements.map((e) => e.id)).toEqual(["el-1", "el-2"]);
    expect(parsed.scene.elements[1].style.strokeStyle).toBe("dashed");
    expect(parsed.scene.elements[1].style.fillColor).toBe("#FEF3C7");
    expect(parsed.scene.elements[1].style.roughness).toBe(1);
    expect(parsed.scene.elements[1].style.locked).toBe(false);
  });

  it("rejects empty, malformed, and schema-invalid JSON", () => {
    expect(parseSceneJson("").ok).toBe(false);
    expect(parseSceneJson("{not valid json").ok).toBe(false);
    expect(parseSceneJson(JSON.stringify({ format: "wrong", version: 1 })).ok).toBe(false);

    const mismatched = JSON.stringify({
      format: SCENE_FORMAT,
      version: SCENE_VERSION,
      exportedAt: new Date().toISOString(),
      page: SAMPLE_PAGE,
      elements: [
        {
          id: "bad-1",
          pageId: SAMPLE_PAGE.id,
          type: "text",
          x: 0,
          y: 0,
          width: 100,
          height: 40,
          rotation: 0,
          zIndex: 1,
          content: { kind: "divider" },
          style: {},
          createdBy: "user",
        },
      ],
    });
    const res = parseSceneJson(mismatched);
    expect(res.ok).toBe(false);
  });
});

describe("scene-io SVG export", () => {
  it("generates a clean standalone SVG with escaped text, shapes, strokes, and z-ordering", () => {
    const elements: CanvasElement[] = [
      makeEl({
        id: "top-text",
        type: "text",
        x: 50,
        y: 80,
        width: 240,
        height: 40,
        zIndex: 3,
        content: { kind: "text", text: "A < B & C" },
        style: { color: "#111111", fontSize: 16 },
      }),
      makeEl({
        id: "stroke-1",
        type: "stroke",
        x: 0,
        y: 0,
        width: 100,
        height: 50,
        zIndex: 1,
        content: {
          kind: "stroke",
          points: [
            [10, 10],
            [40, 25],
            [90, 20],
          ],
        },
        style: { color: "#D98324", strokeWidth: 3, strokeStyle: "dotted" },
      }),
      makeEl({
        id: "rect-1",
        zIndex: 2,
        rotation: 15,
      }),
    ];

    const svg = exportPageSvg(SAMPLE_PAGE, elements);
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(svg.endsWith("</svg>")).toBe(true);
    expect(svg).toContain('viewBox="0 0 794 1123"');
    expect(svg).toContain('data-template="lined"');
    expect(svg).toContain("A &lt; B &amp; C");
    expect(svg).toContain('stroke-dasharray="2 5"');
    expect(svg).toContain('stroke-dasharray="8 6"');
    expect(svg).toContain('fill="#FEF3C7"');
    expect(svg).toContain('transform="rotate(15 100 100)"');

    const strokePos = svg.indexOf('data-element-id="stroke-1"');
    const rectPos = svg.indexOf('data-element-id="rect-1"');
    const textPos = svg.indexOf('data-element-id="top-text"');
    expect(strokePos).toBeLessThan(rectPos);
    expect(rectPos).toBeLessThan(textPos);
  });
});

describe("useNotebookDoc canvas-schema actions", () => {
  beforeEach(() => {
    useNotebookDoc.getState().hydrate({
      notebookId: SAMPLE_PAGE.notebookId,
      notebookTitle: "Schema Test",
      pages: [SAMPLE_PAGE],
      elements: [
        makeEl({ id: "a", zIndex: 1, x: 10, y: 10 }),
        makeEl({ id: "b", zIndex: 2, x: 50, y: 50 }),
        makeEl({ id: "c", zIndex: 3, x: 90, y: 90 }),
      ],
    });
  });

  it("toggles gridSnap and zenMode with false defaults", () => {
    expect(useNotebookDoc.getState().gridSnap).toBe(false);
    expect(useNotebookDoc.getState().zenMode).toBe(false);

    useNotebookDoc.getState().toggleGridSnap();
    useNotebookDoc.getState().toggleZenMode();
    expect(useNotebookDoc.getState().gridSnap).toBe(true);
    expect(useNotebookDoc.getState().zenMode).toBe(true);

    useNotebookDoc.getState().toggleGridSnap();
    useNotebookDoc.getState().toggleZenMode();
    expect(useNotebookDoc.getState().gridSnap).toBe(false);
    expect(useNotebookDoc.getState().zenMode).toBe(false);
  });

  it("reorders elements with bringForward and sendBackward and supports undo", () => {
    useNotebookDoc.getState().bringForward("a");
    let list = useNotebookDoc.getState().elementsByPage[SAMPLE_PAGE.id];
    expect(list.find((e) => e.id === "a")?.zIndex).toBe(2);
    expect(list.find((e) => e.id === "b")?.zIndex).toBe(1);

    useNotebookDoc.getState().sendBackward("c");
    list = useNotebookDoc.getState().elementsByPage[SAMPLE_PAGE.id];
    expect(list.find((e) => e.id === "c")?.zIndex).toBe(2);
    expect(list.find((e) => e.id === "a")?.zIndex).toBe(3);

    useNotebookDoc.getState().undo();
    list = useNotebookDoc.getState().elementsByPage[SAMPLE_PAGE.id];
    expect(list.find((e) => e.id === "c")?.zIndex).toBe(3);
  });

  it("toggles lock state and marks dirty", () => {
    useNotebookDoc.getState().toggleLock("a");
    const lockedEl = useNotebookDoc
      .getState()
      .elementsByPage[SAMPLE_PAGE.id].find((e) => e.id === "a");
    expect(lockedEl?.style.locked).toBe(true);
    expect(useNotebookDoc.getState().dirtyUpserts[SAMPLE_PAGE.id]?.a).toBeDefined();

    useNotebookDoc.getState().toggleLock("a");
    const unlockedEl = useNotebookDoc
      .getState()
      .elementsByPage[SAMPLE_PAGE.id].find((e) => e.id === "a");
    expect(unlockedEl?.style.locked).toBe(false);
  });

  it("duplicates selected elements with offset and selects the new copies", () => {
    useNotebookDoc.getState().setSelectedIds(["a", "b"]);
    useNotebookDoc.getState().duplicateSelected();

    const state = useNotebookDoc.getState();
    const list = state.elementsByPage[SAMPLE_PAGE.id];
    expect(list).toHaveLength(5);
    expect(state.selectedIds).toHaveLength(2);
    expect(state.selectedIds).not.toContain("a");
    expect(state.selectedIds).not.toContain("b");

    const copies = list.filter((e) => state.selectedIds.includes(e.id));
    expect(copies.map((c) => c.x).sort((m, n) => m - n)).toEqual([34, 74]);
  });

  it("updates multiple elements in one batch with a single undo step", () => {
    useNotebookDoc.getState().updateElementsBatch(
      [
        { id: "a", patch: { x: 100, y: 120 } },
        { id: "b", patch: { x: 200, y: 220 } },
      ],
      true,
    );

    let list = useNotebookDoc.getState().elementsByPage[SAMPLE_PAGE.id];
    expect(list.find((e) => e.id === "a")?.x).toBe(100);
    expect(list.find((e) => e.id === "b")?.x).toBe(200);

    useNotebookDoc.getState().undo();
    list = useNotebookDoc.getState().elementsByPage[SAMPLE_PAGE.id];
    expect(list.find((e) => e.id === "a")?.x).toBe(10);
    expect(list.find((e) => e.id === "b")?.x).toBe(50);
  });
});

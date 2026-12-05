import { describe, expect, it } from "vitest";
import { ElementContentSchema, ElementStyleSchema } from "@/lib/notebooks/elements";
import { PAGE_HEIGHT, PAGE_WIDTH } from "@/lib/notebooks/geometry";
import {
  INSERT_LAYOUT_PRESETS,
  buildInsertLayoutElements,
  findNextSpaceY,
  positionLayoutInPageSpace,
} from "@/lib/notebooks/insert-layouts";

describe("insert-layouts", () => {
  it("builds valid, non-overflowing elements for every preset", () => {
    expect(INSERT_LAYOUT_PRESETS.length).toBeGreaterThanOrEqual(20);

    for (const preset of INSERT_LAYOUT_PRESETS) {
      const elements = buildInsertLayoutElements(preset.id, "page-1", 1);
      expect(elements.length).toBeGreaterThan(0);

      for (const el of elements) {
        expect(el.pageId).toBe("page-1");
        expect(el.x).toBeGreaterThanOrEqual(0);
        expect(el.y).toBeGreaterThanOrEqual(0);
        expect(el.x + el.width).toBeLessThanOrEqual(PAGE_WIDTH);
        expect(el.y + el.height).toBeLessThanOrEqual(PAGE_HEIGHT);
        expect(() => ElementContentSchema.parse(el.content)).not.toThrow();
        expect(() => ElementStyleSchema.parse(el.style)).not.toThrow();
      }
    }
  });

  it("places a layout in the next open vertical space below existing elements", () => {
    const existing = [{ y: 64, height: 140 }]; // ends at 204
    expect(findNextSpaceY(existing)).toBe(228);

    const layout = buildInsertLayoutElements("mind_map", "page-1", 2);
    const { placed, needsNewPage } = positionLayoutInPageSpace(layout, existing);

    expect(needsNewPage).toBe(false);
    expect(Math.min(...placed.map((e) => e.y))).toBe(228);
  });

  it("requests a new page when remaining vertical space is too small", () => {
    const existing = [{ y: 64, height: 820 }]; // ends at 884
    const layout = buildInsertLayoutElements("cornell_notes", "page-1", 2);
    const { needsNewPage } = positionLayoutInPageSpace(layout, existing);

    expect(needsNewPage).toBe(true);
  });
});

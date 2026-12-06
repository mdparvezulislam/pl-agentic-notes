import { describe, expect, it } from "vitest";
import {
  boxesOverlap,
  deduplicateCanvasElements,
  getFreeStartY,
  placeElementsNonOverlapping,
} from "@/lib/notebooks/placement";
import { PAGE_HEIGHT, PAGE_WIDTH } from "@/lib/notebooks/geometry";
import type { CanvasElement } from "@/store/use-notebook-doc";

function textElement(id: string, y: number, height: number): CanvasElement {
  return {
    id,
    pageId: "p",
    type: "text",
    x: 56,
    y,
    width: 640,
    height,
    rotation: 0,
    zIndex: 1,
    content: { kind: "text", text: id, lang: "en" },
    style: {},
    createdBy: "agent",
  };
}

describe("agent placement engine", () => {
  it("stacks incoming elements below existing content without overlap", () => {
    const existing = [textElement("a", 56, 200)];
    const incoming = [textElement("b", 56, 150), textElement("c", 56, 150)];

    const { placed, overflowed } = placeElementsNonOverlapping({ existing, incoming });

    expect(overflowed).toHaveLength(0);
    expect(placed).toHaveLength(2);
    for (const element of placed) {
      for (const occupied of [...existing, ...placed.filter((other) => other.id !== element.id)]) {
        expect(boxesOverlap(element, occupied)).toBe(false);
      }
    }
    expect(placed[0].y).toBeGreaterThanOrEqual(256);
  });

  it("reports overflow instead of dropping content off the page", () => {
    const tall: CanvasElement[] = Array.from({ length: 20 }, (_, index) =>
      textElement(`tall-${index}`, 56 + index * 500, 500),
    );
    const { placed, overflowed } = placeElementsNonOverlapping({
      existing: tall,
      incoming: [textElement("new", 56, 300)],
    });

    expect(placed).toHaveLength(0);
    expect(overflowed).toHaveLength(1);
  });

  it("never exceeds the page bounds", () => {
    const { placed } = placeElementsNonOverlapping({
      existing: [],
      incoming: [textElement("edge", 56, PAGE_HEIGHT - 80)],
    });
    if (placed.length > 0) {
      expect(placed[0].x + placed[0].width).toBeLessThanOrEqual(PAGE_WIDTH);
      expect(placed[0].y + placed[0].height).toBeLessThanOrEqual(PAGE_HEIGHT);
    }
  });

  it("returns the first free Y after the lowest element", () => {
    const existing = [
      { x: 56, y: 64, width: 200, height: 100 },
      { x: 56, y: 300, width: 200, height: 200 },
    ];
    const freeY = getFreeStartY(existing);
    expect(freeY).toBeGreaterThanOrEqual(500);
  });

  it("deduplicates matching blocks against existing elements and within the incoming batch", () => {
    const existing: CanvasElement[] = [
      {
        ...textElement("Summary   Note", 56, 80),
        content: { kind: "text", text: "Summary   Note", lang: "en" },
      },
    ];
    const incoming: CanvasElement[] = [
      {
        ...textElement("dup-existing", 56, 80),
        content: { kind: "text", text: "  summary note ", lang: "en" },
      },
      {
        ...textElement("first-unique", 56, 80),
        content: { kind: "text", text: "Key Findings", lang: "en" },
      },
      {
        ...textElement("dup-in-batch", 56, 80),
        content: { kind: "text", text: "key  findings", lang: "en" },
      },
      {
        ...textElement("divider-a", 56, 12),
        type: "divider",
        content: { kind: "divider" },
      },
    ];

    const filtered = deduplicateCanvasElements(incoming, existing);
    expect(filtered.map((item) => item.id)).toEqual(["first-unique", "divider-a"]);
  });
});

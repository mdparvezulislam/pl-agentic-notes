import { describe, expect, it } from "vitest";
import {
  clampZoom,
  computeFitZoom,
  detectVideoProvider,
  eraseStrokePoints,
  isDirectImageUrl,
  isElementContentEmpty,
  normalizeDragRect,
  stepZoom,
  strokeBounds,
  strokeHitByEraser,
  toggleListItem,
  vimeoEmbedUrl,
  youtubeEmbedUrl,
  ZOOM_MAX,
  ZOOM_MIN,
} from "@/components/workspace/canvas-utils";

describe("zoom helpers", () => {
  it("clamps zoom to 25–400%", () => {
    expect(clampZoom(0.1)).toBe(ZOOM_MIN);
    expect(clampZoom(9)).toBe(ZOOM_MAX);
    expect(clampZoom(1.5)).toBe(1.5);
    expect(clampZoom(Number.NaN)).toBe(1);
  });

  it("steps zoom without leaving the range", () => {
    expect(stepZoom(1, 1)).toBeCloseTo(1.1);
    expect(stepZoom(0.25, -1)).toBe(0.25);
    expect(stepZoom(4, 1)).toBe(4);
  });

  it("computes responsive fit zoom for mobile, desktop, and ultrawide screens", () => {
    expect(computeFitZoom(355, 794)).toBe(0.45);
    expect(computeFitZoom(1152, 794)).toBe(1.45);
    expect(computeFitZoom(1632, 794)).toBe(1.9);
    expect(computeFitZoom(100, 794)).toBe(0.35);
    expect(computeFitZoom(0, 794)).toBe(1);
  });
});

describe("drag + stroke geometry", () => {
  it("normalises a backwards drag into a positive rect", () => {
    expect(normalizeDragRect(100, 80, 40, 20, 8, 8)).toEqual({
      x: 40,
      y: 20,
      width: 60,
      height: 60,
    });
  });

  it("computes stroke bounds with a minimum frame", () => {
    const bounds = strokeBounds([
      [10, 20],
      [30, 50],
      [15, 5],
    ]);
    expect(bounds).toEqual({ x: 10, y: 5, width: 20, height: 45 });
    expect(strokeBounds([])).toEqual({ x: 0, y: 0, width: 8, height: 8 });
  });
});

describe("pixel eraser (regression: no structuredClone on Immer drafts)", () => {
  const points: [number, number, number?][] = [
    [0, 0],
    [50, 0],
    [100, 0],
  ];

  it("removes only points inside the eraser radius", () => {
    const remaining = eraseStrokePoints(points, 50, 0, 10);
    expect(remaining).toEqual([
      [0, 0],
      [100, 0],
    ]);
    // The original array must never be mutated (Immer drafts are frozen).
    expect(points).toHaveLength(3);
  });

  it("reports a hit only when a point is within radius + tolerance", () => {
    expect(strokeHitByEraser(points, 50, 0, 10)).toBe(true);
    expect(strokeHitByEraser(points, 50, 200, 10)).toBe(false);
  });
});

describe("checklist toggle", () => {
  const items = [
    { text: "first", checked: false },
    { text: "second", checked: false },
  ];

  it("returns brand-new item objects and never mutates the source", () => {
    const next = toggleListItem(items, 1, true);
    expect(next[1]).toEqual({ text: "second", checked: true });
    expect(next[1]).not.toBe(items[1]);
    expect(items[1].checked).toBe(false);
  });

  it("is a safe no-op for out-of-range indexes", () => {
    const next = toggleListItem(items, 9, true);
    expect(next).toEqual(items);
    expect(next[0]).not.toBe(items[0]);
  });
});

describe("link + video helpers", () => {
  it("detects providers from every common URL shape", () => {
    expect(detectVideoProvider("https://youtu.be/dQw4w9WgXcQ")).toBe("youtube");
    expect(detectVideoProvider("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("youtube");
    expect(detectVideoProvider("https://vimeo.com/123456789")).toBe("vimeo");
    expect(detectVideoProvider("https://example.com/post")).toBeNull();
    expect(detectVideoProvider("not a url")).toBeNull();
  });

  it("builds privacy-friendly embeds", () => {
    expect(youtubeEmbedUrl("https://youtu.be/dQw4w9WgXcQ")).toBe(
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0",
    );
    expect(youtubeEmbedUrl("https://example.com/video")).toBeNull();
    expect(vimeoEmbedUrl("https://vimeo.com/123456789")).toBe(
      "https://player.vimeo.com/video/123456789?autoplay=1",
    );
  });

  it("recognises direct image URLs", () => {
    expect(isDirectImageUrl("https://cdn.example.com/a.webp?x=1")).toBe(true);
    expect(isDirectImageUrl("https://example.com/page")).toBe(false);
    expect(isDirectImageUrl("nope")).toBe(false);
  });
});

describe("empty block detection", () => {
  it("flags empty blocks so Escape can remove them", () => {
    expect(isElementContentEmpty({ kind: "text", text: "   " })).toBe(true);
    expect(isElementContentEmpty({ kind: "text", text: "hello" })).toBe(false);
    expect(isElementContentEmpty({ kind: "sticky", text: "" })).toBe(true);
    expect(isElementContentEmpty({ kind: "equation", latex: " ", displayMode: true })).toBe(true);
    expect(
      isElementContentEmpty({
        kind: "table",
        hasHeader: true,
        rows: [["", ""]],
      }),
    ).toBe(true);
    expect(
      isElementContentEmpty({
        kind: "list",
        variant: "checklist",
        items: [{ text: "", checked: false }],
      }),
    ).toBe(true);
    expect(isElementContentEmpty({ kind: "shape", shape: "rectangle" })).toBe(false);
  });
});

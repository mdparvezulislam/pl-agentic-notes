import { describe, expect, it } from "vitest";
import {
  recognizeDrawnStroke,
  smoothHandwritingPoints,
} from "@/lib/notebooks/shape-recognizer";
import type { StrokePoint } from "@/components/workspace/canvas-utils";

describe("draw-to-shape recognizer & handwriting smoother", () => {
  it("recognizes a hand-drawn circle and snaps near-circles to a perfect circle", () => {
    const pts: StrokePoint[] = [];
    for (let i = 0; i <= 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      pts.push([200 + Math.cos(a) * 60, 200 + Math.sin(a) * 56, 0.5]);
    }
    const res = recognizeDrawnStroke(pts);
    expect(res.kind).toBe("shape");
    if (res.kind === "shape") {
      expect(res.shape).toBe("ellipse");
      expect(res.width).toBe(res.height);
    }
  });

  it("recognizes slightly open and overlapping (2.15*PI) hand-drawn circles", () => {
    const openCircle: StrokePoint[] = [];
    for (let i = 0; i <= 30; i++) {
      const a = (i / 36) * Math.PI * 2;
      openCircle.push([200 + Math.cos(a) * 58, 200 + Math.sin(a) * 55, 0.5]);
    }
    expect(recognizeDrawnStroke(openCircle).kind).toBe("shape");

    const overlappingCircle: StrokePoint[] = [];
    for (let i = 0; i <= 42; i++) {
      const a = (i / 36) * Math.PI * 2.15;
      overlappingCircle.push([200 + Math.cos(a) * 58, 200 + Math.sin(a) * 60, 0.5]);
    }
    expect(recognizeDrawnStroke(overlappingCircle).kind).toBe("shape");
  });

  it("recognizes a hand-drawn rectangle", () => {
    const pts: StrokePoint[] = [];
    for (let i = 0; i <= 10; i++) pts.push([100 + i * 16, 100, 0.5]);
    for (let i = 1; i <= 10; i++) pts.push([260, 100 + i * 10, 0.5]);
    for (let i = 1; i <= 10; i++) pts.push([260 - i * 16, 200, 0.5]);
    for (let i = 1; i <= 10; i++) pts.push([100, 200 - i * 10, 0.5]);

    const res = recognizeDrawnStroke(pts);
    expect(res.kind).toBe("shape");
    if (res.kind === "shape") {
      expect(res.shape).toBe("rectangle");
    }
  });

  it("recognizes a hand-drawn diamond", () => {
    const pts: StrokePoint[] = [];
    for (let i = 0; i <= 10; i++) pts.push([200 + i * 6, 100 + i * 6, 0.5]);
    for (let i = 1; i <= 10; i++) pts.push([260 - i * 6, 160 + i * 6, 0.5]);
    for (let i = 1; i <= 10; i++) pts.push([200 - i * 6, 220 - i * 6, 0.5]);
    for (let i = 1; i <= 10; i++) pts.push([140 + i * 6, 160 - i * 6, 0.5]);

    const res = recognizeDrawnStroke(pts);
    expect(res.kind).toBe("shape");
    if (res.kind === "shape") {
      expect(res.shape).toBe("diamond");
    }
  });

  it("recognizes a straight line stroke", () => {
    const pts: StrokePoint[] = [];
    for (let i = 0; i <= 12; i++) pts.push([50 + i * 14, 100 + i * 2, 0.5]);
    const res = recognizeDrawnStroke(pts);
    expect(res.kind).toBe("shape");
    if (res.kind === "shape") {
      expect(res.shape).toBe("line");
    }
  });

  it("keeps small Bangla/English handwriting strokes as smoothed freehand ink", () => {
    // Small 'S'-like cursive letter stroke
    const letter: StrokePoint[] = [
      [110, 100, 0.5],
      [102, 104, 0.5],
      [104, 112, 0.5],
      [112, 116, 0.5],
      [108, 124, 0.5],
      [100, 126, 0.5],
    ];
    const res = recognizeDrawnStroke(letter);
    expect(res.kind).toBe("handwriting");
    const smoothed = smoothHandwritingPoints(letter);
    expect(smoothed.length).toBeGreaterThanOrEqual(letter.length);
  });
});

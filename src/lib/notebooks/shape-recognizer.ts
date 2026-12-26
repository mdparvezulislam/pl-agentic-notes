import type { StrokePoint } from "@/components/workspace/canvas-utils";
import type { ShapeKind } from "@/store/use-notebook-doc";

export type RecognizedShape =
  | {
      kind: "shape";
      shape: ShapeKind;
      x: number;
      y: number;
      width: number;
      height: number;
      start: { x: number; y: number };
      end: { x: number; y: number };
    }
  | {
      kind: "handwriting";
      smoothedPoints: StrokePoint[];
    };

/**
 * Chaikin corner-cutting smoothing for natural Bangla & English handwriting.
 * Keeps glyph corners crisp while eliminating raw mouse/touch jitter.
 */
export function smoothHandwritingPoints(points: readonly StrokePoint[]): StrokePoint[] {
  if (points.length < 4) return points.map((p) => [p[0], p[1], p[2]]);

  // Subsample tiny noisy micro-movements (< 1.5px) first.
  const filtered: StrokePoint[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const prev = filtered[filtered.length - 1];
    const curr = points[i];
    if (Math.hypot(curr[0] - prev[0], curr[1] - prev[1]) >= 1.5 || i === points.length - 1) {
      filtered.push(curr);
    }
  }
  if (filtered.length < 4) return filtered;

  // One Chaikin smoothing pass preserves sharp Bangla matra/hooks while removing jitter.
  const out: StrokePoint[] = [filtered[0]];
  for (let i = 0; i < filtered.length - 1; i++) {
    const [x0, y0, p0 = 0.5] = filtered[i];
    const [x1, y1, p1 = 0.5] = filtered[i + 1];
    out.push([
      Number((0.75 * x0 + 0.25 * x1).toFixed(2)),
      Number((0.75 * y0 + 0.25 * y1).toFixed(2)),
      Number((0.75 * p0 + 0.25 * p1).toFixed(3)),
    ]);
    out.push([
      Number((0.25 * x0 + 0.75 * x1).toFixed(2)),
      Number((0.25 * y0 + 0.75 * y1).toFixed(2)),
      Number((0.25 * p0 + 0.75 * p1).toFixed(3)),
    ]);
  }
  out.push(filtered[filtered.length - 1]);
  return out;
}

/**
 * Recognizes geometric shapes drawn freehand (circle/ellipse, rectangle, diamond,
 * straight line) while leaving Bangla/English handwriting strokes untouched and
 * smoothed. Deterministic, zero-dependency, < 0.2ms per stroke.
 */
export function recognizeDrawnStroke(points: readonly StrokePoint[]): RecognizedShape {
  if (points.length < 5) {
    return { kind: "handwriting", smoothedPoints: smoothHandwritingPoints(points) };
  }

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let pathLength = 0;

  for (let i = 0; i < points.length; i++) {
    const [x, y] = points[i];
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (i > 0) {
      pathLength += Math.hypot(x - points[i - 1][0], y - points[i - 1][1]);
    }
  }

  const width = maxX - minX;
  const height = maxY - minY;
  const diag = Math.hypot(width, height);
  if (diag < 28 || pathLength < 36) {
    // Small strokes are almost always handwriting letters/dots/matras (e.g. a, b, অ, আ).
    return { kind: "handwriting", smoothedPoints: smoothHandwritingPoints(points) };
  }

  const start = points[0];
  const end = points[points.length - 1];
  const endDist = Math.hypot(end[0] - start[0], end[1] - start[1]);

  // 1. Straight line check (open stroke with very high straightness ratio).
  if (endDist > 42 && endDist / pathLength >= 0.93) {
    return {
      kind: "shape",
      shape: "line",
      x: minX,
      y: minY,
      width: Math.max(16, width),
      height: Math.max(16, height),
      start: { x: start[0], y: start[1] },
      end: { x: end[0], y: end[1] },
    };
  }

  // 2. Closed-loop check (circle/ellipse, rectangle, or diamond).
  // Handles slightly open loops AND overlapping loops (e.g. drawing 1.15x around a circle).
  const firstQuarterEnd = Math.max(1, Math.floor(points.length * 0.25));
  let minLoopGap = endDist;
  for (let i = 0; i < firstQuarterEnd; i++) {
    const d = Math.hypot(end[0] - points[i][0], end[1] - points[i][1]);
    if (d < minLoopGap) minLoopGap = d;
  }
  const isClosed =
    minLoopGap <= Math.max(48, diag * 0.42) && width >= 28 && height >= 28;
  if (!isClosed) {
    return { kind: "handwriting", smoothedPoints: smoothHandwritingPoints(points) };
  }

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const rx = Math.max(1, width / 2);
  const ry = Math.max(1, height / 2);

  // Measure how closely every point lies on:
  // - Ellipse boundary: ((x-cx)/rx)^2 + ((y-cy)/ry)^2 ≈ 1
  // - Diamond boundary: |x-cx|/rx + |y-cy|/ry ≈ 1
  // - Rectangle boundary: max(|x-cx|/rx, |y-cy|/ry) ≈ 1
  let ellipseErr = 0;
  let diamondErr = 0;
  let rectErr = 0;

  for (const [x, y] of points) {
    const nx = Math.abs(x - cx) / rx;
    const ny = Math.abs(y - cy) / ry;
    ellipseErr += Math.abs(Math.hypot(nx, ny) - 1);
    diamondErr += Math.abs(nx + ny - 1);
    rectErr += Math.abs(Math.max(nx, ny) - 1);
  }

  const n = points.length;
  ellipseErr /= n;
  diamondErr /= n;
  rectErr /= n;

  // Ensure the stroke actually wraps around the center (covers all 4 quadrants),
  // preventing open letters like 'o' with tails or 'ক' from false-snapping.
  let quadrants = 0;
  for (const [x, y] of points) {
    if (x >= cx && y < cy) quadrants |= 1;
    else if (x >= cx && y >= cy) quadrants |= 2;
    else if (x < cx && y >= cy) quadrants |= 4;
    else quadrants |= 8;
  }
  const quadCount =
    (quadrants & 1 ? 1 : 0) +
    (quadrants & 2 ? 1 : 0) +
    (quadrants & 4 ? 1 : 0) +
    (quadrants & 8 ? 1 : 0);

  if (quadCount < 4) {
    return { kind: "handwriting", smoothedPoints: smoothHandwritingPoints(points) };
  }

  const bestErr = Math.min(ellipseErr, diamondErr, rectErr);
  if (bestErr > 0.28) {
    return { kind: "handwriting", smoothedPoints: smoothHandwritingPoints(points) };
  }

  let shape: ShapeKind = "ellipse";
  let finalW = width;
  let finalH = height;
  let finalX = minX;
  let finalY = minY;

  if (bestErr === ellipseErr) {
    shape = "ellipse";
    // Snap near-circles into a crisp perfect circle!
    const ratio = width / height;
    if (ratio >= 0.82 && ratio <= 1.22) {
      const size = Math.round((width + height) / 2);
      finalX = Math.round(cx - size / 2);
      finalY = Math.round(cy - size / 2);
      finalW = size;
      finalH = size;
    }
  } else if (bestErr === diamondErr) {
    shape = "diamond";
  } else {
    shape = "rectangle";
  }

  return {
    kind: "shape",
    shape,
    x: Math.round(finalX),
    y: Math.round(finalY),
    width: Math.max(24, Math.round(finalW)),
    height: Math.max(24, Math.round(finalH)),
    start: { x: start[0], y: start[1] },
    end: { x: end[0], y: end[1] },
  };
}

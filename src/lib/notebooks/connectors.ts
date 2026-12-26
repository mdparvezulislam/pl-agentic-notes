import { PAGE_HEIGHT, PAGE_WIDTH, type Point2D } from "@/lib/notebooks/geometry";

export type ConnectorAnchor = "top" | "right" | "bottom" | "left";
export type ConnectorAnchorSetting = ConnectorAnchor | "auto";
export type ConnectorCurve = "straight" | "curved" | "elbow";

export interface BoxRect {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ConnectorEndpoints {
  fromAnchor: ConnectorAnchor;
  toAnchor: ConnectorAnchor;
  start: Point2D;
  end: Point2D;
  mid: Point2D;
  path: string;
  angleDeg: number;
  startAngleDeg: number;
}

const ALL_ANCHORS: readonly ConnectorAnchor[] = ["top", "right", "bottom", "left"];

const ANCHOR_NORMAL: Record<ConnectorAnchor, Point2D> = {
  top: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  bottom: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
};

/** Returns the exact pixel coordinate of a named side port on a box. */
export function getAnchorPoint(box: Pick<BoxRect, "x" | "y" | "width" | "height">, anchor: ConnectorAnchor): Point2D {
  switch (anchor) {
    case "top":
      return { x: box.x + box.width / 2, y: box.y };
    case "right":
      return { x: box.x + box.width, y: box.y + box.height / 2 };
    case "bottom":
      return { x: box.x + box.width / 2, y: box.y + box.height };
    case "left":
      return { x: box.x, y: box.y + box.height / 2 };
  }
}

/** Chooses the closest pair of facing anchors between two boxes. */
export function pickBestAnchors(
  from: Pick<BoxRect, "x" | "y" | "width" | "height">,
  to: Pick<BoxRect, "x" | "y" | "width" | "height">,
  fromHint: ConnectorAnchorSetting = "auto",
  toHint: ConnectorAnchorSetting = "auto",
): { fromAnchor: ConnectorAnchor; toAnchor: ConnectorAnchor } {
  const fcx = from.x + from.width / 2;
  const fcy = from.y + from.height / 2;
  const tcx = to.x + to.width / 2;
  const tcy = to.y + to.height / 2;
  const dx = tcx - fcx;
  const dy = tcy - fcy;

  let resolvedFrom: ConnectorAnchor =
    fromHint !== "auto"
      ? fromHint
      : Math.abs(dx) >= Math.abs(dy)
        ? dx >= 0
          ? "right"
          : "left"
        : dy >= 0
          ? "bottom"
          : "top";

  let resolvedTo: ConnectorAnchor =
    toHint !== "auto"
      ? toHint
      : Math.abs(dx) >= Math.abs(dy)
        ? dx >= 0
          ? "left"
          : "right"
        : dy >= 0
          ? "top"
          : "bottom";

  // If both hints are explicit, respect them verbatim.
  if (fromHint !== "auto" && toHint !== "auto") {
    return { fromAnchor: resolvedFrom, toAnchor: resolvedTo };
  }

  // Refine auto side by picking minimum Euclidean distance across candidate ports.
  if (fromHint === "auto" && toHint === "auto") {
    let bestDist = Number.POSITIVE_INFINITY;
    for (const fa of ALL_ANCHORS) {
      const fp = getAnchorPoint(from, fa);
      for (const ta of ALL_ANCHORS) {
        const tp = getAnchorPoint(to, ta);
        const dist = Math.hypot(tp.x - fp.x, tp.y - fp.y);
        if (dist < bestDist) {
          bestDist = dist;
          resolvedFrom = fa;
          resolvedTo = ta;
        }
      }
    }
  } else if (fromHint !== "auto") {
    const fp = getAnchorPoint(from, fromHint);
    let bestDist = Number.POSITIVE_INFINITY;
    for (const ta of ALL_ANCHORS) {
      const tp = getAnchorPoint(to, ta);
      const dist = Math.hypot(tp.x - fp.x, tp.y - fp.y);
      if (dist < bestDist) {
        bestDist = dist;
        resolvedTo = ta;
      }
    }
  } else if (toHint !== "auto") {
    const tp = getAnchorPoint(to, toHint);
    let bestDist = Number.POSITIVE_INFINITY;
    for (const fa of ALL_ANCHORS) {
      const fp = getAnchorPoint(from, fa);
      const dist = Math.hypot(tp.x - fp.x, tp.y - fp.y);
      if (dist < bestDist) {
        bestDist = dist;
        resolvedFrom = fa;
      }
    }
  }

  return { fromAnchor: resolvedFrom, toAnchor: resolvedTo };
}

/** Finds the nearest anchor on a target box to an arbitrary pointer point. */
export function nearestAnchorToPoint(
  box: Pick<BoxRect, "x" | "y" | "width" | "height">,
  point: Point2D,
): { anchor: ConnectorAnchor; point: Point2D; distance: number } {
  let bestAnchor: ConnectorAnchor = "left";
  let bestPoint = getAnchorPoint(box, "left");
  let bestDist = Math.hypot(point.x - bestPoint.x, point.y - bestPoint.y);

  for (const anchor of ALL_ANCHORS) {
    const candidate = getAnchorPoint(box, anchor);
    const dist = Math.hypot(point.x - candidate.x, point.y - candidate.y);
    if (dist < bestDist) {
      bestDist = dist;
      bestAnchor = anchor;
      bestPoint = candidate;
    }
  }

  return { anchor: bestAnchor, point: bestPoint, distance: bestDist };
}

/** Builds straight, smooth cubic Bezier, or 90-degree elbow path data between two anchor points. */
export function buildConnectorPath(
  start: Point2D,
  end: Point2D,
  fromAnchor: ConnectorAnchor,
  toAnchor: ConnectorAnchor,
  curve: ConnectorCurve = "curved",
): { path: string; mid: Point2D; angleDeg: number; startAngleDeg: number } {
  if (curve === "straight") {
    const mid = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
    const angleDeg = (Math.atan2(end.y - start.y, end.x - start.x) * 180) / Math.PI;
    const startAngleDeg = angleDeg + 180;
    return {
      path: `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} L ${end.x.toFixed(1)} ${end.y.toFixed(1)}`,
      mid,
      angleDeg,
      startAngleDeg,
    };
  }

  if (curve === "elbow") {
    const fn = ANCHOR_NORMAL[fromAnchor];
    const tn = ANCHOR_NORMAL[toAnchor];
    const horizontalStart = fromAnchor === "left" || fromAnchor === "right";
    const horizontalEnd = toAnchor === "left" || toAnchor === "right";
    let pts: Point2D[];
    if (horizontalStart && horizontalEnd) {
      const mx = (start.x + end.x) / 2;
      pts = [start, { x: mx, y: start.y }, { x: mx, y: end.y }, end];
    } else if (!horizontalStart && !horizontalEnd) {
      const my = (start.y + end.y) / 2;
      pts = [start, { x: start.x, y: my }, { x: end.x, y: my }, end];
    } else if (horizontalStart) {
      pts = [start, { x: end.x, y: start.y }, end];
    } else {
      pts = [start, { x: start.x, y: end.y }, end];
    }

    const path = pts
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(" ");
    const midIdx = Math.floor(pts.length / 2);
    const pA = pts[midIdx - 1];
    const pB = pts[midIdx];
    const mid = { x: (pA.x + pB.x) / 2, y: (pA.y + pB.y) / 2 };
    const lastPrev = pts[pts.length - 2];
    const dxEnd = end.x - lastPrev.x;
    const dyEnd = end.y - lastPrev.y;
    const angleDeg =
      Math.hypot(dxEnd, dyEnd) > 0.5
        ? (Math.atan2(dyEnd, dxEnd) * 180) / Math.PI
        : (Math.atan2(-tn.y, -tn.x) * 180) / Math.PI;
    const firstNext = pts[1];
    const dxStart = start.x - firstNext.x;
    const dyStart = start.y - firstNext.y;
    const startAngleDeg =
      Math.hypot(dxStart, dyStart) > 0.5
        ? (Math.atan2(dyStart, dxStart) * 180) / Math.PI
        : (Math.atan2(-fn.y, -fn.x) * 180) / Math.PI;
    return { path, mid, angleDeg, startAngleDeg };
  }

  const dist = Math.hypot(end.x - start.x, end.y - start.y);
  const tension = Math.min(110, Math.max(36, dist * 0.4));
  const fn = ANCHOR_NORMAL[fromAnchor];
  const tn = ANCHOR_NORMAL[toAnchor];

  const c1 = { x: start.x + fn.x * tension, y: start.y + fn.y * tension };
  const c2 = { x: end.x + tn.x * tension, y: end.y + tn.y * tension };

  // Cubic Bezier midpoint at t = 0.5.
  const mid = {
    x: 0.125 * start.x + 0.375 * c1.x + 0.375 * c2.x + 0.125 * end.x,
    y: 0.125 * start.y + 0.375 * c1.y + 0.375 * c2.y + 0.125 * end.y,
  };

  // Tangent at t = 1 points from c2 to end.
  const tx = end.x - c2.x;
  const ty = end.y - c2.y;
  const angleDeg =
    Math.hypot(tx, ty) > 0.5
      ? (Math.atan2(ty, tx) * 180) / Math.PI
      : (Math.atan2(end.y - start.y, end.x - start.x) * 180) / Math.PI;

  const stx = start.x - c1.x;
  const sty = start.y - c1.y;
  const startAngleDeg =
    Math.hypot(stx, sty) > 0.5
      ? (Math.atan2(sty, stx) * 180) / Math.PI
      : angleDeg + 180;

  const path = `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} C ${c1.x.toFixed(1)} ${c1.y.toFixed(1)}, ${c2.x.toFixed(1)} ${c2.y.toFixed(1)}, ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
  return { path, mid, angleDeg, startAngleDeg };
}

/** Computes full geometry for a bound arrow connecting two elements. */
export function computeConnectorEndpoints(
  from: Pick<BoxRect, "x" | "y" | "width" | "height">,
  to: Pick<BoxRect, "x" | "y" | "width" | "height">,
  options?: {
    fromAnchor?: ConnectorAnchorSetting;
    toAnchor?: ConnectorAnchorSetting;
    curve?: ConnectorCurve;
  },
): ConnectorEndpoints {
  const { fromAnchor, toAnchor } = pickBestAnchors(
    from,
    to,
    options?.fromAnchor ?? "auto",
    options?.toAnchor ?? "auto",
  );
  const start = getAnchorPoint(from, fromAnchor);
  const end = getAnchorPoint(to, toAnchor);
  const { path, mid, angleDeg, startAngleDeg } = buildConnectorPath(
    start,
    end,
    fromAnchor,
    toAnchor,
    options?.curve ?? "curved",
  );
  return { fromAnchor, toAnchor, start, end, mid, path, angleDeg, startAngleDeg };
}

/**
 * Returns the position for a newly auto-spawned box created by clicking a
 * port handle (N/E/S/W) on an existing element, clamped inside the page bounds.
 */
export function computeSpawnedBoxPosition(
  source: Pick<BoxRect, "x" | "y" | "width" | "height">,
  anchor: ConnectorAnchor,
  newWidth: number,
  newHeight: number,
  gap = 64,
): Point2D {
  let x = source.x;
  let y = source.y;

  switch (anchor) {
    case "right":
      x = source.x + source.width + gap;
      y = source.y + (source.height - newHeight) / 2;
      break;
    case "left":
      x = source.x - newWidth - gap;
      y = source.y + (source.height - newHeight) / 2;
      break;
    case "bottom":
      x = source.x + (source.width - newWidth) / 2;
      y = source.y + source.height + gap;
      break;
    case "top":
      x = source.x + (source.width - newWidth) / 2;
      y = source.y - newHeight - gap;
      break;
  }

  const pad = 24;
  return {
    x: Math.round(Math.min(Math.max(pad, x), PAGE_WIDTH - newWidth - pad)),
    y: Math.round(Math.min(Math.max(pad, y), PAGE_HEIGHT - newHeight - pad)),
  };
}

/** Returns true if an element type can act as a node for box/text connections. */
export function isConnectableElement(el: {
  type: string;
  content: { kind: string; shape?: string; fromId?: string; toId?: string };
}): boolean {
  if (el.content.kind === "text" || el.content.kind === "sticky") return true;
  if (
    el.content.kind === "shape" &&
    (el.content.shape === "rectangle" ||
      el.content.shape === "ellipse" ||
      el.content.shape === "diamond")
  ) {
    return true;
  }
  return false;
}

/** True when a shape element is a live connector bound to two element IDs. */
export function isBoundConnector(el: {
  content: { kind: string; shape?: string; fromId?: string; toId?: string };
}): boolean {
  return (
    el.content.kind === "shape" &&
    el.content.shape === "arrow" &&
    Boolean(el.content.fromId && el.content.toId)
  );
}

/** Returns the opposite side anchor for newly spawned linked boxes. */
export function oppositeAnchor(anchor: ConnectorAnchor): ConnectorAnchor {
  switch (anchor) {
    case "top":
      return "bottom";
    case "right":
      return "left";
    case "bottom":
      return "top";
    case "left":
      return "right";
  }
}

/** Small bounding box around a connector curve so selection/storage stay valid. */
export function connectorBounds(start: Point2D, end: Point2D): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  return {
    x: Math.min(start.x, end.x) - 12,
    y: Math.min(start.y, end.y) - 12,
    width: Math.max(24, Math.abs(end.x - start.x) + 24),
    height: Math.max(24, Math.abs(end.y - start.y) + 24),
  };
}

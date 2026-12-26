import { describe, expect, it } from "vitest";
import {
  buildConnectorPath,
  computeConnectorEndpoints,
  computeSpawnedBoxPosition,
  isBoundConnector,
  isConnectableElement,
  nearestAnchorToPoint,
  oppositeAnchor,
  pickBestAnchors,
} from "@/lib/notebooks/connectors";

describe("connector geometry helpers", () => {
  const leftBox = { id: "a", x: 60, y: 100, width: 160, height: 80 };
  const rightBox = { id: "b", x: 340, y: 100, width: 160, height: 80 };

  it("picks facing horizontal anchors for side-by-side boxes", () => {
    expect(pickBestAnchors(leftBox, rightBox)).toEqual({
      fromAnchor: "right",
      toAnchor: "left",
    });
  });

  it("picks facing vertical anchors for stacked boxes", () => {
    const topBox = { id: "t", x: 100, y: 80, width: 160, height: 80 };
    const bottomBox = { id: "b", x: 100, y: 260, width: 160, height: 80 };
    expect(pickBestAnchors(topBox, bottomBox)).toEqual({
      fromAnchor: "bottom",
      toAnchor: "top",
    });
  });

  it("computes smooth curved and straight connector paths", () => {
    const curved = computeConnectorEndpoints(leftBox, rightBox, { curve: "curved" });
    expect(curved.start).toEqual({ x: 220, y: 140 });
    expect(curved.end).toEqual({ x: 340, y: 140 });
    expect(curved.path).toContain("C ");
    expect(curved.angleDeg).toBeCloseTo(0);

    const straight = buildConnectorPath(
      curved.start,
      curved.end,
      curved.fromAnchor,
      curved.toAnchor,
      "straight",
    );
    expect(straight.path).toContain("L ");
    expect(straight.mid).toEqual({ x: 280, y: 140 });
  });

  it("finds nearest anchor on a box to a pointer coordinate", () => {
    const nearest = nearestAnchorToPoint(leftBox, { x: 215, y: 142 });
    expect(nearest.anchor).toBe("right");
    expect(nearest.distance).toBeCloseTo(5.385, 2);
  });

  it("clamps spawned connected boxes inside A4 page bounds", () => {
    const nearEdge = { id: "edge", x: 640, y: 100, width: 140, height: 70 };
    const pos = computeSpawnedBoxPosition(nearEdge, "right", 160, 70, 64);
    expect(pos.x).toBeLessThanOrEqual(794 - 160 - 24);
    expect(pos.y).toBe(100);
  });

  it("identifies connectable elements and bound connectors", () => {
    expect(isConnectableElement({ type: "text", content: { kind: "text" } })).toBe(true);
    expect(isConnectableElement({ type: "sticky", content: { kind: "sticky" } })).toBe(true);
    expect(
      isConnectableElement({ type: "shape", content: { kind: "shape", shape: "diamond" } }),
    ).toBe(true);
    expect(
      isConnectableElement({ type: "shape", content: { kind: "shape", shape: "arrow" } }),
    ).toBe(false);
    expect(
      isBoundConnector({
        content: { kind: "shape", shape: "arrow", fromId: "a", toId: "b" },
      }),
    ).toBe(true);
    expect(oppositeAnchor("right")).toBe("left");
  });
});

export const PAGE_WIDTH = 794; // A4 @ 96dpi
export const PAGE_HEIGHT = 1123;

export interface Point2D {
  x: number;
  y: number;
}

export function pointInPolygon(point: Point2D, polygon: Point2D[]): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi + Number.EPSILON) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function hitTestBox(
  px: number,
  py: number,
  box: { x: number; y: number; width: number; height: number },
  padding = 8,
): boolean {
  return (
    px >= box.x - padding &&
    px <= box.x + box.width + padding &&
    py >= box.y - padding &&
    py <= box.y + box.height + padding
  );
}

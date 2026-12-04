import { PAGE_HEIGHT, PAGE_WIDTH } from "@/lib/notebooks/geometry";
import type { CanvasElement } from "@/store/use-notebook-doc";

export interface BoxRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const DEFAULT_MARGIN_X = 56;
const DEFAULT_MARGIN_Y = 56;
const LINE_HEIGHT_PX = 32;

function snapYToTemplate(y: number, template: string): number {
  if (template === "lined" || template === "study_notes" || template === "cornell" || template === "idea_journal") {
    return Math.ceil(y / LINE_HEIGHT_PX) * LINE_HEIGHT_PX;
  }
  return Math.round(y);
}

export function getFreeStartY(existing: BoxRect[], template = "lined"): number {
  if (existing.length === 0) {
    return snapYToTemplate(DEFAULT_MARGIN_Y, template);
  }
  const maxBottom = Math.max(...existing.map((el) => el.y + el.height));
  return snapYToTemplate(maxBottom + 16, template);
}

export function boxesOverlap(a: BoxRect, b: BoxRect, padding = 6): boolean {
  return !(
    a.x + a.width + padding <= b.x ||
    b.x + b.width + padding <= a.x ||
    a.y + a.height + padding <= b.y ||
    b.y + b.height + padding <= a.y
  );
}

export function placeElementsNonOverlapping(params: {
  existing: CanvasElement[];
  incoming: CanvasElement[];
  template?: string;
}): { placed: CanvasElement[]; overflowed: CanvasElement[] } {
  const template = params.template ?? "lined";
  const maxUsableWidth = PAGE_WIDTH - DEFAULT_MARGIN_X * 2;
  let cursorY = getFreeStartY(params.existing, template);

  const placed: CanvasElement[] = [];
  const overflowed: CanvasElement[] = [];

  for (const item of params.incoming) {
    const width = Math.min(item.width, maxUsableWidth);
    const height = item.height;
    const x = DEFAULT_MARGIN_X;

    let candidate: BoxRect = { x, y: cursorY, width, height };
    const allOccupied = [...params.existing, ...placed];
    while (allOccupied.some((occ) => boxesOverlap(candidate, occ))) {
      cursorY = snapYToTemplate(cursorY + LINE_HEIGHT_PX, template);
      candidate = { x, y: cursorY, width, height };
    }

    if (candidate.y + candidate.height > PAGE_HEIGHT - DEFAULT_MARGIN_Y) {
      overflowed.push({ ...item, width });
      continue;
    }

    placed.push({
      ...item,
      x: candidate.x,
      y: candidate.y,
      width: candidate.width,
      height: candidate.height,
    });

    cursorY = snapYToTemplate(candidate.y + candidate.height + 16, template);
  }

  return { placed, overflowed };
}

export function findStickyPlacementNextTo(
  target: BoxRect,
  existing: BoxRect[],
  stickyWidth = 220,
  stickyHeight = 150,
): { x: number; y: number } {
  const rightCandidate: BoxRect = {
    x: Math.min(target.x + target.width + 16, PAGE_WIDTH - stickyWidth - 24),
    y: Math.max(24, target.y),
    width: stickyWidth,
    height: stickyHeight,
  };

  if (
    target.x + target.width + 16 + stickyWidth <= PAGE_WIDTH - 24 &&
    !existing.some((occ) => boxesOverlap(rightCandidate, occ))
  ) {
    return { x: rightCandidate.x, y: rightCandidate.y };
  }

  let belowY = target.y + target.height + 16;
  let belowCandidate: BoxRect = {
    x: Math.min(target.x, PAGE_WIDTH - stickyWidth - 24),
    y: belowY,
    width: stickyWidth,
    height: stickyHeight,
  };

  let guard = 0;
  while (existing.some((occ) => boxesOverlap(belowCandidate, occ)) && guard < 15) {
    belowY += 40;
    belowCandidate = { ...belowCandidate, y: belowY };
    guard++;
  }

  return {
    x: Math.max(24, belowCandidate.x),
    y: Math.min(PAGE_HEIGHT - stickyHeight - 24, belowCandidate.y),
  };
}

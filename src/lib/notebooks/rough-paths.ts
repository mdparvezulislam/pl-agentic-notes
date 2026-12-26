/**
 * Deterministic, zero-dependency hand-drawn SVG path generator (Excalidraw-style
 * Architect / Artist / Cartoonist sloppiness). Uses a seeded PRNG derived from
 * the element ID so strokes never jitter on re-render.
 */

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRng(seed: string) {
  let s = hashSeed(seed) || 1;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function jitter(rng: () => number, amount: number): number {
  return (rng() * 2 - 1) * amount;
}

/** Builds a slightly organic quadratic curve between two points. */
function roughSegment(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rng: () => number,
  roughness: number,
): string {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const amp = Math.min(4.5, roughness * (0.9 + len * 0.008));
  const mx = (x1 + x2) / 2 + jitter(rng, amp);
  const my = (y1 + y2) / 2 + jitter(rng, amp);
  const sx = x1 + jitter(rng, amp * 0.45);
  const sy = y1 + jitter(rng, amp * 0.45);
  const ex = x2 + jitter(rng, amp * 0.45);
  const ey = y2 + jitter(rng, amp * 0.45);
  return `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
}

/** Generates a hand-drawn double-pass SVG path for a rectangle. */
export function buildRoughRectPath(
  id: string,
  w: number,
  h: number,
  roughness: number,
  rounded: boolean,
): string {
  const rng = makeRng(id);
  const pad = 2;
  const x1 = pad;
  const y1 = pad;
  const x2 = Math.max(pad + 4, w - pad);
  const y2 = Math.max(pad + 4, h - pad);
  const r = rounded ? Math.min(12, (x2 - x1) / 4, (y2 - y1) / 4) : 0;

  const passes = roughness >= 1.5 ? 2 : 1;
  const parts: string[] = [];

  for (let p = 0; p < passes; p++) {
    if (r > 0) {
      const a = roughness * 0.9;
      parts.push(
        `M ${(x1 + r + jitter(rng, a)).toFixed(1)} ${(y1 + jitter(rng, a)).toFixed(1)}`,
        `Q ${((x1 + x2) / 2 + jitter(rng, a * 1.4)).toFixed(1)} ${(y1 + jitter(rng, a * 1.4)).toFixed(1)} ${(x2 - r + jitter(rng, a)).toFixed(1)} ${(y1 + jitter(rng, a)).toFixed(1)}`,
        `Q ${(x2 + jitter(rng, a)).toFixed(1)} ${(y1 + jitter(rng, a)).toFixed(1)} ${(x2 + jitter(rng, a)).toFixed(1)} ${(y1 + r + jitter(rng, a)).toFixed(1)}`,
        `Q ${(x2 + jitter(rng, a * 1.4)).toFixed(1)} ${((y1 + y2) / 2 + jitter(rng, a * 1.4)).toFixed(1)} ${(x2 + jitter(rng, a)).toFixed(1)} ${(y2 - r + jitter(rng, a)).toFixed(1)}`,
        `Q ${(x2 + jitter(rng, a)).toFixed(1)} ${(y2 + jitter(rng, a)).toFixed(1)} ${(x2 - r + jitter(rng, a)).toFixed(1)} ${(y2 + jitter(rng, a)).toFixed(1)}`,
        `Q ${((x1 + x2) / 2 + jitter(rng, a * 1.4)).toFixed(1)} ${(y2 + jitter(rng, a * 1.4)).toFixed(1)} ${(x1 + r + jitter(rng, a)).toFixed(1)} ${(y2 + jitter(rng, a)).toFixed(1)}`,
        `Q ${(x1 + jitter(rng, a)).toFixed(1)} ${(y2 + jitter(rng, a)).toFixed(1)} ${(x1 + jitter(rng, a)).toFixed(1)} ${(y2 - r + jitter(rng, a)).toFixed(1)}`,
        `Q ${(x1 + jitter(rng, a * 1.4)).toFixed(1)} ${((y1 + y2) / 2 + jitter(rng, a * 1.4)).toFixed(1)} ${(x1 + jitter(rng, a)).toFixed(1)} ${(y1 + r + jitter(rng, a)).toFixed(1)}`,
        `Q ${(x1 + jitter(rng, a)).toFixed(1)} ${(y1 + jitter(rng, a)).toFixed(1)} ${(x1 + r + jitter(rng, a)).toFixed(1)} ${(y1 + jitter(rng, a)).toFixed(1)}`,
      );
    } else {
      parts.push(
        roughSegment(x1, y1, x2, y1, rng, roughness),
        roughSegment(x2, y1, x2, y2, rng, roughness),
        roughSegment(x2, y2, x1, y2, rng, roughness),
        roughSegment(x1, y2, x1, y1, rng, roughness),
      );
    }
  }
  return parts.join(" ");
}

/** Generates a hand-drawn SVG path for a diamond. */
export function buildRoughDiamondPath(id: string, w: number, h: number, roughness: number): string {
  const rng = makeRng(id);
  const top = [w / 2, 2] as const;
  const right = [Math.max(4, w - 2), h / 2] as const;
  const bottom = [w / 2, Math.max(4, h - 2)] as const;
  const left = [2, h / 2] as const;
  const passes = roughness >= 1.5 ? 2 : 1;
  const parts: string[] = [];
  for (let p = 0; p < passes; p++) {
    parts.push(
      roughSegment(top[0], top[1], right[0], right[1], rng, roughness),
      roughSegment(right[0], right[1], bottom[0], bottom[1], rng, roughness),
      roughSegment(bottom[0], bottom[1], left[0], left[1], rng, roughness),
      roughSegment(left[0], left[1], top[0], top[1], rng, roughness),
    );
  }
  return parts.join(" ");
}

/** Generates a hand-drawn SVG path for an ellipse. */
export function buildRoughEllipsePath(id: string, w: number, h: number, roughness: number): string {
  const rng = makeRng(id);
  const cx = w / 2;
  const cy = h / 2;
  const rx = Math.max(4, w / 2 - 2);
  const ry = Math.max(4, h / 2 - 2);
  const steps = 16;
  const amp = roughness * 1.4;
  const passes = roughness >= 1.5 ? 2 : 1;
  const parts: string[] = [];

  for (let p = 0; p < passes; p++) {
    const pts: [number, number][] = [];
    for (let i = 0; i <= steps; i++) {
      const theta = (i / steps) * Math.PI * 2;
      const x = cx + Math.cos(theta) * rx + jitter(rng, amp);
      const y = cy + Math.sin(theta) * ry + jitter(rng, amp);
      pts.push([x, y]);
    }
    let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const mx = (prev[0] + curr[0]) / 2;
      const my = (prev[1] + curr[1]) / 2;
      d += ` Q ${prev[0].toFixed(1)} ${prev[1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
    }
    parts.push(d);
  }
  return parts.join(" ");
}

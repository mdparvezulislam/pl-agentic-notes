import type { TextRun } from "@/lib/notebooks/elements";

export interface TextRunStylePatch {
  color?: string;
  fontSize?: number;
  fontWeight?: "normal" | "bold";
  backgroundColor?: string;
}

function sameRunStyle(a: TextRun, b: TextRun): boolean {
  return (
    (a.color ?? undefined) === (b.color ?? undefined) &&
    (a.fontSize ?? undefined) === (b.fontSize ?? undefined) &&
    (a.fontWeight ?? undefined) === (b.fontWeight ?? undefined) &&
    (a.backgroundColor ?? undefined) === (b.backgroundColor ?? undefined)
  );
}

function cleanRun(run: TextRun): TextRun {
  const cleaned: TextRun = { text: run.text };
  if (run.color) cleaned.color = run.color;
  if (typeof run.fontSize === "number") cleaned.fontSize = run.fontSize;
  if (run.fontWeight && run.fontWeight !== "normal") cleaned.fontWeight = run.fontWeight;
  if (run.backgroundColor) cleaned.backgroundColor = run.backgroundColor;
  return cleaned;
}

export function normalizeRuns(runs: ReadonlyArray<TextRun>): TextRun[] {
  const out: TextRun[] = [];
  for (const raw of runs) {
    if (!raw.text) continue;
    const item = cleanRun(raw);
    const prev = out[out.length - 1];
    if (prev && sameRunStyle(prev, item)) {
      prev.text += item.text;
    } else {
      out.push(item);
    }
  }
  return out;
}

export function getEffectiveRuns(text: string, runs?: ReadonlyArray<TextRun>): TextRun[] {
  if (!text) return [];
  if (runs && runs.length > 0 && runs.map((r) => r.text).join("") === text) {
    return normalizeRuns(runs);
  }
  return [{ text }];
}

/**
 * Applies a style change (`color`, `fontSize`, `fontWeight`, `backgroundColor`)
 * ONLY to `[start, end)` inside `text`, preserving styling on all surrounding words.
 */
export function applyStyleToTextRange(
  text: string,
  runs: ReadonlyArray<TextRun> | undefined,
  start: number,
  end: number,
  patch: TextRunStylePatch,
): TextRun[] {
  const clampedStart = Math.max(0, Math.min(text.length, start));
  const clampedEnd = Math.max(clampedStart, Math.min(text.length, end));
  const baseRuns = getEffectiveRuns(text, runs);
  if (clampedStart >= clampedEnd) return baseRuns;

  const next: TextRun[] = [];
  let cursor = 0;

  for (const run of baseRuns) {
    const runStart = cursor;
    const runEnd = cursor + run.text.length;
    cursor = runEnd;

    if (runEnd <= clampedStart || runStart >= clampedEnd) {
      next.push(cleanRun(run));
      continue;
    }

    const prefixLen = Math.max(0, clampedStart - runStart);
    const suffixStart = Math.min(run.text.length, clampedEnd - runStart);

    if (prefixLen > 0) {
      next.push(cleanRun({ ...run, text: run.text.slice(0, prefixLen) }));
    }

    const middleText = run.text.slice(prefixLen, suffixStart);
    if (middleText) {
      next.push(
        cleanRun({
          ...run,
          ...patch,
          text: middleText,
        }),
      );
    }

    if (suffixStart < run.text.length) {
      next.push(cleanRun({ ...run, text: run.text.slice(suffixStart) }));
    }
  }

  return normalizeRuns(next);
}

/** Strips per-run overrides for a property when the user sets an element-wide value. */
export function clearRunStyleKey(
  text: string,
  runs: ReadonlyArray<TextRun> | undefined,
  key: "color" | "fontSize" | "fontWeight" | "backgroundColor",
): TextRun[] | undefined {
  if (!runs || runs.length === 0) return undefined;
  const effective = getEffectiveRuns(text, runs).map((run) => {
    const copy = { ...run };
    delete copy[key];
    return copy;
  });
  const normalized = normalizeRuns(effective);
  if (
    normalized.length <= 1 &&
    !normalized[0]?.color &&
    !normalized[0]?.fontSize &&
    !normalized[0]?.fontWeight &&
    !normalized[0]?.backgroundColor
  ) {
    return undefined;
  }
  return normalized;
}

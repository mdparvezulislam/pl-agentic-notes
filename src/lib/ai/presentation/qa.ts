import { getDeckTheme } from "@/lib/ai/presentation/themes";
import type { DeckIR, QAReport } from "@/lib/ai/presentation/types";

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace("#", "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(hexA: string, hexB: string): number {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) return 7;
  const lumA = relativeLuminance(a);
  const lumB = relativeLuminance(b);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Deterministic Consistency & QA Reviewer running on Deck IR before compilation.
 */
export function runDeckQA(deck: Omit<DeckIR, "qa">): QAReport {
  const warnings: string[] = [];
  const overflowSlides: number[] = [];
  const unverifiedNumbers: string[] = [];

  const theme = getDeckTheme(deck.meta.themeId);
  if (contrastRatio(theme.text, theme.bg) < 4.5) {
    warnings.push(`Theme ${theme.id} text/background contrast is below WCAG AA 4.5:1.`);
  }

  let consecutiveSameLayout = 1;
  let monotonyDetected = false;

  for (let i = 0; i < deck.slides.length; i++) {
    const slide = deck.slides[i];

    if (slide.title.length > 90) {
      warnings.push(`Slide ${slide.slideNumber}: title exceeds 90 chars (${slide.title.length}).`);
      overflowSlides.push(slide.slideNumber);
    }

    if (i > 0 && deck.slides[i - 1].layout === slide.layout) {
      consecutiveSameLayout++;
      if (consecutiveSameLayout > 3) {
        monotonyDetected = true;
      }
    } else {
      consecutiveSameLayout = 1;
    }

    let hasDataBlock = false;
    for (const block of slide.blocks) {
      if (block.type === "bullets") {
        if (block.items.length > 6) {
          warnings.push(`Slide ${slide.slideNumber}: ${block.items.length} bullets exceeds cap (6).`);
          if (!overflowSlides.includes(slide.slideNumber)) overflowSlides.push(slide.slideNumber);
        }
        const totalWords = block.items.join(" ").split(/\s+/).filter(Boolean).length;
        if (totalWords > 85) {
          warnings.push(`Slide ${slide.slideNumber}: body word count (${totalWords}) may crowd layout.`);
        }
      }
      if (block.type === "chart" || block.type === "kpi_row" || block.type === "table") {
        hasDataBlock = true;
      }
      if (block.type === "chart" && deck.datasets.length > 0) {
        const refDataset = block.dataRef
          ? deck.datasets.find((ds) => ds.id === block.dataRef)
          : deck.datasets[0];
        if (!refDataset) {
          unverifiedNumbers.push(`Slide ${slide.slideNumber}: missing dataset ref "${block.dataRef ?? ""}".`);
          warnings.push(`Slide ${slide.slideNumber}: chart references unknown dataset "${block.dataRef ?? ""}".`);
        } else {
          const validNums = new Set<number>();
          for (const row of refDataset.rows) {
            for (const cell of row) {
              if (typeof cell === "number" && Number.isFinite(cell)) {
                validNums.add(cell);
              }
            }
          }
          for (const s of block.series) {
            for (const v of s.values) {
              const matches = [...validNums].some(
                (refVal) => Math.abs(refVal - v) <= Math.max(0.01, Math.abs(refVal) * 0.001),
              );
              if (!matches) {
                const label = `${s.name}: ${v}`;
                unverifiedNumbers.push(label);
                warnings.push(`Slide ${slide.slideNumber}: chart value (${label}) not found in ${refDataset.id}.`);
              }
            }
          }
        }
      }
    }

    if (hasDataBlock && slide.sourceRefs.length === 0 && deck.datasets.length > 0) {
      warnings.push(`Slide ${slide.slideNumber}: data block missing explicit source_ref.`);
    }
  }

  if (monotonyDetected) {
    warnings.push("Layout monotony: more than 3 consecutive slides share the same layout.");
  }

  return {
    passed: warnings.length === 0 && overflowSlides.length === 0 && !monotonyDetected,
    warnings,
    overflowSlides,
    monotonyDetected,
    unverifiedNumbers,
  };
}

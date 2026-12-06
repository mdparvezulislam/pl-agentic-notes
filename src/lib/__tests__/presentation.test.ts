import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import {
  buildPresentationSlotValues,
  compileDeckNotesMarkdown,
  compileDeckToHtml,
  compileDeckToPptxBase64,
} from "@/lib/ai/presentation/compilers";
import { ingestRawData } from "@/lib/ai/presentation/data-registry";
import { runDeckQA } from "@/lib/ai/presentation/qa";
import { resolveThemeId } from "@/lib/ai/presentation/themes";
import type { DeckIR } from "@/lib/ai/presentation/types";
import { PAGE_HEIGHT, PAGE_WIDTH } from "@/lib/notebooks/geometry";
import {
  buildInsertLayoutElements,
  LayoutSlotValuesSchema,
} from "@/lib/notebooks/insert-layouts";
import { detectLayoutIdFromText } from "@/lib/notebooks/layout-guides";
import { boxesOverlap } from "@/lib/notebooks/placement";

describe("presentation-ai system", () => {
  it("ingests CSV and JSON into a verified dataset registry with derived metrics", () => {
    const csv = `Segment,Q2_Revenue,Q3_Revenue
Enterprise,420000,562800
SMB,210000,214200`;
    const { datasets, metrics } = ingestRawData(csv);
    expect(datasets).toHaveLength(1);
    expect(datasets[0].id).toBe("ds1");
    expect(datasets[0].rows).toHaveLength(2);
    expect(metrics.some((m) => m.formula === "SUM(ds1.Q3_Revenue)")).toBe(true);

    const jsonRes = ingestRawData('[{"Channel":"Search","Leads":120},{"Channel":"Social","Leads":80}]');
    expect(jsonRes.datasets).toHaveLength(1);
    expect(jsonRes.metrics[0].value).toBe("200");
  });

  it("compiles DeckIR to native editable PPTX, HTML deck, speaker notes, and A4 canvas slots", async () => {
    const baseDraft: Omit<DeckIR, "qa"> = {
      deckId: "dk_test_1",
      meta: {
        title: "Q3 Enterprise Growth Review",
        subtitle: "Board Update",
        audience: "Executive Board",
        goal: "Report Q3 KPIs & Approve Q4 Plan",
        durationMin: 15,
        tone: "executive",
        language: "en",
        arc: "qbr",
        themeId: resolveThemeId("corporate", "en"),
        aspectRatio: "16:9",
        governingThought: "Enterprise expansion drove 34% Q3 growth while churn fell to 3.1%.",
        supportingPillars: ["Enterprise ARR +34%", "Onboarding time halved", "Q4 hiring plan"],
      },
      datasets: [
        {
          id: "ds1",
          name: "Q3 Revenue",
          columns: ["Segment", "Revenue"],
          rows: [
            ["Enterprise", 562800],
            ["SMB", 214200],
          ],
          provenance: "tabular_input",
        },
      ],
      metrics: [
        {
          id: "m1",
          label: "Total Revenue",
          value: "777,000",
          formula: "SUM(ds1.Revenue)",
          sourceRef: "ds1.col.Revenue",
        },
      ],
      slides: [
        {
          id: "s01",
          slideNumber: 1,
          layout: "title_hero",
          title: "Enterprise expansion drove 34% Q3 revenue growth",
          blocks: [
            {
              id: "b1",
              type: "kpi_row",
              kpis: [
                { label: "Enterprise Q3", value: "$562.8K", delta: "+34% YoY" },
                { label: "Net Churn", value: "3.1%", delta: "-0.8 pts" },
              ],
            },
            {
              id: "b1_img",
              type: "image",
              dataUrl:
                "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
              alt: "Editorial cover visual",
            },
          ],
          sourceRefs: ["ds1"],
          speakerNotes: "Open with the headline: Enterprise growth drove Q3 performance.",
          estimatedMinutes: 2,
          a11y: { altText: "Q3 KPI summary", contrastOk: true },
        },
        {
          id: "s02",
          slideNumber: 2,
          layout: "chart_left_text_right",
          title: "Enterprise now represents 72% of total Q3 revenue",
          blocks: [
            {
              id: "b2",
              type: "chart",
              chartType: "bar",
              title: "Q3 Revenue by Segment",
              labels: ["Enterprise", "SMB"],
              series: [{ name: "Revenue", values: [562800, 214200] }],
              highlight: "Enterprise",
              annotation: "+34% YoY",
              dataRef: "ds1",
            },
            {
              id: "b3",
              type: "bullets",
              items: [
                "Enterprise ARR reached $562.8K in Q3",
                "SMB remained steady at $214.2K",
              ],
            },
          ],
          sourceRefs: ["ds1"],
          speakerNotes: "Walk through the segment chart and highlight Enterprise concentration.",
          estimatedMinutes: 2.5,
          a11y: { altText: "Bar chart of Q3 revenue by segment", contrastOk: true },
        },
      ],
    };

    const qa = runDeckQA(baseDraft);
    expect(qa.passed).toBe(true);
    const deck: DeckIR = { ...baseDraft, qa };

    // 1. Native PPTX ZIP verification
    const pptxBase64 = await compileDeckToPptxBase64(deck);
    const zip = await JSZip.loadAsync(pptxBase64, { base64: true });
    expect(zip.file("ppt/presentation.xml")).not.toBeNull();
    expect(zip.file("ppt/theme/theme1.xml")).not.toBeNull();
    expect(zip.file("ppt/slides/slide1.xml")).not.toBeNull();
    expect(zip.file("ppt/slides/slide2.xml")).not.toBeNull();
    expect(zip.file("ppt/notesSlides/notesSlide1.xml")).not.toBeNull();
    expect(zip.file("ppt/media/image1.png")).not.toBeNull();

    const slide2Xml = await zip.file("ppt/slides/slide2.xml")!.async("string");
    expect(slide2Xml).toContain("Enterprise now represents 72% of total Q3 revenue");

    // 2. HTML Deck verification
    const html = compileDeckToHtml(deck);
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("Q3 Enterprise Growth Review");
    expect(html).toContain("Slide 2 / 2");

    // 3. Notes Markdown verification
    const notes = compileDeckNotesMarkdown(deck);
    expect(notes).toContain("# Presenter Script: Q3 Enterprise Growth Review");
    expect(notes).toContain("## Slide 1:");

    // 4. A4 Canvas layout verification
    const slotValues = buildPresentationSlotValues(deck);
    expect(() => LayoutSlotValuesSchema.parse(slotValues)).not.toThrow();
    const elements = buildInsertLayoutElements(
      "presentation_deck",
      "page-1",
      1,
      "agent",
      undefined,
      slotValues,
    );
    expect(elements.length).toBeGreaterThanOrEqual(7);
    for (let i = 0; i < elements.length; i++) {
      const el = elements[i];
      expect(el.x).toBeGreaterThanOrEqual(0);
      expect(el.y).toBeGreaterThanOrEqual(0);
      expect(el.x + el.width).toBeLessThanOrEqual(PAGE_WIDTH);
      expect(el.y + el.height).toBeLessThanOrEqual(PAGE_HEIGHT);
      for (let j = i + 1; j < elements.length; j++) {
        expect(boxesOverlap(el, elements[j], 2)).toBe(false);
      }
    }
  });

  it("detects presentation_deck from Bangla and English prompts", () => {
    expect(detectLayoutIdFromText("CSV ডেটা দিয়ে একটা presentation deck তৈরি করো")).toBe(
      "presentation_deck",
    );
    expect(detectLayoutIdFromText("আমার জন্য একটা প্রেজেন্টেশন স্লাইড ডেক বানাও")).toBe(
      "presentation_deck",
    );
  });
});

import { describe, expect, it } from "vitest";
import { selectArcForStory, getArcDefinition } from "@/lib/ai/case-story/arcs";
import {
  assembleCaseStoryMarkdown,
  buildCaseStorySlotValues,
  detectPrimaryLanguage,
  normalizeTranscript,
} from "@/lib/ai/case-story/assembler";
import {
  buildInsertLayoutElements,
  LayoutSlotValuesSchema,
} from "@/lib/notebooks/insert-layouts";
import { detectLayoutIdFromText } from "@/lib/notebooks/layout-guides";
import { boxesOverlap } from "@/lib/notebooks/placement";
import { PAGE_HEIGHT, PAGE_WIDTH } from "@/lib/notebooks/geometry";

describe("case-story system", () => {
  it("normalizes transcripts and detects Bangla vs English language", () => {
    const normalized = normalizeTranscript("  Hello   world \r\n\r\n\r\n  line 2  ");
    expect(normalized).toBe("Hello world\n\nline 2");
    expect(detectPrimaryLanguage("২০১৮ সালে আমি ছোট একটি ব্যবসা শুরু করি এবং ২০২২ সালে সফল হই।")).toBe("bn");
    expect(detectPrimaryLanguage("In 2018 I launched a small clinic in Chattogram.")).toBe("en");
  });

  it("selects the appropriate narrative arc for story types and scopes", () => {
    expect(selectArcForStory("success", "full_life")).toBe("heros_journey");
    expect(selectArcForStory("failure", "full_life")).toBe("tragic_failure");
    expect(selectArcForStory("recovery", "full_life")).toBe("recovery");
    expect(selectArcForStory("mixed", "full_life")).toBe("todorovian_5_stage");
    expect(selectArcForStory("success", "bounded_case")).toBe("case_study");
    expect(getArcDefinition("heros_journey").beats.length).toBeGreaterThanOrEqual(5);
  });

  it("assembles spec-compliant Markdown and valid non-overlapping A4 case_story slotValues", () => {
    const input = {
      brief: {
        title: "Rafi's EdTech Comeback",
        protagonist: "Rafi Ahmed",
        pov: "hero" as const,
        storyType: "recovery" as const,
        scope: "full_life" as const,
        logline: "After closing his offline coaching center in 2021, Rafi rebuilt an online notes platform serving 10,000 students.",
        claimedOutcome: "Reached 10,000 active students by 2025.",
        language: "en" as const,
      },
      arcType: "recovery" as const,
      storyMap:
        "Rafi started a local coaching center in 2018, faced financial collapse in 2021, pivoted to digital Bangla notes, and reached 10,000 students by 2025.",
      scenes: [
        {
          sceneNumber: 1,
          title: "Early Coaching Years",
          context: "Chattogram, 2018 — small rented classroom.",
          tension: "Rent and printing costs rose faster than enrollment.",
          choice: "Kept fees low to retain local students.",
          evidence: "Ran 3 batches with 45 students.",
          consequence: "Cash reserves drained by late 2020.",
          narrativeBridges: [],
          prose:
            "In 2018, Rafi ran three batches in Chattogram while keeping fees low, which eventually drained cash reserves.",
        },
        {
          sceneNumber: 2,
          title: "Collapse and Digital Pivot",
          context: "2021 — forced closure of the physical center.",
          tension: "Had to repay rent debt without classroom income.",
          choice: "Digitized handwritten Bangla physics notes and launched online.",
          evidence: "First 500 students subscribed within 4 months.",
          consequence: "Rebuilt sustainable income and scaled to 10,000 students by 2025.",
          narrativeBridges: ["Transitioned directly from closing the center to organizing past notes."],
          prose:
            "After closing in 2021, [narrative bridge: Rafi organized his past lecture sheets and] launched online Bangla notes, reaching 10,000 students by 2025.",
        },
      ],
      lessons: ["Keep fixed overhead low before validating demand."],
      gaps: [
        {
          id: "g1",
          phase: "Rebuilding",
          description: "Exact initial marketing channel for the first 500 students is unstated.",
          followUpQuestion: "How did the first 500 students discover your online notes?",
        },
      ],
    };

    const md = assembleCaseStoryMarkdown(input);
    expect(md).toContain("# Case Story: Rafi's EdTech Comeback");
    expect(md).toContain("**POV:** hero");
    expect(md).toContain("## Story Map");
    expect(md).toContain("## 1. Early Coaching Years");
    expect(md).toContain("## Lessons & Reflections");
    expect(md).toContain("## Source Notes");
    expect(md).toContain("Gaps:");
    expect(md).toContain("Narrative bridges:");

    const slotValues = buildCaseStorySlotValues(input);
    expect(() => LayoutSlotValuesSchema.parse(slotValues)).not.toThrow();

    const elements = buildInsertLayoutElements(
      "case_story",
      "page-1",
      1,
      "agent",
      undefined,
      slotValues,
    );
    expect(elements.length).toBeGreaterThanOrEqual(8);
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

  it("detects case_story from Bangla and English natural language prompts", () => {
    expect(detectLayoutIdFromText("আমার জীবনের গল্প দিয়ে একটা case story তৈরি করো")).toBe("case_story");
    expect(detectLayoutIdFromText("একটা ব্যর্থতার গল্প বা কেস স্টোরি লিখো")).toBe("case_story");
  });
});

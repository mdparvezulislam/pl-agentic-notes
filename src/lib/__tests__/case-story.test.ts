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
  splitLayoutOverflowPages,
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
    const pages = splitLayoutOverflowPages(elements);
    expect(pages.length).toBeGreaterThanOrEqual(1);
    for (const pageEls of pages) {
      for (let i = 0; i < pageEls.length; i++) {
        const el = pageEls[i];
        expect(el.x).toBeGreaterThanOrEqual(0);
        expect(el.y).toBeGreaterThanOrEqual(0);
        expect(el.x + el.width).toBeLessThanOrEqual(PAGE_WIDTH);
        expect(el.y + el.height).toBeLessThanOrEqual(PAGE_HEIGHT);
        for (let j = i + 1; j < pageEls.length; j++) {
          expect(boxesOverlap(el, pageEls[j], 2)).toBe(false);
        }
      }
    }
  });

  it("detects case_story from Bangla and English natural language prompts", () => {
    expect(detectLayoutIdFromText("আমার জীবনের গল্প দিয়ে একটা case story তৈরি করো")).toBe("case_story");
    expect(detectLayoutIdFromText("একটা ব্যর্থতার গল্প বা কেস স্টোরি লিখো")).toBe("case_story");
  });

  it("flows long Bangla case stories cleanly across multiple A4 pages without shrinking or clipping", () => {
    const longAct = Array.from(
      { length: 6 },
      (_, i) =>
        `${i + 1}. অধ্যায়\n২০১৮ সালে ছোট কোচিং সেন্টার শুরু করে ২০২১ সালে আর্থিক সংকটে বন্ধ হয় এবং ২০২৫ সালে অনলাইন প্ল্যাটফর্মে ১০ হাজার শিক্ষার্থীর কাছে পৌঁছায়।`,
    ).join("\n\n");

    const elements = buildInsertLayoutElements("case_story", "page-1", 1, "agent", undefined, {
      heading: "Case Story: রাফির ঘুরে দাঁড়ানোর গল্প",
      texts: [
        "STORY BRIEF — রাফি আহমেদ\n• Logline: ২০১৮ সালে শুরু করে ২০২১ সালে বন্ধ হওয়ার পর ২০২৫ সালে ১০ হাজার শিক্ষার্থীর কাছে পৌঁছান।\n• POV: hero | Arc: recovery | Outcome: ১০ হাজার শিক্ষার্থী",
        "STORY MAP\n" + longAct.slice(0, 350),
        "ACTS 1–2: ORIGIN, TENSION & EARLY CHOICES\n" + longAct,
        "ACTS 3–4: TURNING POINT, OUTCOME & AFTERMATH\n" + longAct,
        "SOURCE NOTES\n• Gaps: কোনো ঘাটতি নেই।",
      ],
      diagrams: [
        {
          title: "Recovery Arc — Flow",
          nodes: [
            { label: "1. Pre-Setback" },
            { label: "2. The Fall" },
            { label: "3. Reassessment" },
            { label: "4. Rebuilding" },
            { label: "5. New Equilibrium" },
          ],
        },
      ],
      lists: [{ items: [{ text: "কম খরচে অনলাইন মডেল যাচাই করা জরুরি।" }] }],
    });

    const pages = splitLayoutOverflowPages(elements);
    expect(pages.length).toBeGreaterThanOrEqual(2);
    for (const pageEls of pages) {
      const sorted = [...pageEls].sort((a, b) => a.y - b.y);
      for (let i = 0; i < sorted.length; i++) {
        const el = sorted[i];
        expect(el.x + el.width).toBeLessThanOrEqual(PAGE_WIDTH);
        expect(el.y + el.height).toBeLessThanOrEqual(PAGE_HEIGHT);
        if (i > 0) {
          const prev = sorted[i - 1];
          const gap = el.y - (prev.y + prev.height);
          expect(gap).toBeLessThanOrEqual(32);
        }
      }
    }
    const diag = elements.find((e) => e.type === "diagram");
    expect(diag?.content.kind).toBe("diagram");
    if (diag?.content.kind === "diagram") {
      for (const node of diag.content.nodes) {
        expect(node.x + node.width).toBeLessThanOrEqual(660);
        expect(node.y + node.height).toBeLessThanOrEqual(148);
      }
    }
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { getDefaultModelLabel, getLanguageModel } from "@/lib/ai/provider";
import { buildNotebookSystemPrompt } from "@/lib/ai/prompts/notebook-agent";
import {
  buildCaseStorySlotValues,
} from "@/lib/ai/case-story/assembler";
import {
  runCaseStoryPipeline,
  type StructuredAgentCaller,
} from "@/lib/ai/case-story/pipeline";
import { buildPresentationSlotValues } from "@/lib/ai/presentation/compilers";
import {
  runPresentationPipeline,
  type PresentationStructuredCaller,
} from "@/lib/ai/presentation/pipeline";
import { runDeckQA } from "@/lib/ai/presentation/qa";
import type { DeckIR } from "@/lib/ai/presentation/types";
import { markdownToElements } from "@/lib/notebooks/element-factory";
import { PAGE_HEIGHT, PAGE_WIDTH } from "@/lib/notebooks/geometry";
import {
  INSERT_LAYOUT_PRESETS,
  auditLayoutQuality,
  buildInsertLayoutElements,
  isSinglePageLayout,
  splitLayoutOverflowPages,
} from "@/lib/notebooks/insert-layouts";
import { buildGuidedSuperPrompt } from "@/lib/notebooks/layout-guides";

describe("generator quality, truthfulness, model routing & deterministic spacing", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("differentiates simple chat (haiku/fast) from complex document generation (sonnet)", () => {
    vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "test-google-key");

    const chatModel = getLanguageModel("haiku");
    const fastModel = getLanguageModel("fast");
    const writeModel = getLanguageModel("sonnet");

    expect(chatModel.provider).toBe("google");
    expect(chatModel.modelId).toBe("gemini-3.5-flash-lite");
    expect(fastModel.modelId).toBe("gemini-3.5-flash-lite");
    expect(writeModel.modelId).toBe("gemini-3.5-flash");
    expect(writeModel.modelId).not.toBe(chatModel.modelId);
    expect(getDefaultModelLabel()).toBe("gemini-3.5-flash-lite");
  });

  it("enforces strict zero-fabrication and removes forced customization follow-ups in prompts", () => {
    const writePrompt = buildNotebookSystemPrompt({
      mode: "write",
      pageSummary: "",
      notebookTitle: "Career CV",
      pageNumber: 1,
      targetLayoutId: "bd_modern_cv",
    });

    expect(writePrompt).toContain("Truthfulness & Zero-Fabrication Policy");
    expect(writePrompt).toContain("NEVER invent");
    expect(writePrompt).toContain("fictional example");
    expect(writePrompt).toContain("Do NOT add unsolicited customization questions");
    expect(writePrompt).not.toContain("realistic, complete Bangladeshi defaults");
    expect(writePrompt).not.toContain("2-3 quick Bangla customization questions");
    expect(writePrompt).not.toContain("ALWAYS end with 3 proactive");

    const chatPrompt = buildNotebookSystemPrompt({
      mode: "chat",
      pageSummary: "",
      notebookTitle: "Study Notes",
      pageNumber: 1,
    });
    expect(chatPrompt).toContain("do not pad completed answers with unsolicited follow-up questions");
  });

  it("never injects fake defaultExample experience/metrics into real guided CV prompts", () => {
    const realCvPrompt = buildGuidedSuperPrompt(
      "bd_modern_cv",
      {
        fullName: "Arif Rahman",
        targetRole: "Junior Software Engineer",
        experience: "",
        contact: "arif@example.com | +8801700000000",
      },
      { mode: "guided", currentDate: "9 December 2026" },
    );

    expect(realCvPrompt).toContain("Arif Rahman");
    expect(realCvPrompt).toContain("Junior Software Engineer");
    expect(realCvPrompt).toContain("প্রদান করা হয়নি");
    expect(realCvPrompt).not.toContain("Projukti Commerce");
    expect(realCvPrompt).not.toContain("Wave Digital");
    expect(realCvPrompt).not.toContain("CGPA 3.68");
    expect(realCvPrompt).not.toContain("ডিফল্ট বাস্তবসম্মত উদাহরণ");
    expect(realCvPrompt).toContain("অপ্রয়োজনীয় ফলো-আপ প্রশ্ন বা সাজেশন যোগ করবে না");

    const sampleCvPrompt = buildGuidedSuperPrompt("bd_modern_cv", {}, { mode: "auto" });
    expect(sampleCvPrompt).toContain("নমুনা");
  });

  it("runs Case Story independent extraction stages in parallel and measures latency improvement", async () => {
    let activeCalls = 0;
    let maxConcurrentCalls = 0;

    const fakeCaller: StructuredAgentCaller = async (params) => {
      activeCalls++;
      maxConcurrentCalls = Math.max(maxConcurrentCalls, activeCalls);
      await new Promise((resolve) => setTimeout(resolve, 35));
      activeCalls--;

      if (params.stage === "intake" && params.system.includes("Gap Detector")) {
        return { gaps: [] } as never;
      }
      if (params.stage === "intake") {
        return {
          title: "তারেকের কৃষি-প্রযুক্তি যাত্রা",
          protagonist: "তারেক হাসান",
          pov: "hero",
          storyType: "recovery",
          scope: "full_life",
          logline: "২০২০ সালে ক্ষতির পর ২০২৪ সালে তারেক স্মার্ট সেচ প্রকল্পে ঘুরে দাঁড়ান।",
          claimedOutcome: "৩০০ কৃষক পরিবার যুক্ত হয়েছে।",
          language: "bn",
        } as never;
      }
      if (params.stage === "structuring") {
        return {
          units: [
            {
              id: "u1",
              timePhase: "২০২০",
              narrativeFunction: "complication",
              equilibriumState: "disequilibrium",
              summary: "প্রথম খামার প্রকল্পে বন্যায় ক্ষতি হয়।",
              actors: ["তারেক হাসান"],
              decision: "কম খরচের সেন্সরভিত্তিক সেচ ব্যবস্থা পরীক্ষা করেন।",
              evidenceQuote: "বন্যায় প্রথম প্রকল্প ক্ষতির মুখে পড়ে।",
            },
            {
              id: "u2",
              timePhase: "২০২৪",
              narrativeFunction: "resolution",
              equilibriumState: "new_equilibrium",
              summary: "৩০০ কৃষক পরিবার স্মার্ট সেচ ব্যবহার করছে।",
              actors: ["তারেক হাসান"],
              evidenceQuote: "বর্তমানে ৩০০ পরিবার সেবা নিচ্ছে।",
            },
          ],
          lessons: ["ক্ষতির পর মাঠপর্যায়ের সমস্যা বুঝে কম খরচে সমাধান তৈরি করা জরুরি।"],
        } as never;
      }
      if (params.stage === "characters") {
        return {
          characters: [{ name: "তারেক হাসান", role: "উদ্যোক্তা", psychology: "উল্লেখ নেই", sociology: "উল্লেখ নেই" }],
          setting: {
            timePeriod: "২০২০–২০২৪",
            place: "বগুড়া",
            institutionalContext: "উল্লেখ নেই",
            constraints: ["বন্যা ও সীমিত পুঁজি"],
          },
        } as never;
      }
      if (params.stage === "arc_planner") {
        return {
          storyMap: "২০২০ সালের ক্ষতির পর তারেক বগুড়ায় স্বল্পমূল্যের স্মার্ট সেচ গড়ে তুলে ২০২৪ সালে ৩০০ পরিবারে পৌঁছান।",
          scenes: [
            {
              sceneNumber: 1,
              title: "প্রথম ক্ষতি",
              beatName: "The Fall",
              purpose: "সংকটের শুরু",
              keyEvidenceIds: ["u1"],
              emotionalShift: "আশা থেকে সংকট",
            },
            {
              sceneNumber: 2,
              title: "নতুন সমাধান ও বিস্তার",
              beatName: "New Equilibrium",
              purpose: "ঘুরে দাঁড়ানো",
              keyEvidenceIds: ["u2"],
              emotionalShift: "সংকট থেকে স্থিতি",
            },
          ],
        } as never;
      }
      if (params.stage === "scene_writer") {
        return {
          scenes: [
            {
              sceneNumber: 1,
              title: "প্রথম ক্ষতি",
              context: "২০২০ সালে বগুড়ায় খামার শুরু।",
              tension: "বন্যায় ফসল ও পুঁজি ক্ষতিগ্রস্ত হয়।",
              choice: "তারেক স্বল্পমূল্যের সেচ সেন্সর পরীক্ষার সিদ্ধান্ত নেন।",
              evidence: "বন্যায় প্রথম প্রকল্প ক্ষতির মুখে পড়ে।",
              consequence: "নতুন প্রযুক্তির প্রয়োজন স্পষ্ট হয়।",
              narrativeBridges: [],
              prose: "২০২০ সালে বগুড়ায় তারেক হাসান খামার শুরু করলেও বন্যায় বড় ক্ষতির মুখে পড়েন। তখন তিনি ব্যয় কমাতে সেন্সরভিত্তিক সেচ পরীক্ষার সিদ্ধান্ত নেন।",
            },
            {
              sceneNumber: 2,
              title: "নতুন সমাধান ও বিস্তার",
              context: "স্থানীয় কৃষকদের সাথে পাইলট পরীক্ষা।",
              tension: "কম খরচে টেকসই ব্যবস্থা বজায় রাখা।",
              choice: "মাঠের তথ্যের ভিত্তিতে সেচ মডেল চূড়ান্ত করেন।",
              evidence: "বর্তমানে ৩০০ পরিবার সেবা নিচ্ছে।",
              consequence: "২০২৪ সালের মধ্যে ৩০০ কৃষক পরিবার যুক্ত হয়।",
              narrativeBridges: [],
              prose: "মাঠপর্যায়ের পরীক্ষার পর ২০২৪ সালের মধ্যে বগুড়ার ৩০০ কৃষক পরিবার তারেকের স্মার্ট সেচ ব্যবস্থা ব্যবহার শুরু করে।",
            },
          ],
        } as never;
      }
      return { passed: true, issues: [] } as never;
    };

    const startedAt = performance.now();
    const res = await runCaseStoryPipeline({
      rawInput: "২০২০ সালে বগুড়ায় আমি একটি খামার শুরু করি কিন্তু বন্যায় ক্ষতি হয়। এরপর কম খরচের সেচ সেন্সর বানিয়ে ২০২৪ সালে ৩০০ কৃষক পরিবারের কাছে পৌঁছাই।",
      structuredCaller: fakeCaller,
    });
    const elapsedMs = performance.now() - startedAt;

    // Stage 2 runs 4 calls in parallel (35ms), then arc_planner (35ms), scene_writer (35ms), reviewer (35ms) => ~140ms vs 245ms sequential
    expect(maxConcurrentCalls).toBe(4);
    expect(elapsedMs).toBeLessThan(230);
    expect(res.followUpQuestions).toEqual([]);
    expect(res.review.passed).toBe(true);

    const slotValues = buildCaseStorySlotValues({
      brief: res.brief,
      arcType: res.arcType,
      storyMap: res.storyMap,
      scenes: res.scenes,
      lessons: res.lessons,
      gaps: res.gaps,
    });
    const elements = buildInsertLayoutElements("case_story", "page-cs", 1, "agent", undefined, slotValues);
    const audit = auditLayoutQuality(elements, { maxVerticalGapPx: 32, checkPlaceholders: true });
    expect(audit.passed, JSON.stringify(audit.issues)).toBe(true);
  });

  it("overlaps presentation cover visual generation with slides and catches unverified chart numbers", async () => {
    let imageStartedBeforeSlidesFinished = false;
    let slidesFinished = false;

    const fakeCaller: PresentationStructuredCaller = async (params) => {
      await new Promise((resolve) => setTimeout(resolve, 25));
      if (params.stage === "brief") {
        return {
          title: "Q3 Revenue Review",
          subtitle: "Verified Dataset Deck",
          audience: "Board",
          goal: "Review Q3 revenue",
          durationMin: 15,
          tone: "executive",
          arc: "qbr",
          targetSlideCount: 4,
        } as never;
      }
      if (params.stage === "insights") {
        return {
          governingThought: "Enterprise led Q3 revenue at 562,800.",
          supportingPillars: ["Enterprise 562,800", "SMB 214,200"],
          claims: [
            { id: "c1", text: "Enterprise generated 562,800", confidence: "high", sourceRefs: ["ds1"] },
            { id: "c2", text: "SMB generated 214,200", confidence: "high", sourceRefs: ["ds1"] },
          ],
        } as never;
      }
      slidesFinished = true;
      return {
        slides: [
          {
            id: "s01",
            slideNumber: 1,
            layout: "title_hero",
            title: "Enterprise reached 562,800 in Q3 revenue",
            blocks: [{ id: "b1", type: "bullets", items: ["Enterprise 562,800", "SMB 214,200"] }],
            sourceRefs: ["ds1"],
            speakerNotes: "Reviewing Q3 revenue grounded in dataset ds1.",
            estimatedMinutes: 3,
            a11y: { altText: "Cover summary", contrastOk: true },
          },
          {
            id: "s02",
            slideNumber: 2,
            layout: "chart_left_text_right",
            title: "Segment breakdown confirms Enterprise lead",
            blocks: [
              {
                id: "b2",
                type: "chart",
                chartType: "bar",
                title: "Revenue by Segment",
                labels: ["Enterprise", "SMB"],
                series: [{ name: "Revenue", values: [562800, 214200] }],
                dataRef: "ds1",
              },
            ],
            sourceRefs: ["ds1"],
            speakerNotes: "Comparing Enterprise and SMB revenue.",
            estimatedMinutes: 4,
            a11y: { altText: "Segment chart", contrastOk: true },
          },
          {
            id: "s03",
            slideNumber: 3,
            layout: "closing_cta",
            title: "Approve Q4 expansion plan for Enterprise",
            blocks: [{ id: "b3", type: "bullets", items: ["Focus on Enterprise onboarding"] }],
            sourceRefs: ["brief"],
            speakerNotes: "Next steps for Q4.",
            estimatedMinutes: 2,
            a11y: { altText: "Closing CTA", contrastOk: true },
          },
        ],
      } as never;
    };

    const fakeImageGen = async () => {
      if (!slidesFinished) imageStartedBeforeSlidesFinished = true;
      await new Promise((resolve) => setTimeout(resolve, 45));
      return {
        dataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
        alt: "Editorial cover",
      };
    };

    const deck = await runPresentationPipeline({
      rawInput: "Segment,Revenue\nEnterprise,562800\nSMB,214200",
      structuredCaller: fakeCaller,
      imageGenerator: fakeImageGen,
    });

    expect(imageStartedBeforeSlidesFinished).toBe(true);
    expect(deck.qa.passed).toBe(true);
    expect(deck.qa.unverifiedNumbers).toEqual([]);
    expect(deck.slides[0]?.blocks.some((b) => b.type === "image")).toBe(true);

    // Verify deterministic QA catches fabricated chart values
    const tamperedDraft: Omit<DeckIR, "qa"> = {
      ...deck,
      slides: deck.slides.map((s) =>
        s.slideNumber === 2
          ? {
              ...s,
              blocks: [
                {
                  id: "b2_bad",
                  type: "chart",
                  chartType: "bar",
                  title: "Tampered Chart",
                  labels: ["Enterprise", "SMB"],
                  series: [{ name: "Revenue", values: [999999, 214200] }],
                  dataRef: "ds1",
                },
              ],
            }
          : s,
      ),
    };
    const tamperedQa = runDeckQA(tamperedDraft);
    expect(tamperedQa.passed).toBe(false);
    expect(tamperedQa.unverifiedNumbers).toContain("Revenue: 999999");

    const presElements = buildInsertLayoutElements(
      "presentation_deck",
      "page-pres",
      1,
      "agent",
      undefined,
      buildPresentationSlotValues(deck),
    );
    const presAudit = auditLayoutQuality(presElements, { maxVerticalGapPx: 36, checkPlaceholders: true });
    expect(presAudit.passed, JSON.stringify(presAudit.issues)).toBe(true);
  });

  it("passes deterministic spacing, compaction, Bangla line-height, and pagination checks across CV, Notes & presets", () => {
    // 1. All 6 BD CV layouts are flagged single-page
    for (const cvId of [
      "bd_modern_cv",
      "bd_executive_cv",
      "bd_ats_tech_cv",
      "bd_photo_corporate_cv",
      "bdjobs_standard_cv",
      "bd_classic_formal_cv",
    ]) {
      expect(isSinglePageLayout(cvId)).toBe(true);
    }

    // 2. Partial real CV omitting unprovided optional sections (no placeholders, no huge gaps)
    const partialRealCv = buildInsertLayoutElements("bd_modern_cv", "page-cv-real", 1, "agent", undefined, {
      heading: "Nusrat Jahan — Junior Accountant",
      texts: [
        "Phone: +880 1711-112233  |  Email: nusrat@example.com  |  Location: Dhanmondi, Dhaka",
        "",
        "CORE SKILLS\n• Accounting: Tally, MS Excel, Financial Reconciliation\n• Languages: Bangla (Native), English (Professional)",
        "",
      ],
      lists: [
        {
          items: [
            { text: "Accounts Intern — Padma Foods Ltd. (2025): Assisted with monthly ledger reconciliation and voucher filing." },
          ],
        },
        { items: [] },
      ],
      tables: [
        {
          rows: [
            ["Exam / Degree", "Board / University", "Subject / Major", "Year", "CGPA / GPA"],
            ["BBA", "University of Dhaka", "Accounting", "2024", "3.52 / 4.00"],
          ],
        },
      ],
    });

    const partialAudit = auditLayoutQuality(partialRealCv, {
      singlePage: true,
      maxVerticalGapPx: 28,
      checkPlaceholders: true,
    });
    expect(partialAudit.passed, JSON.stringify(partialAudit.issues)).toBe(true);
    expect(partialAudit.maxVerticalGap).toBeLessThanOrEqual(24);
    expect(JSON.stringify(partialRealCv)).not.toContain("30%");
    expect(JSON.stringify(partialRealCv)).not.toContain("TechVision");

    // 3. Dense BDJobs standard CV stays on 1 A4 page with zero clipped text
    const denseBdjCv = buildInsertLayoutElements("bdjobs_standard_cv", "page-bdj", 1, "agent", undefined, {
      heading: "MD. TANVIR AHMED",
      texts: [
        "Address: Mirpur-10, Dhaka-1216\nMobile: +880 1811-223344  |  Email: tanvir@example.com",
        "PASSPORT PHOTO (35 × 45 mm)",
        "CAREER OBJECTIVE\nSeeking a Software Engineer role to build reliable backend systems and data pipelines.",
        "EMPLOYMENT HISTORY\nTotal Year of Experience: 2 Years\n• Software Engineer — MetroTech BD (2024–Present): Built TypeScript APIs and PostgreSQL reporting workflows.",
        "CAREER & APPLICATION INFORMATION\nLooking For: Mid Level  |  Available For: Full Time  |  Preferred District: Dhaka",
        "SPECIALIZATION & LANGUAGES\nFields: TypeScript, Node.js, PostgreSQL, Docker\nLanguages: Bangla (Native), English (Fluent)",
      ],
      tables: [
        {
          rows: [
            ["Exam Title", "Major", "Institute", "Result", "Year", "Duration"],
            ["B.Sc. in CSE", "CSE", "BUET", "CGPA: 3.65 / 4", "2023", "4 years"],
            ["HSC", "Science", "Notre Dame College", "GPA: 5.00 / 5", "2019", "2 years"],
          ],
        },
        { rows: [] },
      ],
    });
    const denseAudit = auditLayoutQuality(denseBdjCv, {
      singlePage: true,
      maxVerticalGapPx: 28,
      checkPlaceholders: true,
    });
    expect(denseAudit.passed, JSON.stringify(denseAudit.issues)).toBe(true);

    // 4. Bangla study notes (cornell_notes + markdownToElements)
    const banglaCornell = buildInsertLayoutElements("cornell_notes", "page-notes", 1, "agent", undefined, {
      heading: "কর্নেল নোটস — নিউটনের গতিসূত্র",
      texts: [
        "বিষয়: পদার্থবিজ্ঞান ১ম পত্র | অধ্যায় ৪ | তারিখ: ০৯ ডিসেম্বর ২০২৬",
        "মূল প্রশ্ন:\n১. জড়তা কী?\n২. ভরবেগের সংরক্ষণ সূত্র কী?",
        "মূল আলোচনা:\nনিউটনের প্রথম সূত্র অনুযায়ী বাহ্যিক বল প্রয়োগ না করলে স্থির বস্তু চিরকাল স্থির থাকে এবং গতিশীল বস্তু সমবেগে চলতে থাকে।",
        "সারসংক্ষেপ:\nবল হলো এমন বাহ্যিক কারণ যা বস্তুর গতির অবস্থার পরিবর্তন ঘটায় বা ঘটাতে চায়।",
      ],
      lists: [
        {
          items: [
            { text: "জড়তা বস্তুর ভরের ওপর নির্ভর করে।" },
            { text: "বল F = ma (একক: নিউটন)।" },
          ],
        },
      ],
    });
    const notesAudit = auditLayoutQuality(banglaCornell, {
      singlePage: true,
      maxVerticalGapPx: 32,
      checkPlaceholders: true,
    });
    expect(notesAudit.passed, JSON.stringify(notesAudit.issues)).toBe(true);

    const mdNotes = markdownToElements({
      markdown: [
        "# সালোকসংশ্লেষণ নোট",
        "",
        "সবুজ উদ্ভিদ সূর্যালোকের উপস্থিতিতে শর্করা জাতীয় খাদ্য তৈরি করে।",
        "",
        "- আলোক পর্যায়: থাইলাকয়েডে ঘটে",
        "- অন্ধকার পর্যায়: স্ট্রোমায় ক্যালভিন চক্র ঘটে",
        "",
        "| পর্যায় | স্থান | উৎপাদ |",
        "| :--- | :--- | :--- |",
        "| আলোক | গ্রানা | ATP ও NADPH |",
      ].join("\n"),
      pageId: "page-md",
      existing: [],
      template: "lined",
    });
    expect(mdNotes.overflowed).toHaveLength(0);
    for (const el of mdNotes.placed) {
      expect(el.x + el.width).toBeLessThanOrEqual(PAGE_WIDTH);
      expect(el.y + el.height).toBeLessThanOrEqual(PAGE_HEIGHT);
      if (el.content.kind === "text") {
        expect(el.height).toBeGreaterThanOrEqual(56);
      }
    }

    // 5. Measured deterministic performance across all presets
    const perfStart = performance.now();
    for (const preset of INSERT_LAYOUT_PRESETS) {
      const built = buildInsertLayoutElements(preset.id, "perf-page", 1);
      const pages = splitLayoutOverflowPages(built);
      expect(pages.length).toBeGreaterThanOrEqual(1);
    }
    const perfMs = performance.now() - perfStart;
    expect(perfMs).toBeLessThan(250);
  });
});

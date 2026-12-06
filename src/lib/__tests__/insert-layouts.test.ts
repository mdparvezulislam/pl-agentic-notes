import { describe, expect, it } from "vitest";
import { ElementContentSchema, ElementStyleSchema } from "@/lib/notebooks/elements";
import { PAGE_HEIGHT, PAGE_WIDTH } from "@/lib/notebooks/geometry";
import { boxesOverlap } from "@/lib/notebooks/placement";
import {
  INSERT_LAYOUT_PRESETS,
  buildInsertLayoutElements,
  findNextSpaceY,
  positionLayoutInPageSpace,
  splitLayoutOverflowPages,
} from "@/lib/notebooks/insert-layouts";
import {
  LAYOUT_GUIDES,
  buildGuidedSuperPrompt,
  detectLayoutIdFromText,
  formatCompactSlotMapGuide,
  formatSingleLayoutSlotMap,
  formatUltraCompactSlotMapIndex,
  getInitialGuidedValues,
} from "@/lib/notebooks/layout-guides";

describe("insert-layouts", () => {
  it("builds valid, non-overlapping, in-bounds elements for every unique preset", () => {
    expect(INSERT_LAYOUT_PRESETS.length).toBeGreaterThanOrEqual(42);
    const seenIds = new Set<string>();

    for (const preset of INSERT_LAYOUT_PRESETS) {
      expect(seenIds.has(preset.id)).toBe(false);
      seenIds.add(preset.id);

      const elements = buildInsertLayoutElements(preset.id, "page-1", 1);
      expect(elements.length).toBeGreaterThan(0);

      for (let i = 0; i < elements.length; i++) {
        const el = elements[i];
        expect(el.pageId).toBe("page-1");
        expect(el.x).toBeGreaterThanOrEqual(0);
        expect(el.y).toBeGreaterThanOrEqual(0);
        expect(el.x + el.width).toBeLessThanOrEqual(PAGE_WIDTH);
        expect(el.y + el.height).toBeLessThanOrEqual(PAGE_HEIGHT);
        expect(() => ElementContentSchema.parse(el.content)).not.toThrow();
        expect(() => ElementStyleSchema.parse(el.style)).not.toThrow();

        for (let j = i + 1; j < elements.length; j++) {
          expect(boxesOverlap(el, elements[j], 2)).toBe(false);
        }
      }
    }
  });

  it("replaces placeholder slots cleanly via slotValues for AI and voice fill", () => {
    const filled = buildInsertLayoutElements(
      "campaign_planner",
      "page-1",
      1,
      "agent",
      undefined,
      {
        heading: "Sneaker Launch — Facebook Ads Plan",
        texts: ["Dhaka Youth 18-30", "Flat 25% Launch Offer"],
        lists: [{ items: [{ text: "Install Meta CAPI", checked: true }] }],
        tables: [{ rows: [["Ad Set", "Budget"], ["Retargeting", "৳1500"]] }],
      },
    );

    expect(filled[0].content).toEqual({
      kind: "text",
      text: "Sneaker Launch — Facebook Ads Plan",
      lang: "bn",
    });
    expect(filled[1].content.kind).toBe("sticky");
    if (filled[1].content.kind === "sticky") {
      expect(filled[1].content.text).toBe("Dhaka Youth 18-30");
    }
    const listEl = filled.find((e) => e.type === "list");
    expect(listEl?.content.kind).toBe("list");
    if (listEl?.content.kind === "list") {
      expect(listEl.content.items[0]?.text).toBe("Install Meta CAPI");
    }
    const tableEl = filled.find((e) => e.type === "table");
    expect(tableEl?.content.kind).toBe("table");
    if (tableEl?.content.kind === "table") {
      expect(tableEl.content.rows[1]?.[0]).toBe("Retargeting");
    }
  });

  it("supports Bangla formal application & BD CV slot replacement for voice/AI fill", () => {
    const app = buildInsertLayoutElements(
      "bangla_application",
      "page-2",
      1,
      "agent",
      undefined,
      {
        heading: "ছুটির আবেদন — ঢাকা কলেজ",
        texts: [
          "তারিখ: ০৬ ডিসেম্বর ২০২৬\\nবরাবর, অধ্যক্ষ, ঢাকা কলেজ\\nবিষয়: ৩ দিনের ছুটির আবেদন।",
          "জনাব,\\nবিনীত নিবেদন এই যে পারিবারিক কারণে ছুটি প্রয়োজন।",
          "বিনীত নিবেদক,\\nরাফি আহমেদ",
        ],
      },
    );
    expect(app[0].content.kind === "text" && app[0].content.text).toBe(
      "ছুটির আবেদন — ঢাকা কলেজ",
    );
    expect(app[1].type).toBe("divider");
    expect(app[2].content.kind === "text" && app[2].content.text).toContain("ঢাকা কলেজ");
    expect(app[2].content.kind === "text" && app[2].content.text).not.toContain("\\n");
    expect(app[3].content.kind === "text" && app[3].content.text).toContain("জনাব,\nবিনীত");
  });

  it("places a layout in the next open vertical space below existing elements", () => {
    const existing = [{ y: 64, height: 140 }]; // ends at 204
    expect(findNextSpaceY(existing)).toBe(228);

    const layout = buildInsertLayoutElements("mind_map", "page-1", 2);
    const { placed, needsNewPage } = positionLayoutInPageSpace(layout, existing);

    expect(needsNewPage).toBe(false);
    expect(Math.min(...placed.map((e) => e.y))).toBe(228);
  });

  it("requests a new page when remaining vertical space is too small", () => {
    const existing = [{ y: 64, height: 820 }]; // ends at 884
    const layout = buildInsertLayoutElements("cornell_notes", "page-1", 2);
    const { needsNewPage } = positionLayoutInPageSpace(layout, existing);

    expect(needsNewPage).toBe(true);
  });

  it("provides synchronized LAYOUT_GUIDES slotMaps and questions for all 42 presets", () => {
    for (const preset of INSERT_LAYOUT_PRESETS) {
      const guide = LAYOUT_GUIDES[preset.id];
      expect(guide, `Missing LAYOUT_GUIDES entry for ${preset.id}`).toBeDefined();
      expect(guide.fields.length, `${preset.id} needs guided fields`).toBeGreaterThanOrEqual(2);

      const els = buildInsertLayoutElements(preset.id, "page-1", 1);
      const actualTexts = els.filter(
        (e, idx) => idx > 0 && (e.type === "text" || e.type === "sticky"),
      ).length;
      const actualLists = els.filter((e) => e.type === "list").length;
      const actualTables = els.filter((e) => e.type === "table").length;
      const actualCodes = els.filter((e) => e.type === "code").length;
      const actualEquations = els.filter((e) => e.type === "equation").length;
      const actualDiagrams = els.filter((e) => e.type === "diagram").length;

      expect(guide.slotMap.texts.length, `${preset.id} texts count`).toBe(actualTexts);
      expect(guide.slotMap.lists?.length ?? 0, `${preset.id} lists count`).toBe(actualLists);
      expect(guide.slotMap.tables?.length ?? 0, `${preset.id} tables count`).toBe(actualTables);
      expect(guide.slotMap.codes?.length ?? 0, `${preset.id} codes count`).toBe(actualCodes);
      expect(guide.slotMap.equations?.length ?? 0, `${preset.id} equations count`).toBe(
        actualEquations,
      );
      expect(guide.slotMap.diagrams?.length ?? 0, `${preset.id} diagrams count`).toBe(
        actualDiagrams,
      );
    }

    const compact = formatCompactSlotMapGuide();
    expect(compact).toContain("bangla_application =>");
    expect(compact).toContain("bd_modern_cv =>");
    expect(detectLayoutIdFromText("অফিস নোটিশ তৈরি করো")).toBe("office_notice_circular");
    expect(detectLayoutIdFromText("bangla_application দিয়ে ছুটি লেখো")).toBe("bangla_application");
    expect(formatSingleLayoutSlotMap("office_notice_circular")).toContain("texts[3]");
    expect(formatUltraCompactSlotMapIndex()).toContain("office_notice_circular(");
  });

  it("prefills guided values from saved profile and builds rich bracket-free super prompts", () => {
    const prefilled = getInitialGuidedValues("bangla_application", {
      fullNameBn: "মো. রায়হান আহমেদ",
      organization: "ঢাকা সিটি কলেজ",
      phone: "01712345678",
    });
    expect(prefilled.institution).toBe("ঢাকা সিটি কলেজ");
    expect(prefilled.applicantDetails).toContain("মো. রায়হান আহমেদ");

    const prompt = buildGuidedSuperPrompt(
      "bangla_application",
      {
        recipient: "অধ্যক্ষ",
        institution: "ঢাকা সিটি কলেজ",
        subjectReason: "৩ দিনের অসুস্থতাজনিত ছুটির আবেদন",
        applicantDetails: "মো. রায়হান আহমেদ, রোল ১০৪",
      },
      { currentDate: "6 December 2026" },
    );
    expect(prompt).toContain("bangla_application");
    expect(prompt).toContain("texts[0]");
    expect(prompt).toContain("texts[1]");
    expect(prompt).toContain("texts[2]");
    expect(prompt).toContain("texts[3]");
    expect(prompt).toContain("6 December 2026");
  });

  it("reflows tall slotValues without overlap and splits overflow cleanly across A4 pages", () => {
    const built = buildInsertLayoutElements("bd_modern_cv", "page-cv", 1, "agent", undefined, {
      heading: "PARVEZ — Senior Digital Marketing Executive",
      texts: [
        "Phone: +880 1711-234567 | Email: flparvez23@gmail.com | Location: Mirpur-10, Dhaka-1216 | Portfolio: linkedin.com/in/parvez",
        "Results-driven Digital Marketing Executive with 4+ years of experience scaling Meta Ads, Google Ads, SEO, and conversion funnels for high-growth Bangladeshi e-commerce and ed-tech brands.",
        "TECHNICAL SKILLS: Meta Ads Manager, Google Ads (Search/Display/Video), SEO, GA4, GTM, Shopify, WordPress.\nTOOLS & SOFTWARE: Looker Studio, Canva, MS Excel, Mailchimp, Figma.\nSOFT SKILLS: Leadership, Strategic Planning, Data Analysis, Budget Optimization.\nLANGUAGES: English (Professional Proficiency), Bangla (Native).",
        "PERSONAL DETAILS & REFERENCE\nFather: Md. Rafiqul Islam | Mother: Parvin Begum | DOB: 15 Oct 2000 | Nationality: Bangladeshi\nReference: Tariqul Islam, Senior Marketing Manager, TechVision BD Ltd.\nDate: 06 Dec 2026 | Signature: _______________",
      ],
      lists: [
        {
          items: [
            { text: "Digital Marketing Specialist — TechVision BD Ltd. (2024–Present): Managed BDT 1.2M+ monthly Meta & Google Ads budgets, achieving 4.3x ROAS and 38% lower CPA." },
            { text: "SEO & Social Media Associate — Creative Wave Media (2022–2024): Grew organic search traffic by 145% and launched automated lead-gen funnels." },
            { text: "Junior Growth Marketer — E-Com Solutions BD (2021–2022): Executed A/B tested ad creatives and weekly KPI dashboards." },
          ],
        },
        {
          items: [
            { text: "Q4 Mega Sales Campaign 2025: Scaled Meta & TikTok ad funnel driving BDT 8.5M in revenue with 4.1x ROAS within 15 days." },
            { text: "SEO & Organic Growth Project: Boosted organic domain traffic by 120% in 6 months through technical audit and link building." },
            { text: "App Install Campaign: Delivered 100,000+ app installs at BDT 14 CPI for a leading Bangladeshi ed-tech platform." },
          ],
        },
      ],
      tables: [
        {
          rows: [
            ["Degree / Exam", "Institution / Board", "Major / Group", "Passing Year", "CGPA / Result"],
            ["BBA (Honours)", "University of Dhaka", "Marketing", "2022", "3.68 / 4.00"],
            ["HSC", "Dhaka College (Dhaka Board)", "Business Studies", "2018", "5.00 / 5.00"],
            ["SSC", "Government Laboratory High School", "Business Studies", "2016", "5.00 / 5.00"],
          ],
        },
      ],
    });

    for (let i = 0; i < built.length; i++) {
      for (let j = i + 1; j < built.length; j++) {
        expect(boxesOverlap(built[i]!, built[j]!, 2)).toBe(false);
      }
    }

    const pages = splitLayoutOverflowPages(built);
    expect(pages.length).toBeGreaterThanOrEqual(1);
    for (const pageChunk of pages) {
      for (const el of pageChunk) {
        expect(el.y + el.height).toBeLessThanOrEqual(PAGE_HEIGHT - 32);
      }
    }
  });
});

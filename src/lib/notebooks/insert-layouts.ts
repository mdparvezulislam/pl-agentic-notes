import type { ElementContent, ElementStyle, ElementType } from "@/lib/notebooks/elements";
import { PAGE_HEIGHT } from "@/lib/notebooks/geometry";

export type LayoutCategory = "Study" | "Teacher" | "Planning" | "Analysis" | "Tech" | "Daily";

export interface BuiltLayoutElement {
  id: string;
  pageId: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
  content: ElementContent;
  style: ElementStyle;
  createdBy: "user" | "agent";
}

export interface InsertLayoutPreset {
  id: string;
  name: string;
  nameBn: string;
  description: string;
  category: LayoutCategory;
  badge: string;
}

export const INSERT_LAYOUT_PRESETS: InsertLayoutPreset[] = [
  {
    id: "cornell_notes",
    name: "Cornell Study Notes",
    nameBn: "কর্নেল স্টাডি নোটস",
    description: "Cues, main lecture notes & summary",
    category: "Study",
    badge: "Study",
  },
  {
    id: "cq_mcq_sheet",
    name: "CQ & MCQ Sheet",
    nameBn: "সৃজনশীল ও MCQ শিট",
    description: "উদ্দীপক, ক-ঘ প্রশ্ন ও MCQ ছক",
    category: "Study",
    badge: "Exam",
  },
  {
    id: "formula_sheet",
    name: "Formula & Derivation",
    nameBn: "সূত্র ও সমীকরণ শিট",
    description: "KaTeX equation + variable table",
    category: "Study",
    badge: "Math",
  },
  {
    id: "exam_revision",
    name: "Exam Revision Plan",
    nameBn: "পরীক্ষার রিভিশন প্ল্যান",
    description: "Chapter checklist + weak topics table",
    category: "Study",
    badge: "Prep",
  },
  {
    id: "lab_report",
    name: "Lab / Practical Report",
    nameBn: "ল্যাব ও ব্যবহারিক রিপোর্ট",
    description: "Aim, apparatus, observation table & result",
    category: "Study",
    badge: "Lab",
  },
  {
    id: "lesson_plan",
    name: "Teacher Lesson Plan",
    nameBn: "পাঠ পরিকল্পনা (শিক্ষক)",
    description: "Objectives, timeline table & class activity",
    category: "Teacher",
    badge: "Class",
  },
  {
    id: "grading_rubric",
    name: "Grading Rubric",
    nameBn: "মূল্যায়ন ও নম্বর বণ্টন",
    description: "Criteria matrix + feedback notes",
    category: "Teacher",
    badge: "Rubric",
  },
  {
    id: "assignment_sheet",
    name: "Assignment / Homework",
    nameBn: "অ্যাসাইনমেন্ট ও হোমওয়ার্ক",
    description: "Instructions, tasks & submission checklist",
    category: "Teacher",
    badge: "Task",
  },
  {
    id: "kanban_board",
    name: "Kanban Sprint Board",
    nameBn: "কানবান প্রজেক্ট বোর্ড",
    description: "To Do, In Progress & Done columns",
    category: "Planning",
    badge: "Board",
  },
  {
    id: "weekly_planner",
    name: "Weekly Planner",
    nameBn: "সাপ্তাহিক প্ল্যানার",
    description: "7-day schedule + top priorities",
    category: "Planning",
    badge: "Planner",
  },
  {
    id: "meeting_summary",
    name: "Meeting / Lecture Notes",
    nameBn: "মিটিং ও লেকচার সামারি",
    description: "Agenda table + action checklist",
    category: "Planning",
    badge: "Notes",
  },
  {
    id: "goal_okr",
    name: "Goal & Milestone Tracker",
    nameBn: "লক্ষ্য ও মাইলফলক ট্র্যাকার",
    description: "Objective sticky + key results table",
    category: "Planning",
    badge: "OKR",
  },
  {
    id: "swot_grid",
    name: "SWOT Analysis 2×2",
    nameBn: "SWOT বিশ্লেষণ গ্রিড",
    description: "Strengths, Weaknesses, Opportunities, Threats",
    category: "Analysis",
    badge: "2×2",
  },
  {
    id: "comparison_matrix",
    name: "Pros & Cons / Matrix",
    nameBn: "তুলনামূলক ছক ও বিশ্লেষণ",
    description: "Structured comparison table + takeaway",
    category: "Analysis",
    badge: "Matrix",
  },
  {
    id: "mind_map",
    name: "Concept Mind Map",
    nameBn: "আইডিয়া ও কনসেপ্ট ম্যাপ",
    description: "Connected central hub & branches",
    category: "Analysis",
    badge: "Map",
  },
  {
    id: "tech_architecture",
    name: "System & Code Spec",
    nameBn: "সিস্টেম ডিজাইন ও কোড",
    description: "Architecture flowchart + code snippet",
    category: "Tech",
    badge: "Dev",
  },
  {
    id: "bug_report",
    name: "Bug Report & Debug Log",
    nameBn: "বাগ রিপোর্ট ও ডিবাগ লগ",
    description: "Repro steps, stack trace & fix checklist",
    category: "Tech",
    badge: "Debug",
  },
  {
    id: "api_spec",
    name: "API Endpoint Spec",
    nameBn: "API ডকুমেন্টেশন শিট",
    description: "Route params table + JSON payload example",
    category: "Tech",
    badge: "API",
  },
  {
    id: "daily_routine",
    name: "Daily Routine & Habits",
    nameBn: "দৈনিক রুটিন ও অভ্যাস",
    description: "Time blocks, habit checklist & reflection",
    category: "Daily",
    badge: "Daily",
  },
  {
    id: "book_notes",
    name: "Book / Article Notes",
    nameBn: "বই ও আর্টিকেল নোটস",
    description: "Key quotes, chapter takeaways & actions",
    category: "Daily",
    badge: "Read",
  },
];

export const LAYOUT_IDS = INSERT_LAYOUT_PRESETS.map((preset) => preset.id) as [string, ...string[]];

function makeBase(
  pageId: string,
  zIndex: number,
  x: number,
  y: number,
  width: number,
  height: number,
  type: ElementType,
  content: ElementContent,
  style: ElementStyle = {},
  createdBy: "user" | "agent" = "user",
): BuiltLayoutElement {
  return {
    id: crypto.randomUUID(),
    pageId,
    type,
    x,
    y,
    width,
    height,
    rotation: 0,
    zIndex,
    content,
    style,
    createdBy,
  };
}

/**
 * Computes the next available vertical Y coordinate below all existing elements.
 */
export function findNextSpaceY(
  existingElements: ReadonlyArray<{ y: number; height: number }>,
  defaultTopY = 64,
  gap = 24,
): number {
  if (existingElements.length === 0) return defaultTopY;
  const maxBottom = Math.max(...existingElements.map((el) => el.y + el.height));
  return Math.max(defaultTopY, Math.round(maxBottom + gap));
}

/**
 * Shifts a newly built layout into the next open vertical space on the page.
 * Signals `needsNewPage: true` when the layout does not fit in the remaining space
 * of a non-empty page.
 */
export function positionLayoutInPageSpace(
  elements: BuiltLayoutElement[],
  existingElements: ReadonlyArray<{ y: number; height: number }>,
): { placed: BuiltLayoutElement[]; needsNewPage: boolean } {
  if (elements.length === 0) return { placed: [], needsNewPage: false };
  if (existingElements.length === 0) return { placed: elements, needsNewPage: false };

  const startY = findNextSpaceY(existingElements);
  const minY = Math.min(...elements.map((el) => el.y));
  const maxBottom = Math.max(...elements.map((el) => el.y + el.height));
  const layoutHeight = maxBottom - minY;

  if (startY + layoutHeight > PAGE_HEIGHT - 44) {
    return { placed: elements, needsNewPage: true };
  }

  const deltaY = startY - minY;
  return {
    placed: elements.map((el) => ({ ...el, y: el.y + deltaY })),
    needsNewPage: false,
  };
}

/**
 * Generates a ready-to-insert multi-element layout sized to fit cleanly within
 * an A4 page (794 × 1123 px) with 48-56 px margins.
 */
export function buildInsertLayoutElements(
  layoutId: string,
  pageId: string,
  startZIndex: number,
  createdBy: "user" | "agent" = "user",
  customTitle?: string,
): BuiltLayoutElement[] {
  let z = startZIndex;
  const nextZ = () => z++;

  const el = (
    x: number,
    y: number,
    width: number,
    height: number,
    type: ElementType,
    content: ElementContent,
    style: ElementStyle = {},
  ) => makeBase(pageId, nextZ(), x, y, width, height, type, content, style, createdBy);

  const heading = (defaultText: string, lang: "bn" | "en" = "bn", color = "#1B1712") =>
    el(
      56,
      64,
      682,
      52,
      "text",
      { kind: "text", text: customTitle?.trim() || defaultText, lang },
      { fontSize: 21, fontFamily: lang === "bn" ? "bn" : "sans", color },
    );

  switch (layoutId) {
    case "cornell_notes":
      return [
        heading("Cornell Notes — Topic / বিষয়", "bn"),
        el(
          56,
          132,
          210,
          340,
          "sticky",
          {
            kind: "sticky",
            text: "Key Cues & Questions\n\n• মূল প্রশ্ন ১?\n• মূল শব্দ / সূত্র:\n• পরীক্ষার টিপস:",
            lang: "bn",
          },
          { stickyColor: "yellow", fontSize: 14 },
        ),
        el(
          282,
          132,
          456,
          340,
          "list",
          {
            kind: "list",
            variant: "bullet",
            items: [
              { text: "মূল ধারণা ও ব্যাখ্যা এখানে লিখুন…" },
              { text: "উদাহরণ এবং গুরুত্বপূর্ণ পয়েন্ট" },
              { text: "সংশ্লিষ্ট সূত্র বা রেফারেন্স" },
            ],
          },
          { fontSize: 15 },
        ),
        el(
          56,
          492,
          682,
          126,
          "sticky",
          {
            kind: "sticky",
            text: "Summary / সারসংক্ষেপ:\nএই টপিকের মূল ২-৩টি বাক্যে সারাংশ লিখুন…",
            lang: "bn",
          },
          { stickyColor: "green", fontSize: 14 },
        ),
      ];

    case "cq_mcq_sheet":
      return [
        heading("সৃজনশীল (CQ) ও MCQ অনুশীলন শিট", "bn", "#0F766E"),
        el(
          56,
          132,
          682,
          128,
          "sticky",
          {
            kind: "sticky",
            text: "উদ্দীপক (Stimulus):\nএখানে উদ্দীপক বা মূল পরিস্থিতি লিখুন…",
            lang: "bn",
          },
          { stickyColor: "blue", fontSize: 14 },
        ),
        el(
          56,
          278,
          682,
          184,
          "list",
          {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "ক) জ্ঞানমূলক প্রশ্ন (১ নম্বর)", checked: false },
              { text: "খ) অনুধাবনমূলক প্রশ্ন (২ নম্বর)", checked: false },
              { text: "গ) প্রয়োগমূলক প্রশ্ন (৩ নম্বর)", checked: false },
              { text: "ঘ) উচ্চতর দক্ষতামূলক প্রশ্ন (৪ নম্বর)", checked: false },
            ],
          },
          { fontSize: 14 },
        ),
        el(56, 480, 682, 178, "table", {
          kind: "table",
          hasHeader: true,
          rows: [
            ["নং", "MCQ প্রশ্ন", "সঠিক উত্তর", "ব্যাখ্যা"],
            ["১", "প্রশ্ন লিখুন…", "ক / খ / গ / ঘ", "সংক্ষিপ্ত নোট"],
            ["২", "প্রশ্ন লিখুন…", "ক / খ / গ / ঘ", "সংক্ষিপ্ত নোট"],
          ],
        }),
      ];

    case "formula_sheet":
      return [
        heading("Formula & Derivation Sheet — সূত্রাবলি", "bn"),
        el(56, 132, 682, 100, "equation", {
          kind: "equation",
          latex: "F = ma \\quad|\\quad v^2 = u^2 + 2as",
          displayMode: true,
        }),
        el(56, 252, 682, 192, "table", {
          kind: "table",
          hasHeader: true,
          rows: [
            ["Symbol / প্রতীক", "Meaning / অর্থ", "Unit / একক"],
            ["F", "Force (বল)", "N (Newton)"],
            ["m", "Mass (ভর)", "kg"],
            ["a", "Acceleration (ত্বরণ)", "m/s²"],
          ],
        }),
        el(
          56,
          464,
          682,
          118,
          "sticky",
          {
            kind: "sticky",
            text: "Note / শর্ত:\n• কখন এই সূত্র প্রযোজ্য এবং বিশেষ টিপস…",
            lang: "bn",
          },
          { stickyColor: "orange", fontSize: 14 },
        ),
      ];

    case "exam_revision":
      return [
        heading("Exam Revision Plan — পরীক্ষার প্রস্তুতি", "bn", "#D98324"),
        el(56, 132, 682, 210, "table", {
          kind: "table",
          hasHeader: true,
          rows: [
            ["Chapter / অধ্যায়", "Confidence (১-৫)", "Practice Done", "Notes"],
            ["অধ্যায় ১", "৩ / ৫", "MCQ + CQ", "সূত্র রিভিশন বাকি"],
            ["অধ্যায় ২", "৪ / ৫", "হ্যাঁ", ""],
            ["অধ্যায় ৩", "২ / ৫", "না", "আবার পড়তে হবে"],
          ],
        }),
        el(56, 362, 682, 164, "list", {
          kind: "list",
          variant: "checklist",
          items: [
            { text: "বিগত বছরের বোর্ড প্রশ্ন সমাধান", checked: false },
            { text: "সব সূত্র এক নজরে রিভিশন", checked: false },
            { text: "মডেল টেস্ট (সময় ধরে)", checked: false },
          ],
        }),
      ];

    case "lab_report":
      return [
        heading("Lab / Practical Report — ব্যবহারিক খাতা", "bn", "#0F766E"),
        el(
          56,
          132,
          682,
          112,
          "sticky",
          {
            kind: "sticky",
            text: "পরীক্ষণের নাম (Aim):\nযন্ত্রপাতি (Apparatus): ",
            lang: "bn",
          },
          { stickyColor: "blue", fontSize: 14 },
        ),
        el(56, 264, 682, 188, "table", {
          kind: "table",
          hasHeader: true,
          rows: [
            ["পর্যবেক্ষণ নং", "পাঠ ১ (Reading 1)", "পাঠ ২ (Reading 2)", "গড় (Mean)"],
            ["১", "", "", ""],
            ["২", "", "", ""],
            ["৩", "", "", ""],
          ],
        }),
        el(
          56,
          472,
          682,
          118,
          "sticky",
          {
            kind: "sticky",
            text: "ফলাফল ও সতর্কতা (Result & Precautions):\n• ",
            lang: "bn",
          },
          { stickyColor: "green", fontSize: 14 },
        ),
      ];

    case "lesson_plan":
      return [
        heading("Teacher Lesson Plan — পাঠ পরিকল্পনা", "bn", "#0F766E"),
        el(
          56,
          132,
          682,
          112,
          "sticky",
          {
            kind: "sticky",
            text: "Class / শ্রেণি:   |   Subject / বিষয়:   |   Duration: ৪৫ মিনিট\nশিখনফল (Learning Objectives): এই ক্লাস শেষে শিক্ষার্থীরা…",
            lang: "bn",
          },
          { stickyColor: "yellow", fontSize: 14 },
        ),
        el(56, 264, 682, 196, "table", {
          kind: "table",
          hasHeader: true,
          rows: [
            ["সময়", "ধাপ (Stage)", "শিক্ষকের কার্যক্রম", "উপকরণ"],
            ["০-৫ মি.", "পূর্বজ্ঞান যাচাই", "প্রশ্নোত্তর ও ভূমিকা", "বোর্ড"],
            ["৫-৩০ মি.", "মূল আলোচনা", "উদাহরণসহ ব্যাখ্যা", "ডায়াগ্রাম / স্লাইড"],
            ["৩০-৪৫ মি.", "মূল্যায়ন ও বাড়ির কাজ", "কুইজ / অনুশীলনী", "ওয়ার্কশিট"],
          ],
        }),
        el(56, 480, 682, 136, "list", {
          kind: "list",
          variant: "checklist",
          items: [
            { text: "প্রয়োজনীয় হ্যান্ডআউট বা প্রশ্ন প্রস্তুত", checked: false },
            { text: "বাড়ির কাজ (Homework) নির্ধারণ", checked: false },
          ],
        }),
      ];

    case "grading_rubric":
      return [
        heading("Grading Rubric — মূল্যায়ন ছক", "bn", "#7C3AED"),
        el(56, 132, 682, 236, "table", {
          kind: "table",
          hasHeader: true,
          rows: [
            ["Criteria / মানদণ্ড", "Excellent (Full)", "Good (75%)", "Needs Work (50%)"],
            ["Concept Clarity / ধারণা", "স্পষ্ট ও নির্ভুল", "মোটামুটি সঠিক", "অস্পষ্ট"],
            ["Presentation / উপস্থাপনা", "গোছানো ও চিত্রসহ", "পরিচ্ছন্ন", "অগোছালো"],
            ["Examples / উদাহরণ", "সঠিক ও প্রাসঙ্গিক", "১টি উদাহরণ", "উদাহরণ নেই"],
          ],
        }),
        el(
          56,
          388,
          682,
          120,
          "sticky",
          {
            kind: "sticky",
            text: "Teacher Feedback / মন্তব্য:\n• ভালো দিক:\n• উন্নতির জায়গা:",
            lang: "bn",
          },
          { stickyColor: "purple", fontSize: 14 },
        ),
      ];

    case "assignment_sheet":
      return [
        heading("Assignment / Homework Brief", "bn", "#2563EB"),
        el(
          56,
          132,
          682,
          120,
          "sticky",
          {
            kind: "sticky",
            text: "Submission Deadline / জমা দেওয়ার তারিখ:\nনির্দেশনা (Instructions): পরিষ্কারভাবে সমাধান করে জমা দিতে হবে।",
            lang: "bn",
          },
          { stickyColor: "blue", fontSize: 14 },
        ),
        el(56, 284, 682, 180, "list", {
          kind: "list",
          variant: "ordered",
          items: [
            { text: "প্রথম প্রশ্ন / কাজ এখানে লিখুন…" },
            { text: "দ্বিতীয় প্রশ্ন / কাজ এখানে লিখুন…" },
            { text: "তৃতীয় প্রশ্ন / কাজ এখানে লিখুন…" },
          ],
        }),
      ];

    case "kanban_board":
      return [
        heading("Kanban Sprint Board — প্রজেক্ট বোর্ড", "bn"),
        el(
          56,
          132,
          216,
          240,
          "sticky",
          {
            kind: "sticky",
            text: "TO DO / করণীয়\n\n• Task 1\n• Task 2\n• Task 3",
            lang: "bn",
          },
          { stickyColor: "yellow", fontSize: 14 },
        ),
        el(
          289,
          132,
          216,
          240,
          "sticky",
          {
            kind: "sticky",
            text: "IN PROGRESS / চলমান\n\n• Active task 1\n• Review item",
            lang: "bn",
          },
          { stickyColor: "blue", fontSize: 14 },
        ),
        el(
          522,
          132,
          216,
          240,
          "sticky",
          {
            kind: "sticky",
            text: "DONE / সম্পন্ন\n\n• Completed task 1\n• Verified milestone",
            lang: "bn",
          },
          { stickyColor: "green", fontSize: 14 },
        ),
        el(56, 392, 682, 140, "list", {
          kind: "list",
          variant: "checklist",
          items: [
            { text: "Next milestone check / পরবর্তী ধাপ", checked: false },
            { text: "Team sync & blocker review", checked: false },
          ],
        }),
      ];

    case "weekly_planner":
      return [
        heading("Weekly Planner — সাপ্তাহিক পরিকল্পনা", "bn", "#2563EB"),
        el(56, 132, 682, 272, "table", {
          kind: "table",
          hasHeader: true,
          rows: [
            ["Day / বার", "Morning / সকাল", "Afternoon / বিকাল", "Evening / সন্ধ্যা"],
            ["রবি / Sun", "", "", ""],
            ["সোম / Mon", "", "", ""],
            ["মঙ্গল / Tue", "", "", ""],
            ["বুধ / Wed", "", "", ""],
            ["বৃহঃ / Thu", "", "", ""],
          ],
        }),
        el(56, 424, 682, 152, "list", {
          kind: "list",
          variant: "checklist",
          items: [
            { text: "Top Priority 1 / সপ্তাহের প্রধান লক্ষ্য ১", checked: false },
            { text: "Top Priority 2 / প্রধান লক্ষ্য ২", checked: false },
            { text: "Weekly Review / সপ্তাহ শেষে পর্যালোচনা", checked: false },
          ],
        }),
      ];

    case "meeting_summary":
      return [
        heading("Meeting / Lecture Summary", "bn"),
        el(56, 132, 682, 172, "table", {
          kind: "table",
          hasHeader: true,
          rows: [
            ["Topic / বিষয়", "Key Decision / মূল সিদ্ধান্ত", "Owner / দায়িত্ব"],
            ["Agenda 1", "Summary note…", "Name"],
            ["Agenda 2", "Summary note…", "Name"],
          ],
        }),
        el(56, 324, 682, 160, "list", {
          kind: "list",
          variant: "checklist",
          items: [
            { text: "Action item 1 — করণীয় কাজ ১", checked: false },
            { text: "Action item 2 — করণীয় কাজ ২", checked: false },
            { text: "Follow-up date নির্ধারণ", checked: false },
          ],
        }),
      ];

    case "goal_okr":
      return [
        heading("Goal & Milestone Tracker — লক্ষ্য নির্ধারণ", "bn", "#0F766E"),
        el(
          56,
          132,
          682,
          104,
          "sticky",
          {
            kind: "sticky",
            text: "Main Objective / মূল লক্ষ্য:\nএই মাসে বা সেমিস্টারে আমি কী অর্জন করতে চাই…",
            lang: "bn",
          },
          { stickyColor: "green", fontSize: 14 },
        ),
        el(56, 256, 682, 196, "table", {
          kind: "table",
          hasHeader: true,
          rows: [
            ["Key Result / মাইলফলক", "Target / লক্ষ্য", "Progress", "Due Date"],
            ["ধাপ ১", "১০০%", "০%", ""],
            ["ধাপ ২", "১০০%", "০%", ""],
            ["ধাপ ৩", "১০০%", "০%", ""],
          ],
        }),
      ];

    case "swot_grid":
      return [
        heading("SWOT Analysis — সবলতা ও দুর্বলতা বিশ্লেষণ", "bn"),
        el(
          56,
          132,
          332,
          200,
          "sticky",
          { kind: "sticky", text: "Strengths (সবলতা)\n\n• \n• ", lang: "bn" },
          { stickyColor: "green", fontSize: 14 },
        ),
        el(
          406,
          132,
          332,
          200,
          "sticky",
          { kind: "sticky", text: "Weaknesses (দুর্বলতা)\n\n• \n• ", lang: "bn" },
          { stickyColor: "orange", fontSize: 14 },
        ),
        el(
          56,
          350,
          332,
          200,
          "sticky",
          { kind: "sticky", text: "Opportunities (সুযোগ)\n\n• \n• ", lang: "bn" },
          { stickyColor: "blue", fontSize: 14 },
        ),
        el(
          406,
          350,
          332,
          200,
          "sticky",
          { kind: "sticky", text: "Threats (ঝুঁকি)\n\n• \n• ", lang: "bn" },
          { stickyColor: "pink", fontSize: 14 },
        ),
      ];

    case "comparison_matrix":
      return [
        heading("Comparison Matrix — তুলনামূলক ছক", "bn"),
        el(56, 132, 682, 220, "table", {
          kind: "table",
          hasHeader: true,
          rows: [
            ["Criteria / মানদণ্ড", "Option A / বিকল্প ক", "Option B / বিকল্প খ"],
            ["Cost / খরচ", "", ""],
            ["Speed / গতি", "", ""],
            ["Pros / সুবিধা", "", ""],
            ["Cons / অসুবিধা", "", ""],
          ],
        }),
        el(
          56,
          372,
          682,
          118,
          "sticky",
          {
            kind: "sticky",
            text: "Final Verdict / চূড়ান্ত সিদ্ধান্ত:\nকোন অপশনটি সেরা এবং কেন…",
            lang: "bn",
          },
          { stickyColor: "purple", fontSize: 14 },
        ),
      ];

    case "mind_map":
      return [
        heading("Concept Mind Map — আইডিয়া ম্যাপ", "bn", "#0F766E"),
        el(56, 132, 682, 290, "diagram", {
          kind: "diagram",
          title: "Central Concept Hub",
          nodes: [
            { id: "hub", label: "মূল ধারণা / Core Idea", x: 240, y: 24, width: 180, height: 56 },
            { id: "b1", label: "শাখা ১ / Branch A", x: 24, y: 140, width: 168, height: 52 },
            { id: "b2", label: "শাখা ২ / Branch B", x: 246, y: 140, width: 168, height: 52 },
            { id: "b3", label: "শাখা ৩ / Branch C", x: 468, y: 140, width: 168, height: 52 },
          ],
          edges: [
            { from: "hub", to: "b1" },
            { from: "hub", to: "b2" },
            { from: "hub", to: "b3" },
          ],
        }),
      ];

    case "bug_report":
      return [
        heading("Bug Report & Debug Log", "en", "#DC2626"),
        el(
          56,
          132,
          682,
          120,
          "sticky",
          {
            kind: "sticky",
            text: "Symptom / Expected vs Actual:\n• Expected:\n• Actual:",
            lang: "en",
          },
          { stickyColor: "pink", fontSize: 14 },
        ),
        el(56, 272, 682, 168, "code", {
          kind: "code",
          language: "typescript",
          code: "// Stack trace or failing repro snippet\nthrow new Error('Unexpected state in handler');",
        }),
        el(56, 460, 682, 148, "list", {
          kind: "list",
          variant: "checklist",
          items: [
            { text: "Reproduce locally with minimal test case", checked: false },
            { text: "Identify root cause & apply fix", checked: false },
            { text: "Add regression test & verify", checked: false },
          ],
        }),
      ];

    case "api_spec":
      return [
        heading("API Endpoint Specification", "en", "#2563EB"),
        el(56, 132, 682, 188, "table", {
          kind: "table",
          hasHeader: true,
          rows: [
            ["Field", "Type", "Required", "Description"],
            ["Authorization", "Bearer JWT", "Yes", "User session token"],
            ["id", "string (uuid)", "Yes", "Resource identifier"],
            ["limit", "number", "No", "Max items (default 20)"],
          ],
        }),
        el(56, 340, 682, 176, "code", {
          kind: "code",
          language: "json",
          code: '{\n  "ok": true,\n  "data": {\n    "id": "00000000-0000-0000-0000-000000000000",\n    "status": "ready"\n  }\n}',
        }),
      ];

    case "daily_routine":
      return [
        heading("Daily Routine & Habit Tracker — দৈনিক রুটিন", "bn", "#D98324"),
        el(56, 132, 682, 224, "table", {
          kind: "table",
          hasHeader: true,
          rows: [
            ["সময় (Time)", "কাজ (Task / Focus Block)", "Done?"],
            ["সকাল ৬:০০ - ৮:০০", "ফজর, ব্যায়াম ও সকালের পড়া", "☐"],
            ["সকাল ৯:০০ - ১:০০", "মূল পড়া / প্রজেক্ট ওয়ার্ক", "☐"],
            ["বিকাল ৪:০০ - ৬:০০", "রিভিশন ও অনুশীলন", "☐"],
            ["রাত ৮:০০ - ১০:০০", "আগামীকালের প্রস্তুতি", "☐"],
          ],
        }),
        el(56, 376, 682, 160, "list", {
          kind: "list",
          variant: "checklist",
          items: [
            { text: "পানি পান ও স্বাস্থ্যকর খাবার", checked: false },
            { text: "কমপক্ষে ২ ঘণ্টা ফোকাসড স্টাডি / কাজ", checked: false },
            { text: "দিনের শেষে ১০ মিনিট আত্মমূল্যায়ন", checked: false },
          ],
        }),
      ];

    case "book_notes":
      return [
        heading("Book / Article Notes — বই ও পাঠ নোটস", "bn", "#7C3AED"),
        el(
          56,
          132,
          682,
          112,
          "sticky",
          {
            kind: "sticky",
            text: "Title / Author:\nমূল প্রতিপাদ্য (Core Thesis):",
            lang: "bn",
          },
          { stickyColor: "yellow", fontSize: 14 },
        ),
        el(56, 264, 682, 172, "list", {
          kind: "list",
          variant: "bullet",
          items: [
            { text: "Key Insight 1 / গুরুত্বপূর্ণ শিক্ষা ১…" },
            { text: "Key Insight 2 / গুরুত্বপূর্ণ শিক্ষা ২…" },
            { text: "Memorable Quote / প্রিয় উক্তি…" },
          ],
        }),
        el(
          56,
          456,
          682,
          118,
          "sticky",
          {
            kind: "sticky",
            text: "Actionable Takeaway / বাস্তব জীবনে প্রয়োগ:\n• ",
            lang: "bn",
          },
          { stickyColor: "green", fontSize: 14 },
        ),
      ];

    case "tech_architecture":
    default:
      return [
        heading("System Architecture & Code Note", "en"),
        el(56, 132, 682, 200, "diagram", {
          kind: "diagram",
          title: "Request Flow",
          nodes: [
            { id: "client", label: "Client / UI", x: 20, y: 36, width: 156, height: 54 },
            { id: "api", label: "API / Worker", x: 240, y: 36, width: 156, height: 54 },
            { id: "db", label: "Database / Cache", x: 460, y: 36, width: 170, height: 54 },
          ],
          edges: [
            { from: "client", to: "api" },
            { from: "api", to: "db" },
          ],
        }),
        el(56, 352, 682, 180, "code", {
          kind: "code",
          language: "typescript",
          code: "export async function handleRequest(input: unknown) {\n  // Validate at the boundary, then execute\n  return { ok: true, data: input };\n}",
        }),
      ];
  }
}

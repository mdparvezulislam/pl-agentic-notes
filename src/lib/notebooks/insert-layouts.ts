import { z } from "zod";
import type { ElementContent, ElementStyle, ElementType } from "@/lib/notebooks/elements";
import { PAGE_HEIGHT } from "@/lib/notebooks/geometry";

export type LayoutCategory =
  | "Career"
  | "Office"
  | "Study"
  | "Teacher"
  | "Business"
  | "Planning"
  | "Analysis"
  | "Tech"
  | "Daily";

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
  structure: string;
  category: LayoutCategory;
  badge: string;
}

const SlotListItemSchema = z.union([
  z.object({
    text: z.string().min(1).max(600),
    checked: z.boolean().optional(),
  }),
  z
    .string()
    .min(1)
    .max(600)
    .transform((text) => ({ text })),
]);

const SlotTableRowSchema = z.union([
  z.array(z.string().max(400)).min(1).max(8),
  z
    .string()
    .min(1)
    .max(2000)
    .transform((row) =>
      row
        .split("|")
        .map((cell) => cell.trim())
        .filter((cell, idx, arr) => !(cell === "" && (idx === 0 || idx === arr.length - 1))),
    ),
]);

const SlotDiagramNodeSchema = z.union([
  z.object({
    id: z.string().optional(),
    label: z.string().min(1).max(80),
  }),
  z
    .string()
    .min(1)
    .max(80)
    .transform((label) => ({ label })),
]);

export const LayoutSlotValuesSchema = z.object({
  heading: z.string().min(1).max(160).optional(),
  texts: z.array(z.string().max(4000)).max(12).optional(),
  lists: z
    .array(
      z.object({
        items: z.array(SlotListItemSchema).min(1).max(20),
      }),
    )
    .max(6)
    .optional(),
  tables: z
    .array(
      z.object({
        rows: z.array(SlotTableRowSchema).min(1).max(15),
      }),
    )
    .max(4)
    .optional(),
  codes: z
    .array(
      z.object({
        code: z.string().max(4000),
        language: z.string().min(1).max(40).optional(),
      }),
    )
    .max(4)
    .optional(),
  equations: z
    .array(
      z.object({
        latex: z.string().min(1).max(1000),
      }),
    )
    .max(4)
    .optional(),
  diagrams: z
    .array(
      z.object({
        title: z.string().max(120).optional(),
        nodes: z.array(SlotDiagramNodeSchema).min(1).max(8).optional(),
      }),
    )
    .max(2)
    .optional(),
});

export type LayoutSlotValues = z.infer<typeof LayoutSlotValuesSchema>;

export const INSERT_LAYOUT_PRESETS: InsertLayoutPreset[] = [
  {
    id: "cornell_notes",
    name: "Cornell Study Notes",
    nameBn: "কর্নেল স্টাডি নোটস",
    description: "Topic banner, split cues column, lecture area & summary",
    structure: "Banner · 2-Col Split · Summary",
    category: "Study",
    badge: "Study",
  },
  {
    id: "cq_mcq_sheet",
    name: "CQ & MCQ Exam Sheet",
    nameBn: "সৃজনশীল ও MCQ শিট",
    description: "Stimulus, 2-col ক-ঘ questions, OMR table & score box",
    structure: "Stimulus · 2-Col CQ · OMR + Score",
    category: "Study",
    badge: "Exam",
  },
  {
    id: "formula_sheet",
    name: "Formula & Derivation",
    nameBn: "সূত্র ও সমীকরণ শিট",
    description: "Dual KaTeX equations, variable units, worked example & tips",
    structure: "2× Equation · Units · Example",
    category: "Study",
    badge: "Math",
  },
  {
    id: "exam_revision",
    name: "Exam Revision Plan",
    nameBn: "পরীক্ষার রিভিশন প্ল্যান",
    description: "Mastery table, priority checklist, weak log & review flow",
    structure: "Matrix · 2-Col List/Notes · Flow",
    category: "Study",
    badge: "Prep",
  },
  {
    id: "lab_report",
    name: "Lab / Practical Report",
    nameBn: "ল্যাব ও ব্যবহারিক রিপোর্ট",
    description: "Aim + apparatus split, procedure diagram, readings & result",
    structure: "2-Col Setup · Flow · Readings",
    category: "Study",
    badge: "Lab",
  },
  {
    id: "lesson_plan",
    name: "Teacher Lesson Plan",
    nameBn: "পাঠ পরিকল্পনা (শিক্ষক)",
    description: "3-card meta strip, 45-min timeline, activity & homework",
    structure: "3-Col Meta · Timeline · Activity",
    category: "Teacher",
    badge: "Class",
  },
  {
    id: "grading_rubric",
    name: "Grading Rubric",
    nameBn: "মূল্যায়ন ও নম্বর বণ্টন",
    description: "Scale header, criteria rubric, 3-col feedback & sign-off",
    structure: "Scale · Rubric · 3-Col Feedback",
    category: "Teacher",
    badge: "Rubric",
  },
  {
    id: "assignment_sheet",
    name: "Worksheet & Homework",
    nameBn: "ওয়ার্কশিট ও হোমওয়ার্ক",
    description: "Instructions banner, 2-col tasks + answer space & grading",
    structure: "Brief · 2-Col Tasks/Work · Score",
    category: "Teacher",
    badge: "Task",
  },
  {
    id: "project_brief",
    name: "Client Project Proposal",
    nameBn: "ক্লায়েন্ট প্রজেক্ট প্রপোজাল",
    description: "Goal + deliverables, delivery workflow, pricing & sign-off",
    structure: "2-Col Scope · Workflow · Pricing",
    category: "Business",
    badge: "Client",
  },
  {
    id: "campaign_planner",
    name: "Ads & Marketing Campaign",
    nameBn: "বিজ্ঞাপন ও মার্কেটিং প্ল্যান",
    description: "3-col audience/hook/funnel, ad copy, landing checklist & KPIs",
    structure: "3-Col Hook · Copy/LP · KPI Table",
    category: "Business",
    badge: "Ads",
  },
  {
    id: "invoice_quote",
    name: "Invoice / Price Quotation",
    nameBn: "ইনভয়েস ও কোটেশন শিট",
    description: "From/Bill-to headers, itemized billing table & bKash/bank terms",
    structure: "2-Col Party · Bill Table · Terms",
    category: "Business",
    badge: "Billing",
  },
  {
    id: "meeting_summary",
    name: "Meeting & Action Notes",
    nameBn: "মিটিং ও অ্যাকশন সামারি",
    description: "Attendees strip, notes vs decisions split & owners table",
    structure: "Meta · 2-Col Notes/Decisions · Owners",
    category: "Business",
    badge: "Meeting",
  },
  {
    id: "kanban_board",
    name: "Kanban Sprint Board",
    nameBn: "কানবান প্রজেক্ট বোর্ড",
    description: "3 tall workflow columns, sprint checklist, blockers & check-ins",
    structure: "3-Col Board · Blocker · Table",
    category: "Planning",
    badge: "Board",
  },
  {
    id: "weekly_planner",
    name: "7-Day Weekly Planner",
    nameBn: "সাপ্তাহিক প্ল্যানার",
    description: "Weekly theme, full Sun-Sat schedule & 2-col priorities/wins",
    structure: "Focus · 7-Day Grid · 2-Col Review",
    category: "Planning",
    badge: "Planner",
  },
  {
    id: "goal_okr",
    name: "Goal & OKR Roadmap",
    nameBn: "লক্ষ্য ও OKR রোডম্যাপ",
    description: "North Star banner, milestone flow, KR metrics & habits/risks",
    structure: "Goal · Flow Diagram · KR · Risks",
    category: "Planning",
    badge: "OKR",
  },
  {
    id: "swot_grid",
    name: "SWOT Analysis 2×2",
    nameBn: "SWOT বিশ্লেষণ গ্রিড",
    description: "4-quadrant strengths/weaknesses/opportunities/threats + action",
    structure: "2×2 Matrix · Action Checklist",
    category: "Analysis",
    badge: "2×2",
  },
  {
    id: "comparison_matrix",
    name: "Decision & Pros/Cons",
    nameBn: "সিদ্ধান্ত ও তুলনামূলক ছক",
    description: "Decision framing, green/pink Pros-Cons split, scoring & verdict",
    structure: "Pros/Cons 2-Col · Matrix · Verdict",
    category: "Analysis",
    badge: "Matrix",
  },
  {
    id: "mind_map",
    name: "Concept Mind Map",
    nameBn: "আইডিয়া ও কনসেপ্ট ম্যাপ",
    description: "Hub-and-spoke diagram, 2-col branch deep-dives & synthesis",
    structure: "Hub Map · 2-Col Branches · Synthesis",
    category: "Analysis",
    badge: "Map",
  },
  {
    id: "tech_architecture",
    name: "System Architecture Spec",
    nameBn: "সিস্টেম ডিজাইন ও আর্কিটেকচার",
    description: "Request diagram, code contract + route table split & ops list",
    structure: "Flow · Code/Table Split · Ops",
    category: "Tech",
    badge: "Dev",
  },
  {
    id: "bug_report",
    name: "Bug & Root-Cause Log",
    nameBn: "বাগ রিপোর্ট ও ডিবাগ লগ",
    description: "Expected vs actual split, stack trace code, repro & verify",
    structure: "2-Col Diff · Trace · Repro/Fix",
    category: "Tech",
    badge: "Debug",
  },
  {
    id: "api_spec",
    name: "REST API Contract",
    nameBn: "API ডকুমেন্টেশন শিট",
    description: "Endpoint schema table, request/response JSON pair & errors",
    structure: "Params · 2-Col JSON · Error Codes",
    category: "Tech",
    badge: "API",
  },
  {
    id: "daily_routine",
    name: "Daily Focus & Journal",
    nameBn: "দৈনিক রুটিন ও জার্নাল",
    description: "Morning focus, hourly time-blocks, habits/gratitude & next day",
    structure: "Intention · Schedule · 2-Col Habits",
    category: "Daily",
    badge: "Daily",
  },
  {
    id: "book_notes",
    name: "Book & Video Digest",
    nameBn: "বই ও ভিডিও নোটস",
    description: "Thesis/quotes 2-col top, numbered takeaways, critique & actions",
    structure: "2-Col Thesis/Quote · List · Actions",
    category: "Daily",
    badge: "Read",
  },
  {
    id: "budget_tracker",
    name: "Monthly Budget & Expense",
    nameBn: "মাসিক আয়-ব্যয় ও সেভিংস",
    description: "3-col income/bills/savings cards, ledger table & cutbacks",
    structure: "3-Col KPIs · Ledger · Bills/Save",
    category: "Daily",
    badge: "Money",
  },
  {
    id: "bd_modern_cv",
    name: "Modern BD CV / Resume",
    nameBn: "প্রফেশনাল সিভি / রেজুমে",
    description: "Contact banner, objective, skills, experience & SSC–Honours GPA table",
    structure: "Banner · Skills · Experience · GPA Table",
    category: "Career",
    badge: "CV",
  },
  {
    id: "bd_biodata",
    name: "BD Job / Personal Bio-Data",
    nameBn: "সরকারি ও বেসরকারি বায়োডাটা",
    description: "Bilingual personal info table, academic records, skills & signature",
    structure: "Personal Table · Education · Declaration",
    category: "Career",
    badge: "Bio-Data",
  },
  {
    id: "cover_letter_bd",
    name: "Job Cover Letter",
    nameBn: "চাকরির আবেদন ও কভার লেটার",
    description: "Formal To/Subject, 3-part pitch, enclosures checklist & signature",
    structure: "Recipient · Letter Body · Enclosures",
    category: "Career",
    badge: "Letter",
  },
  {
    id: "bangla_application",
    name: "Bangla Formal Application",
    nameBn: "আনুষ্ঠানিক বাংলা আবেদনপত্র",
    description: "প্রচলিত বাংলা ফরম্যাট (বরাবর, বিষয়, জনাব, সংযুক্তি ও বিনীত নিবেদক)",
    structure: "বরাবর · বিষয় · মূল আবেদন · বিনীত",
    category: "Career",
    badge: "আবেদন",
  },
  {
    id: "english_application",
    name: "Official Leave / Request",
    nameBn: "অফিস ছুটি / আনুষ্ঠানিক চিঠি",
    description: "Leave or official request with handover table & HR approval box",
    structure: "Header · Body · Handover · Approval",
    category: "Career",
    badge: "Leave",
  },
  {
    id: "noc_experience_cert",
    name: "Experience / NOC Certificate",
    nameBn: "অভিজ্ঞতা সনদ / এনওসি",
    description: "Official letterhead, To Whom It May Concern, employee table & seal",
    structure: "Letterhead · Body · Record · Seal",
    category: "Career",
    badge: "Cert/NOC",
  },
  {
    id: "cash_memo_voucher",
    name: "Cash Memo / Voucher (৳)",
    nameBn: "ক্যাশ মেমো ও পেমেন্ট ভাউচার",
    description: "Payee/memo cards, BDT itemized ledger, amount in words & signatures",
    structure: "Bill To/Info · BDT Table · In Words · Sign",
    category: "Office",
    badge: "৳ Memo",
  },
  {
    id: "rent_service_agreement",
    name: "Rent / Service Agreement",
    nameBn: "বাড়িভাড়া / সার্ভিস চুক্তিপত্র",
    description: "2-party NID cards, rent/deposit BDT table, numbered terms & witnesses",
    structure: "Parties · Terms Table · Rules · Witness",
    category: "Office",
    badge: "চুক্তি",
  },
  {
    id: "office_notice_circular",
    name: "Office Notice / Circular",
    nameBn: "অফিস নোটিশ ও সার্কুলার",
    description: "Ref/Date bar, announcement body, directives checklist & Copy-To",
    structure: "Memo Ref · Notice · Checklist · Copy-To",
    category: "Office",
    badge: "নোটিশ",
  },
  {
    id: "daily_attendance_handover",
    name: "Staff Attendance & Shift Log",
    nameBn: "দৈনিক হাজিরা ও শিফট হ্যান্ডওভার",
    description: "Shift info bar, staff in/out table, urgent pending tasks & sign-off",
    structure: "Shift Info · Attendance Table · Handover",
    category: "Office",
    badge: "Shift Log",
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

/** Computes the next available vertical Y coordinate below all existing elements. */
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
 * Applies AI/Voice-supplied slot overrides cleanly onto any layout skeleton
 * without breaking column coordinates or exceeding page bounds.
 */
function applySlotValues(
  elements: BuiltLayoutElement[],
  slotValues: LayoutSlotValues | undefined,
): BuiltLayoutElement[] {
  if (!slotValues) return elements;

  let textIdx = 0;
  let listIdx = 0;
  let tableIdx = 0;
  let codeIdx = 0;
  let eqIdx = 0;
  let diagIdx = 0;

  return elements.map((item, idx) => {
    if (idx === 0 && item.content.kind === "text" && slotValues.heading?.trim()) {
      return {
        ...item,
        content: { ...item.content, text: slotValues.heading.trim() },
      };
    }

    if (idx > 0 && (item.content.kind === "text" || item.content.kind === "sticky")) {
      const replacement = slotValues.texts?.[textIdx++];
      if (typeof replacement === "string" && replacement.trim()) {
        return {
          ...item,
          content:
            item.content.kind === "sticky"
              ? { ...item.content, text: replacement.trim() }
              : { ...item.content, text: replacement.trim() },
        };
      }
      return item;
    }

    if (item.content.kind === "list") {
      const replacement = slotValues.lists?.[listIdx++];
      if (replacement && replacement.items.length > 0) {
        return {
          ...item,
          content: {
            ...item.content,
            items: replacement.items.map((entry) => ({
              text: entry.text,
              ...(item.content.kind === "list" && item.content.variant === "checklist"
                ? { checked: "checked" in entry ? Boolean(entry.checked) : false }
                : {}),
            })),
          },
        };
      }
      return item;
    }

    if (item.content.kind === "table") {
      const replacement = slotValues.tables?.[tableIdx++];
      if (replacement && replacement.rows.length > 0) {
        return {
          ...item,
          content: { ...item.content, rows: replacement.rows },
        };
      }
      return item;
    }

    if (item.content.kind === "code") {
      const replacement = slotValues.codes?.[codeIdx++];
      if (replacement) {
        return {
          ...item,
          content: {
            kind: "code",
            code: replacement.code,
            language: replacement.language ?? item.content.language,
          },
        };
      }
      return item;
    }

    if (item.content.kind === "equation") {
      const replacement = slotValues.equations?.[eqIdx++];
      if (replacement) {
        return {
          ...item,
          content: {
            ...item.content,
            latex: replacement.latex,
          },
        };
      }
      return item;
    }

    if (item.content.kind === "diagram") {
      const replacement = slotValues.diagrams?.[diagIdx++];
      if (replacement) {
        const updatedNodes = item.content.nodes.map((node, nodeIdx) => ({
          ...node,
          label: replacement.nodes?.[nodeIdx]?.label ?? node.label,
        }));
        return {
          ...item,
          content: {
            ...item.content,
            title: replacement.title ?? item.content.title,
            nodes: updatedNodes,
          },
        };
      }
      return item;
    }

    return item;
  });
}

/**
 * Generates a ready-to-insert multi-element layout sized to fit cleanly within
 * an A4 page (794 × 1123 px) with 48-56 px margins and zero internal overlap.
 */
export function buildInsertLayoutElements(
  layoutId: string,
  pageId: string,
  startZIndex: number,
  createdBy: "user" | "agent" = "user",
  customTitle?: string,
  slotValues?: LayoutSlotValues,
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
      56,
      682,
      48,
      "text",
      { kind: "text", text: customTitle?.trim() || defaultText, lang },
      { fontSize: 21, fontFamily: lang === "bn" ? "bn" : "sans", color },
    );

  const raw = (() => {
    switch (layoutId) {
      case "cornell_notes":
        return [
          heading("Cornell Study Notes — [Topic / অধ্যায়ের নাম]", "bn", "#0F766E"),
          el(
            56,
            118,
            682,
            76,
            "sticky",
            {
              kind: "sticky",
              text: "Subject / বিষয়: [এখানে লিখুন]   |   Date: [তারিখ]   |   Chapter / Source: [অধ্যায় / বই]",
              lang: "bn",
            },
            { stickyColor: "yellow", fontSize: 13 },
          ),
          el(
            56,
            210,
            216,
            590,
            "sticky",
            {
              kind: "sticky",
              text: "KEY CUES & QUESTIONS\n\n1. [মূল প্রশ্ন ১?]\n\n2. [সংজ্ঞা / কীওয়ার্ড]\n\n3. [গুরুত্বপূর্ণ সূত্র বা তারিখ]\n\n4. [বোর্ড পরীক্ষার সম্ভাব্য প্রশ্ন]",
              lang: "bn",
            },
            { stickyColor: "blue", fontSize: 13 },
          ),
          el(
            288,
            210,
            450,
            310,
            "text",
            {
              kind: "text",
              text: "MAIN LECTURE NOTES (মূল আলোচনা):\n\n• [মূল ধারণা ১ — সহজ ভাষায় ব্যাখ্যা]\n\n• [গুরুত্বপূর্ণ নিয়ম / প্রক্রিয়া]\n\n• [বাস্তব উদাহরণ ও সমাধান এখানে লিখুন…]",
              lang: "bn",
            },
            { fontSize: 15, fontFamily: "bn" },
          ),
          el(
            288,
            536,
            450,
            264,
            "list",
            {
              kind: "list",
              variant: "bullet",
              items: [
                { text: "Key Point 1: [১ম গুরুত্বপূর্ণ তথ্য লিখুন]" },
                { text: "Key Point 2: [২য় গুরুত্বপূর্ণ তথ্য লিখুন]" },
                { text: "Example / Reference: [উদাহরণ বা পৃষ্ঠা নং]" },
                { text: "Exam Hint: [মনে রাখার কৌশল]" },
              ],
            },
            { fontSize: 14 },
          ),
          el(
            56,
            816,
            682,
            160,
            "sticky",
            {
              kind: "sticky",
              text: "SUMMARY / সারসংক্ষেপ (নিজের ভাষায় ৩-৪ লাইনে লিখুন):\n• [পুরো লেকচারের মূল শিক্ষা…]\n• [রিভিশনের সময় যেটি অবশ্যই মনে রাখতে হবে…]",
              lang: "bn",
            },
            { stickyColor: "green", fontSize: 14 },
          ),
        ];

      case "cq_mcq_sheet":
        return [
          heading("সৃজনশীল (CQ) ও MCQ অনুশীলন শিট — [বিষয়]", "bn", "#0F766E"),
          el(
            56,
            118,
            682,
            140,
            "sticky",
            {
              kind: "sticky",
              text: "উদ্দীপক (Stimulus):\n[এখানে একটি পূর্ণাঙ্গ উদ্দীপক, ঘটনা, চিত্রের বর্ণনা বা অনুচ্ছেদ লিখুন যার ওপর ভিত্তি করে ক-ঘ প্রশ্ন উত্তর দেওয়া হবে…]",
              lang: "bn",
            },
            { stickyColor: "blue", fontSize: 14 },
          ),
          el(
            56,
            274,
            332,
            240,
            "text",
            {
              kind: "text",
              text: "ক) জ্ঞানমূলক (১ নম্বর):\n[১ বাক্যে সরাসরি প্রশ্ন ও উত্তর লিখুন…]\n\nখ) অনুধাবনমূলক (২ নম্বর):\n[জ্ঞান + মূল ব্যাখ্যা ৩-৪ বাক্যে লিখুন…]",
              lang: "bn",
            },
            { fontSize: 14, fontFamily: "bn" },
          ),
          el(
            406,
            274,
            332,
            240,
            "text",
            {
              kind: "text",
              text: "গ) প্রয়োগমূলক (৩ নম্বর):\n[উদ্দীপকের সূত্র ধরে ব্যাখ্যা/সমাধান…]\n\nঘ) উচ্চতর দক্ষতা (৪ নম্বর):\n[বিশ্লেষণ, তুলনা ও চূড়ান্ত মতামত…]",
              lang: "bn",
            },
            { fontSize: 14, fontFamily: "bn" },
          ),
          el(56, 530, 446, 260, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["নং", "MCQ প্রশ্ন", "উত্তর", "ব্যাখ্যা"],
              ["১", "[MCQ ১ লিখুন…]", "ক/খ/গ/ঘ", "[সংক্ষিপ্ত কারণ]"],
              ["২", "[MCQ ২ লিখুন…]", "ক/খ/গ/ঘ", "[সংক্ষিপ্ত কারণ]"],
              ["৩", "[MCQ ৩ লিখুন…]", "ক/খ/গ/ঘ", "[সংক্ষিপ্ত কারণ]"],
              ["৪", "[MCQ ৪ লিখুন…]", "ক/খ/গ/ঘ", "[সংক্ষিপ্ত কারণ]"],
            ],
          }),
          el(
            518,
            530,
            220,
            260,
            "sticky",
            {
              kind: "sticky",
              text: "SELF-CHECK SCORE\n\n• CQ Score:  __ / 10\n• MCQ Score: __ / 4\n\nভুল হয়েছে যেগুলো:\n• [টপিক লিখুন]",
              lang: "bn",
            },
            { stickyColor: "green", fontSize: 13 },
          ),
          el(56, 806, 682, 150, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "উদ্দীপকের সাথে উত্তর সঠিকভাবে মিলিয়েছি", checked: false },
              { text: "প্রয়োজনীয় একক ও চিত্র যুক্ত করেছি", checked: false },
              { text: "সময়ের মধ্যে লেখা শেষ করতে পেরেছি", checked: false },
            ],
          }),
        ];

      case "formula_sheet":
        return [
          heading("Formula & Derivation Sheet — [Chapter / অধ্যায়]", "bn", "#2563EB"),
          el(56, 118, 332, 110, "equation", {
            kind: "equation",
            latex: "F = ma \\quad\\Rightarrow\\quad a = \\frac{F}{m}",
            displayMode: true,
          }),
          el(56, 118, 332, 110, "equation", {
            kind: "equation",
            latex: "v^2 = u^2 + 2as",
            displayMode: true,
          }).x === 56
            ? el(406, 118, 332, 110, "equation", {
                kind: "equation",
                latex: "v^2 = u^2 + 2as",
                displayMode: true,
              })
            : el(406, 118, 332, 110, "equation", {
                kind: "equation",
                latex: "s = ut + \\frac{1}{2}at^2",
                displayMode: true,
              }),
          el(56, 244, 682, 240, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Symbol / প্রতীক", "Physical Quantity / রাশি", "SI Unit / একক", "Dimension / মাত্রা"],
              ["F", "[বল / Force]", "N (kg·m/s²)", "[MLT⁻²]"],
              ["m", "[ভর / Mass]", "kg", "[M]"],
              ["a", "[ত্বরণ / Acceleration]", "m/s²", "[LT⁻²]"],
              ["s", "[সরণ / Displacement]", "m", "[L]"],
            ],
          }),
          el(
            56,
            500,
            682,
            250,
            "text",
            {
              kind: "text",
              text: "WORKED EXAMPLE / গাণিতিক উদাহরণ:\n\nপ্রশ্ন: [সমস্যাটি এখানে লিখুন…]\nদেওয়া আছে (Given): u = ..., a = ..., t = ...\nসমাধান (Step-by-step):\n১) প্রযোজ্য সূত্র বসিয়ে মান নির্ণয় করুন\n২) সঠিক SI এককসহ চূড়ান্ত উত্তর লিখুন…",
              lang: "bn",
            },
            { fontSize: 14, fontFamily: "bn" },
          ),
          el(
            56,
            766,
            682,
            150,
            "sticky",
            {
              kind: "sticky",
              text: "CONDITIONS & COMMON MISTAKES (সতর্কতা):\n• [কখন সূত্রটি প্রযোজ্য হবে (যেমন: সমত্বরণ)?]\n• [একক রূপান্তর — যেমন km/h থেকে m/s ভুল করবেন না]",
              lang: "bn",
            },
            { stickyColor: "orange", fontSize: 13 },
          ),
        ];

      case "exam_revision":
        return [
          heading("Exam Revision Mastery — [Subject / পরীক্ষা]", "bn", "#D98324"),
          el(56, 118, 682, 270, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Chapter / অধ্যায়", "Read Done?", "MCQ/CQ Practice", "Confidence (1-5)", "Focus Needed"],
              ["[অধ্যায় ১]", "হ্যাঁ / না", "৩০ MCQ + ৩ CQ", "৩ / ৫", "[দুর্বল অংশ]"],
              ["[অধ্যায় ২]", "হ্যাঁ / না", "২০ MCQ + ২ CQ", "৪ / ৫", "[সূত্র রিভিশন]"],
              ["[অধ্যায় ৩]", "হ্যাঁ / না", "বাকি আছে", "২ / ৫", "[পুরো অধ্যায়]"],
              ["[অধ্যায় ৪]", "হ্যাঁ / না", "হ্যাঁ", "৫ / ৫", "[মডেল টেস্ট]"],
            ],
          }),
          el(56, 404, 332, 280, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "[বোর্ড প্রশ্ন ২০১৯-২০২৫ সমাধান]", checked: false },
              { text: "[সব অধ্যায়ের সংজ্ঞা ও পার্থক্য রিভিশন]", checked: false },
              { text: "[সময় ধরে ২টি পূর্ণাঙ্গ মডেল টেস্ট]", checked: false },
              { text: "[কঠিন গাণিতিক সমস্যাগুলো আবার করা]", checked: false },
            ],
          }),
          el(
            406,
            404,
            332,
            280,
            "sticky",
            {
              kind: "sticky",
              text: "WEAK TOPICS & MISTAKE LOG\n\n• ভুল ১: [যে প্রশ্নে বারবার ভুল হয়]\n• ভুল ২: [যে কনসেপ্ট বুঝতে সমস্যা]\n• সমাধান পরিকল্পনা: [কবে আবার পড়ব]",
              lang: "bn",
            },
            { stickyColor: "pink", fontSize: 13 },
          ),
          el(56, 700, 682, 230, "diagram", {
            kind: "diagram",
            title: "Spaced Repetition Cycle / রিভিশন চক্র",
            nodes: [
              { id: "d1", label: "Day 1: প্রথম পাঠ", x: 18, y: 42, width: 146, height: 54 },
              { id: "d2", label: "Day 3: প্রশ্ন সমাধান", x: 184, y: 42, width: 148, height: 54 },
              { id: "d3", label: "Day 7: দ্রুত রিভিশন", x: 352, y: 42, width: 148, height: 54 },
              { id: "d4", label: "Exam: মক টেস্ট", x: 520, y: 42, width: 144, height: 54 },
            ],
            edges: [
              { from: "d1", to: "d2" },
              { from: "d2", to: "d3" },
              { from: "d3", to: "d4" },
            ],
          }),
        ];

      case "lab_report":
        return [
          heading("Lab / Practical Experiment Report — [পরীক্ষণ নং]", "bn", "#0F766E"),
          el(
            56,
            118,
            332,
            160,
            "sticky",
            {
              kind: "sticky",
              text: "AIM & HYPOTHESIS (উদ্দেশ্য ও অনুমিতি):\n• উদ্দেশ্য: [পরীক্ষণটির মূল লক্ষ্য লিখুন…]\n• মূল তত্ত্ব / সূত্র: [ব্যবহৃত সমীকরণ…]",
              lang: "bn",
            },
            { stickyColor: "blue", fontSize: 13 },
          ),
          el(406, 118, 332, 160, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "[যন্ত্রপাতি ১ — স্কেল/মাল্টিমিটার]", checked: false },
              { text: "[যন্ত্রপাতি ২ — স্টপওয়াচ/বিকার]", checked: false },
              { text: "[যান্ত্রিক ত্রুটি ও শূন্য দাগ পরীক্ষা]", checked: false },
            ],
          }),
          el(56, 294, 682, 190, "diagram", {
            kind: "diagram",
            title: "Procedure Flow / কাজের ধারা",
            nodes: [
              { id: "p1", label: "১. যন্ত্র সেটআপ", x: 24, y: 36, width: 170, height: 54 },
              { id: "p2", label: "২. পাঠ গ্রহণ (৩ বার)", x: 248, y: 36, width: 186, height: 54 },
              { id: "p3", label: "৩. হিসাব ও গ্রাফ", x: 486, y: 36, width: 170, height: 54 },
            ],
            edges: [
              { from: "p1", to: "p2" },
              { from: "p2", to: "p3" },
            ],
          }),
          el(56, 500, 682, 220, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["পর্যবেক্ষণ", "পাঠ ১ (Reading 1)", "পাঠ ২ (Reading 2)", "গড় (Mean)", "Calculated Value"],
              ["১", "[মান]", "[মান]", "[গড়]", "[ফলাফল]"],
              ["২", "[মান]", "[মান]", "[গড়]", "[ফলাফল]"],
              ["৩", "[মান]", "[মান]", "[গড়]", "[ফলাফল]"],
            ],
          }),
          el(
            56,
            736,
            682,
            170,
            "sticky",
            {
              kind: "sticky",
              text: "RESULT & ERROR ANALYSIS (ফলাফল ও সতর্কতা):\n• প্রাপ্ত ফলাফল: [চূড়ান্ত মান ও শতকরা ত্রুটি %]\n• প্রধান সতর্কতা: [পাঠ নেওয়ার সময় কোন বিষয় খেয়াল রাখতে হবে…]",
              lang: "bn",
            },
            { stickyColor: "green", fontSize: 13 },
          ),
        ];

      case "lesson_plan":
        return [
          heading("Teacher Lesson Plan — [শ্রেণি ও বিষয়]", "bn", "#0F766E"),
          el(
            56,
            118,
            216,
            150,
            "sticky",
            {
              kind: "sticky",
              text: "CLASS META\n• Class / শ্রেণি: [যেমন ৯ম]\n• Subject: [বিষয়]\n• Duration: ৪৫ মিনিট\n• Date: [তারিখ]",
              lang: "bn",
            },
            { stickyColor: "yellow", fontSize: 13 },
          ),
          el(
            289,
            118,
            216,
            150,
            "sticky",
            {
              kind: "sticky",
              text: "LEARNING OUTCOMES\nএই পাঠ শেষে শিক্ষার্থীরা:\n• [শিখনফল ১…]\n• [শিখনফল ২…]",
              lang: "bn",
            },
            { stickyColor: "green", fontSize: 13 },
          ),
          el(
            522,
            118,
            216,
            150,
            "sticky",
            {
              kind: "sticky",
              text: "TEACHING AIDS\n• [বোর্ড ও মার্কার]\n• [মডেল / স্লাইড]\n• [প্রিন্টেড ওয়ার্কশিট]",
              lang: "bn",
            },
            { stickyColor: "blue", fontSize: 13 },
          ),
          el(56, 284, 682, 260, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["সময়", "ধাপ (Stage)", "শিক্ষকের কার্যক্রম", "শিক্ষার্থীর কাজ", "উপকরণ"],
              ["০-৫ মি.", "পূর্বজ্ঞান যাচাই", "[প্রশ্নোত্তর দিয়ে শুরু]", "উত্তর দেওয়া", "বোর্ড"],
              ["৫-২০ মি.", "মূল ধারণা ব্যাখ্যা", "[উদাহরণসহ আলোচনা]", "নোট নেওয়া", "ডায়াগ্রাম"],
              ["২০-৩৫ মি.", "দলীয় অনুশীলন", "[সমস্যা দেওয়া ও তদারকি]", "দলে সমাধান", "ওয়ার্কশিট"],
              ["৩৫-৪৫ মি.", "মূল্যায়ন ও সমাপ্তি", "[সংক্ষিপ্ত কুইজ ও সারসংক্ষেপ]", "প্রশ্ন করা", "কুইজ"],
            ],
          }),
          el(
            56,
            560,
            332,
            230,
            "text",
            {
              kind: "text",
              text: "BOARD EXAMPLES / CLASS ACTIVITY:\n\n১) [বোর্ডে লেখার মূল উদাহরণ বা চিত্র]\n২) [শিক্ষার্থীদের দিয়ে করানোর কাজ]\n৩) [কঠিন অংশের সহজ ব্যাখ্যা]",
              lang: "bn",
            },
            { fontSize: 14, fontFamily: "bn" },
          ),
          el(406, 560, 332, 230, "list", {
            kind: "list",
            variant: "ordered",
            items: [
              { text: "বাড়ির কাজ ১: [পাঠ্যবই অনুশীলনী প্রশ্ন নং…]" },
              { text: "বাড়ির কাজ ২: [একটি সৃজনশীল প্রশ্ন সমাধান]" },
              { text: "জমা দেওয়ার তারিখ: [আগামী ক্লাসে]" },
            ],
          }),
          el(
            56,
            806,
            682,
            130,
            "sticky",
            {
              kind: "sticky",
              text: "POST-CLASS TEACHER REFLECTION (ক্লাস পরবর্তী নোট):\n• কোন অংশ শিক্ষার্থীরা ভালো বুঝেছে? আগামী ক্লাসে কী পুনরালোচনা করতে হবে?",
              lang: "bn",
            },
            { stickyColor: "purple", fontSize: 13 },
          ),
        ];

      case "grading_rubric":
        return [
          heading("Grading & Assessment Rubric — [অ্যাসাইনমেন্ট/প্রজেক্ট]", "bn", "#7C3AED"),
          el(
            56,
            118,
            682,
            92,
            "text",
            {
              kind: "text",
              text: "ASSESSMENT CRITERIA & SCALE:   Total Marks: [১০০]   |   Student / Group: [নাম]   |   Pass Mark: [৪০%]",
              lang: "bn",
            },
            { fontSize: 15, fontFamily: "bn" },
          ),
          el(56, 226, 682, 320, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Criteria / মানদণ্ড", "Weight", "Excellent (90-100%)", "Good (70-89%)", "Needs Work (<70%)", "Score"],
              ["[মূল ধারণা ও সঠিকতা]", "40%", "সম্পূর্ণ নির্ভুল ও গভীর", "মোটামুটি সঠিক", "ভুল বা অস্পষ্ট", "__ / 40"],
              ["[উপস্থাপনা ও গঠন]", "25%", "সুন্দর, পরিচ্ছন্ন ও চিত্রসহ", "গোছানো", "অগোছালো", "__ / 25"],
              ["[বাস্তব উদাহরণ ও ব্যাখ্যা]", "20%", "প্রাসঙ্গিক ও মৌলিক", "১টি সাধারণ উদাহরণ", "উদাহরণ নেই", "__ / 20"],
              ["[সময়মতো জমা ও পরিপূর্ণতা]", "15%", "সব অংশ সম্পূর্ণ", "সামান্য বাকি", "অসম্পূর্ণ", "__ / 15"],
            ],
          }),
          el(
            56,
            562,
            216,
            220,
            "sticky",
            {
              kind: "sticky",
              text: "STRENGTHS (ভালো দিক)\n\n• [১ম ভালো দিক লিখুন]\n• [২য় ভালো দিক লিখুন]",
              lang: "bn",
            },
            { stickyColor: "green", fontSize: 13 },
          ),
          el(
            289,
            562,
            216,
            220,
            "sticky",
            {
              kind: "sticky",
              text: "AREAS TO IMPROVE\n\n• [যে অংশে উন্নতি দরকার]\n• [পুনরায় দেখার বিষয়]",
              lang: "bn",
            },
            { stickyColor: "orange", fontSize: 13 },
          ),
          el(
            522,
            562,
            216,
            220,
            "sticky",
            {
              kind: "sticky",
              text: "FINAL SCORE & GRADE\n\nTotal:  ___ / 100\nGrade: [A+ / A / B]\nTeacher Sign: _____",
              lang: "bn",
            },
            { stickyColor: "purple", fontSize: 13 },
          ),
          el(56, 798, 682, 140, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "সবগুলো মানদণ্ড অনুযায়ী নম্বর যোগ যাচাই করা হয়েছে", checked: false },
              { text: "শিক্ষার্থীকে মৌখিক/লিখিত ফিডব্যাক দেওয়া হয়েছে", checked: false },
            ],
          }),
        ];

      case "assignment_sheet":
        return [
          heading("Worksheet & Homework Sheet — [অধ্যায় / টপিক]", "bn", "#2563EB"),
          el(
            56,
            118,
            682,
            112,
            "sticky",
            {
              kind: "sticky",
              text: "INSTRUCTIONS & DEADLINE (নির্দেশনা ও জমার সময়):\n• জমা দেওয়ার শেষ তারিখ: [তারিখ লিখুন]   |   পূর্ণমান: [২০ নম্বর]\n• নির্দেশনা: [প্রতিটি প্রশ্নের উত্তর পরিষ্কারভাবে ও প্রয়োজনীয় চিত্রসহ লিখুন…]",
              lang: "bn",
            },
            { stickyColor: "blue", fontSize: 13 },
          ),
          el(56, 246, 332, 290, "list", {
            kind: "list",
            variant: "ordered",
            items: [
              { text: "[প্রশ্ন ১: মূল সংজ্ঞা ও উদাহরণ লিখুন…]" },
              { text: "[প্রশ্ন ২: তুলনা বা পার্থক্য ব্যাখ্যা করুন…]" },
              { text: "[প্রশ্ন ৩: নিচের গাণিতিক সমস্যাটি সমাধান করুন…]" },
              { text: "[প্রশ্ন ৪: বাস্তব জীবনে এর প্রয়োগ লিখুন…]" },
            ],
          }),
          el(
            406,
            246,
            332,
            290,
            "text",
            {
              kind: "text",
              text: "WORK SPACE / DRAFT ANSWER AREA:\n\n[শিক্ষার্থী এখানে খসড়া সমাধান, সূত্র বা গুরুত্বপূর্ণ পয়েন্ট নোট করবে…]\n\n• Step 1:\n• Step 2:\n• Answer:",
              lang: "bn",
            },
            { fontSize: 14, fontFamily: "bn" },
          ),
          el(56, 552, 682, 220, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Question / প্রশ্ন", "Max Marks", "Student Self-Check", "Marks Awarded"],
              ["প্রশ্ন ১", "৫", "[সমাপ্ত / বাকি]", ""],
              ["প্রশ্ন ২", "৫", "[সমাপ্ত / বাকি]", ""],
              ["প্রশ্ন ৩ ও ৪", "১০", "[সমাপ্ত / বাকি]", ""],
            ],
          }),
          el(
            56,
            788,
            682,
            130,
            "sticky",
            {
              kind: "sticky",
              text: "TEACHER COMMENT & DOUBTS (শিক্ষকের মন্তব্য / ছাত্রের প্রশ্ন):\n• [এখানে শিক্ষার্থীর কোনো প্রশ্ন থাকলে বা শিক্ষকের মন্তব্য লিখুন…]",
              lang: "bn",
            },
            { stickyColor: "yellow", fontSize: 13 },
          ),
        ];

      case "project_brief":
        return [
          heading("Client Project Proposal & Brief — [Project Name]", "bn", "#0F766E"),
          el(
            56,
            118,
            332,
            170,
            "sticky",
            {
              kind: "sticky",
              text: "CLIENT & PROBLEM STATEMENT\n• Client: [ক্লায়েন্ট / কোম্পানি নাম]\n• Objective: [মূল সমস্যা ও সমাধান লক্ষ্য]\n• Target Users: [টার্গেট অডিয়েন্স]",
              lang: "bn",
            },
            { stickyColor: "yellow", fontSize: 13 },
          ),
          el(406, 118, 332, 170, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "Deliverable 1: [UI/UX ও ওয়্যারফ্রেম ডিজাইন]", checked: false },
              { text: "Deliverable 2: [ডেভেলপমেন্ট ও API ইন্টিগ্রেশন]", checked: false },
              { text: "Deliverable 3: [টেস্টিং ও লাইভ ডেপ্লয়মেন্ট]", checked: false },
            ],
          }),
          el(56, 304, 682, 200, "diagram", {
            kind: "diagram",
            title: "Project Delivery Workflow / কাজের ধাপ",
            nodes: [
              { id: "ph1", label: "১. Discovery", x: 18, y: 42, width: 146, height: 54 },
              { id: "ph2", label: "২. Design", x: 184, y: 42, width: 146, height: 54 },
              { id: "ph3", label: "৩. Build & QA", x: 350, y: 42, width: 150, height: 54 },
              { id: "ph4", label: "৪. Launch", x: 520, y: 42, width: 144, height: 54 },
            ],
            edges: [
              { from: "ph1", to: "ph2" },
              { from: "ph2", to: "ph3" },
              { from: "ph3", to: "ph4" },
            ],
          }),
          el(56, 520, 682, 240, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Milestone / ধাপ", "Deliverables", "Timeline", "Fee / পেমেন্ট"],
              ["Phase 1: Kickoff & Design", "[Figma / Wireframe]", "[Week 1]", "[৩০% অগ্রিম]"],
              ["Phase 2: Core Build", "[Working Staging App]", "[Week 2-3]", "[৪০% মিড]"],
              ["Phase 3: Handover & Launch", "[Live Domain + Docs]", "[Week 4]", "[৩০% ফাইনাল]"],
            ],
          }),
          el(
            56,
            776,
            682,
            140,
            "sticky",
            {
              kind: "sticky",
              text: "SCOPE BOUNDARIES & APPROVAL:\n• Out of scope: [যা এই বাজেটের বাইরে]\n• Client Approval & Date: ________________________",
              lang: "bn",
            },
            { stickyColor: "green", fontSize: 13 },
          ),
        ];

      case "campaign_planner":
        return [
          heading("Marketing & Ads Campaign Planner — [Product / Brand]", "bn", "#2563EB"),
          el(
            56,
            118,
            216,
            170,
            "sticky",
            {
              kind: "sticky",
              text: "TARGET AUDIENCE\n• Age / Location: [১৮-৩৫, ঢাকা/সারাদেশ]\n• Interests: [আগ্রহ ও আচরণ]\n• Core Pain Point: [সমস্যা]",
              lang: "bn",
            },
            { stickyColor: "blue", fontSize: 13 },
          ),
          el(
            289,
            118,
            216,
            170,
            "sticky",
            {
              kind: "sticky",
              text: "HOOK & MAIN OFFER\n• Hook (3 sec): [প্রথম আকর্ষণ]\n• Offer: [যেমন ২০% ছাড় / ফ্রি ডেলিভারি]\n• Urgency: [সীমিত সময়]",
              lang: "bn",
            },
            { stickyColor: "orange", fontSize: 13 },
          ),
          el(
            522,
            118,
            216,
            170,
            "sticky",
            {
              kind: "sticky",
              text: "CONVERSION FUNNEL\n• Ad -> [Landing Page]\n• Primary CTA: [Order Now / অর্ডার করুন]\n• Pixel / CAPI: Active",
              lang: "bn",
            },
            { stickyColor: "green", fontSize: 13 },
          ),
          el(
            56,
            304,
            332,
            230,
            "text",
            {
              kind: "text",
              text: "PRIMARY AD COPY & SCRIPT:\n\nHeadline: [আকর্ষণীয় শিরোনাম লিখুন…]\nBody: [সমস্যা -> সমাধান -> পণ্যের ২টি প্রধান সুবিধা -> কল টু অ্যাকশন…]\nVisual Cue: [ভিডিও বা ছবিতে কী দেখাবে]",
              lang: "bn",
            },
            { fontSize: 14, fontFamily: "bn" },
          ),
          el(406, 304, 332, 230, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "Landing Page 3 সেকেন্ডের নিচে লোড হয়", checked: false },
              { text: "Meta Pixel / Purchase Event ভেরিফায়েড", checked: false },
              { text: "মোবাইলে অর্ডার ফর্ম ও ক্যাশ-অন-ডেলিভারি স্পষ্ট", checked: false },
              { text: "৩টি ভিন্ন ক্রিয়েটিভ (Video/Static) রেডি", checked: false },
            ],
          }),
          el(56, 550, 682, 250, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Ad Set / Channel", "Audience Type", "Daily Budget", "Target CPA", "Target ROAS"],
              ["Ad Set 1: Broad", "[Broad + Open Targeting]", "[$20 / ৳২৪০০]", "[৳১৮০]", "[3.5x]"],
              ["Ad Set 2: Interest", "[Stacked Niche Interests]", "[$15 / ৳১৮০০]", "[৳১৬০]", "[4.0x]"],
              ["Ad Set 3: Retargeting", "[7-Day Viewers & Cart]", "[$10 / ৳১২০০]", "[৳৯০]", "[6.0x]"],
            ],
          }),
          el(
            56,
            816,
            682,
            130,
            "sticky",
            {
              kind: "sticky",
              text: "A/B TEST & OPTIMIZATION LOG:\n• Winner Creative: [কোড লিখুন]   |   Action after 72h: [Scale +20% / Pause weak ad sets]",
              lang: "bn",
            },
            { stickyColor: "purple", fontSize: 13 },
          ),
        ];

      case "invoice_quote":
        return [
          heading("INVOICE / QUOTATION — #[INV-2026-001]", "en", "#1B1712"),
          el(
            56,
            118,
            332,
            140,
            "text",
            {
              kind: "text",
              text: "FROM (Vendor / আপনার তথ্য):\n[Your Name / Studio Name]\nPhone: [+880 1XXX-XXXXXX]\nEmail: [you@example.com]\nAddress: [Dhaka, Bangladesh]",
              lang: "bn",
            },
            { fontSize: 13, fontFamily: "bn" },
          ),
          el(
            406,
            118,
            332,
            140,
            "sticky",
            {
              kind: "sticky",
              text: "BILL TO (ক্লায়েন্ট তথ্য):\n[Client / Company Name]\nPhone / Email: [যোগাযোগ]\nIssue Date: [তারিখ]  |  Due Date: [তারিখ]",
              lang: "bn",
            },
            { stickyColor: "blue", fontSize: 13 },
          ),
          el(56, 274, 682, 320, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["#", "Item / Service Description", "Qty", "Unit Price", "Total"],
              ["1", "[সার্ভিস বা পণ্যের বিবরণ ১]", "1", "[৳১০,০০০]", "[৳১০,০০০]"],
              ["2", "[সার্ভিস বা পণ্যের বিবরণ ২]", "1", "[৳৫,০০০]", "[৳৫,০০০]"],
              ["3", "[অতিরিক্ত ফিচার / মেইনটেন্যান্স]", "1", "[৳২,০০০]", "[৳২,০০০]"],
              ["", "Discount / Advance Paid", "", "-", "[৳০]"],
              ["", "NET PAYABLE TOTAL", "", "", "[৳১৭,০০০]"],
            ],
          }),
          el(
            56,
            610,
            332,
            170,
            "sticky",
            {
              kind: "sticky",
              text: "PAYMENT DETAILS (পেমেন্ট মাধ্যম):\n• bKash / Nagad Personal: [01XXXXXXXXX]\n• Bank A/C: [Bank Name, Branch, A/C No]\n• Reference: [INV-2026-001]",
              lang: "bn",
            },
            { stickyColor: "yellow", fontSize: 13 },
          ),
          el(406, 610, 332, 170, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "Advance / Booking Paid (৫০%)", checked: false },
              { text: "Work Delivered & Reviewed", checked: false },
              { text: "Final Balance Settled & Receipt Sent", checked: false },
            ],
          }),
          el(
            56,
            796,
            682,
            100,
            "text",
            {
              kind: "text",
              text: "TERMS & AUTHORIZED SIGNATURE:\n• ধন্যবাদ আপনার ব্যবসার জন্য। পেমেন্ট সংক্রান্ত কোনো প্রশ্ন থাকলে সরাসরি যোগাযোগ করুন।   Signature: ________________",
              lang: "bn",
            },
            { fontSize: 13, fontFamily: "bn" },
          ),
        ];

      case "meeting_summary":
        return [
          heading("Meeting & Action Summary — [মিটিং বিষয়]", "bn", "#0F766E"),
          el(
            56,
            118,
            682,
            100,
            "sticky",
            {
              kind: "sticky",
              text: "DATE: [তারিখ ও সময়]   |   HOST: [পরিচালক]   |   ATTENDEES: [উপস্থিত সদস্যগণ]\nMEETING GOAL: [এই মিটিংয়ের মূল লক্ষ্য কী?]",
              lang: "bn",
            },
            { stickyColor: "yellow", fontSize: 13 },
          ),
          el(56, 234, 332, 260, "list", {
            kind: "list",
            variant: "bullet",
            items: [
              { text: "[আলোচ্য বিষয় ১ — মূল আপডেট লিখুন]" },
              { text: "[আলোচ্য বিষয় ২ — সমস্যা বা বাধা]" },
              { text: "[আলোচ্য বিষয় ৩ — ক্লায়েন্ট/টিম ফিডব্যাক]" },
              { text: "[আলোচ্য বিষয় ৪ — বাজেট বা সময়সীমা]" },
            ],
          }),
          el(
            406,
            234,
            332,
            260,
            "sticky",
            {
              kind: "sticky",
              text: "KEY DECISIONS AGREED (চূড়ান্ত সিদ্ধান্তসমূহ):\n\n1. [সিদ্ধান্ত ১ লিখুন…]\n\n2. [সিদ্ধান্ত ২ লিখুন…]\n\n3. [পরবর্তী মিটিংয়ের তারিখ…]",
              lang: "bn",
            },
            { stickyColor: "green", fontSize: 13 },
          ),
          el(56, 510, 682, 250, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Action Item / করণীয় কাজ", "Owner / দায়িত্বশীল", "Deadline", "Priority"],
              ["[টাস্ক ১ লিখুন]", "[নাম]", "[তারিখ]", "High"],
              ["[টাস্ক ২ লিখুন]", "[নাম]", "[তারিখ]", "Medium"],
              ["[টাস্ক ৩ লিখুন]", "[নাম]", "[তারিখ]", "Normal"],
            ],
          }),
          el(56, 776, 682, 140, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "মিটিং সামারি সব সদস্যকে শেয়ার করা হয়েছে", checked: false },
              { text: "পরবর্তী ফলো-আপ ক্যালেন্ডারে যুক্ত করা হয়েছে", checked: false },
            ],
          }),
        ];

      case "kanban_board":
        return [
          heading("Kanban Sprint Board — [প্রজেক্ট / Sprint #]", "bn", "#2563EB"),
          el(
            56,
            118,
            216,
            360,
            "sticky",
            {
              kind: "sticky",
              text: "TO DO / করণীয়\n\n• [টাস্ক ১ — অগ্রাধিকার]\n• [টাস্ক ২]\n• [টাস্ক ৩]\n• [টাস্ক ৪]\n• [টাস্ক ৫]",
              lang: "bn",
            },
            { stickyColor: "yellow", fontSize: 13 },
          ),
          el(
            289,
            118,
            216,
            360,
            "sticky",
            {
              kind: "sticky",
              text: "IN PROGRESS / চলমান\n\n• [বর্তমানে চলছে ১]\n  Owner: [নাম]\n\n• [রিভিউ পর্যায়ে ১]\n  Owner: [নাম]",
              lang: "bn",
            },
            { stickyColor: "blue", fontSize: 13 },
          ),
          el(
            522,
            118,
            216,
            360,
            "sticky",
            {
              kind: "sticky",
              text: "DONE / সম্পন্ন ✓\n\n• [শেষ হওয়া কাজ ১]\n• [শেষ হওয়া কাজ ২]\n• [ভেরিফায়েড টাস্ক]",
              lang: "bn",
            },
            { stickyColor: "green", fontSize: 13 },
          ),
          el(56, 494, 332, 220, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "সব কাজ রিভিউ ও টেস্ট সম্পন্ন", checked: false },
              { text: "ডকুমেন্টেশন আপডেট করা হয়েছে", checked: false },
              { text: "স্প্রিন্ট ডেমো / রিপোর্ট রেডি", checked: false },
            ],
          }),
          el(
            406,
            494,
            332,
            220,
            "sticky",
            {
              kind: "sticky",
              text: "BLOCKERS & RISKS (বাধা ও সমাধান):\n• Blocker 1: [আটকে থাকা বিষয়]\n• Needed From: [কার সাহায্য দরকার]",
              lang: "bn",
            },
            { stickyColor: "pink", fontSize: 13 },
          ),
          el(56, 730, 682, 210, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Member / সদস্য", "Focus Today / আজকের কাজ", "ETA", "Status"],
              ["[নাম ১]", "[টাস্ক লিখুন]", "[আজ বিকাল]", "On Track"],
              ["[নাম ২]", "[টাস্ক লিখুন]", "[আগামীকাল]", "Needs Review"],
            ],
          }),
        ];

      case "weekly_planner":
        return [
          heading("7-Day Weekly Planner — [সপ্তাহ / তারিখ]", "bn", "#2563EB"),
          el(
            56,
            118,
            682,
            96,
            "sticky",
            {
              kind: "sticky",
              text: "WEEKLY THEME / মূল লক্ষ্য: [এই সপ্তাহে সবচেয়ে বড় কী অর্জন করতে চান?]\nTOP METRIC: [সফলতা মাপার মাপকাঠি]",
              lang: "bn",
            },
            { stickyColor: "blue", fontSize: 13 },
          ),
          el(56, 230, 682, 390, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Day / বার", "Morning / সকাল (Deep Work)", "Afternoon / বিকাল (Meetings/Tasks)", "Evening / সন্ধ্যা (Review/Life)"],
              ["রবি / Sun", "[মূল কাজ ১]", "[মিটিং / ফলো-আপ]", "[পড়া / ব্যায়াম]"],
              ["সোম / Mon", "[মূল কাজ ২]", "[প্রজেক্ট কাজ]", "[রিভিশন]"],
              ["মঙ্গল / Tue", "[মূল কাজ ৩]", "[টিম সিঙ্ক]", "[হালকা কাজ]"],
              ["বুধ / Wed", "[মিড-উইক পুশ]", "[ডেলিভারি]", "[পরিবার / বিশ্রাম]"],
              ["বৃহঃ / Thu", "[টাস্ক শেষ করা]", "[ক্লায়েন্ট আপডেট]", "[সাপ্তাহিক প্রস্তুতি]"],
              ["শুক্র / Fri", "[হালকা রুটিন]", "[নামাজ ও পরিবার]", "[পরিকল্পনা]"],
              ["শনি / Sat", "[স্কিল শেখা]", "[রিভিউ ও প্ল্যানিং]", "[বিশ্রাম]"],
            ],
          }),
          el(56, 636, 332, 220, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "Priority 1: [সপ্তাহের ১নং জরুরি কাজ]", checked: false },
              { text: "Priority 2: [২নং জরুরি কাজ]", checked: false },
              { text: "Priority 3: [৩নং জরুরি কাজ]", checked: false },
              { text: "Weekly Inbox Zero & Backup", checked: false },
            ],
          }),
          el(
            406,
            636,
            332,
            220,
            "sticky",
            {
              kind: "sticky",
              text: "WEEKLY WINS & REFLECTION:\n• সেরা সাফল্য: [কী ভালো হলো?]\n• পরের সপ্তাহে বদলাব: [কী আরও ভালো করা যায়?]",
              lang: "bn",
            },
            { stickyColor: "green", fontSize: 13 },
          ),
        ];

      case "goal_okr":
        return [
          heading("Goal & OKR Execution Roadmap — [Quarter / সাল]", "bn", "#0F766E"),
          el(
            56,
            118,
            682,
            100,
            "sticky",
            {
              kind: "sticky",
              text: "NORTH STAR OBJECTIVE (মূল লক্ষ্য):\n[আগামী ৯০ দিন / সেমিস্টারে আমি কোন বড় ফলাফলটি অর্জন করতে চাই ও কেন?]",
              lang: "bn",
            },
            { stickyColor: "green", fontSize: 14 },
          ),
          el(56, 234, 682, 200, "diagram", {
            kind: "diagram",
            title: "Milestone Dependency Path / ধাপে ধাপে অগ্রগতি",
            nodes: [
              { id: "m1", label: "Month 1: ভিত্তি", x: 24, y: 38, width: 174, height: 54 },
              { id: "m2", label: "Month 2: গতি ও স্কেল", x: 246, y: 38, width: 186, height: 54 },
              { id: "m3", label: "Month 3: চূড়ান্ত লক্ষ্য", x: 482, y: 38, width: 174, height: 54 },
            ],
            edges: [
              { from: "m1", to: "m2" },
              { from: "m2", to: "m3" },
            ],
          }),
          el(56, 450, 682, 240, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Key Result (পরিমাপযোগ্য ফলাফল)", "Baseline", "Target", "Current", "Status"],
              ["KR 1: [যেমন মাসে ৩০টি অর্ডার / ৯০% নম্বর]", "[০]", "[৩০]", "[০]", "In Progress"],
              ["KR 2: [২য় মাপকাঠি লিখুন]", "[০]", "[১০০%]", "[০%]", "Planned"],
              ["KR 3: [৩য় মাপকাঠি লিখুন]", "[০]", "[১০]", "[০]", "Planned"],
            ],
          }),
          el(56, 706, 332, 200, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "প্রতি শুক্রবার ১৫ মিনিট KR স্কোর আপডেট", checked: false },
              { text: "প্রতিদিন ১ ঘণ্টা মূল লক্ষ্যের পেছনে সময়", checked: false },
              { text: "মাস শেষে অগ্রগতি পর্যালোচনা", checked: false },
            ],
          }),
          el(
            406,
            706,
            332,
            200,
            "sticky",
            {
              kind: "sticky",
              text: "RISKS & MITIGATION (বাধা ও প্রতিকার):\n• সম্ভাব্য বাধা: [সময় / রিসোর্স / মনোযোগ]\n• সমাধান কৌশল: [বাধা আসলে কী করব?]",
              lang: "bn",
            },
            { stickyColor: "orange", fontSize: 13 },
          ),
        ];

      case "swot_grid":
        return [
          heading("SWOT Analysis 2×2 — [Project / Business / Career]", "bn", "#1B1712"),
          el(
            56,
            118,
            332,
            240,
            "sticky",
            {
              kind: "sticky",
              text: "STRENGTHS (নিজস্ব সবলতা)\n\n• [দক্ষতা বা সুবিধা ১]\n• [অভিজ্ঞতা / টিম / বাজেট]\n• [ইউনিক সেলিং পয়েন্ট]",
              lang: "bn",
            },
            { stickyColor: "green", fontSize: 14 },
          ),
          el(
            406,
            118,
            332,
            240,
            "sticky",
            {
              kind: "sticky",
              text: "WEAKNESSES (নিজস্ব দুর্বলতা)\n\n• [সীমাবদ্ধতা ১]\n• [সময় বা রিসোর্স ঘাটতি]\n• [যেখানে উন্নতি দরকার]",
              lang: "bn",
            },
            { stickyColor: "orange", fontSize: 14 },
          ),
          el(
            56,
            374,
            332,
            240,
            "sticky",
            {
              kind: "sticky",
              text: "OPPORTUNITIES (বাহ্যিক সুযোগ)\n\n• [বাজার চাহিদা বা নতুন ট্রেন্ড]\n• [পার্টনারশিপ / নতুন প্রযুক্তি]\n• [গ্রাহকের নতুন প্রয়োজন]",
              lang: "bn",
            },
            { stickyColor: "blue", fontSize: 14 },
          ),
          el(
            406,
            374,
            332,
            240,
            "sticky",
            {
              kind: "sticky",
              text: "THREATS (বাহ্যিক ঝুঁকি)\n\n• [প্রতিযোগী / বাজার পরিবর্তন]\n• [খরচ বৃদ্ধি বা নীতিগত চ্যালেঞ্জ]\n• [সম্ভাব্য ঝুঁকি]",
              lang: "bn",
            },
            { stickyColor: "pink", fontSize: 14 },
          ),
          el(56, 630, 682, 200, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "SO Strategy: সবলতা ব্যবহার করে [সুযোগটি] কাজে লাগানো", checked: false },
              { text: "WO Fix: দুর্বলতা কাটাতে [পদক্ষেপ] নেওয়া", checked: false },
              { text: "Risk Shield: ঝুঁকি মোকাবেলায় ব্যাকআপ প্ল্যান তৈরি রাখা", checked: false },
            ],
          }),
        ];

      case "comparison_matrix":
        return [
          heading("Decision & Weighted Comparison — [বিকল্পসমূহ]", "bn", "#7C3AED"),
          el(
            56,
            118,
            682,
            86,
            "text",
            {
              kind: "text",
              text: "DECISION QUESTION: [কোন টুল, পণ্য, কৌশল বা ক্যারিয়ার অপশনটি বেছে নেব এবং সিদ্ধান্তের মূল মাপকাঠি কী?]",
              lang: "bn",
            },
            { fontSize: 15, fontFamily: "bn" },
          ),
          el(
            56,
            220,
            332,
            200,
            "sticky",
            {
              kind: "sticky",
              text: "PROS / সুবিধাসমূহ (Leading Choice)\n\n• [সুবিধা ১ — খরচ বা সময় বাঁচায়]\n• [সুবিধা ২ — দীর্ঘমেয়াদি লাভ]\n• [সুবিধা ৩]",
              lang: "bn",
            },
            { stickyColor: "green", fontSize: 13 },
          ),
          el(
            406,
            220,
            332,
            200,
            "sticky",
            {
              kind: "sticky",
              text: "CONS / ঝুঁকি ও অসুবিধা\n\n• [অসুবিধা ১ — শেখার সময় / খরচ]\n• [অসুবিধা ২ — লুকানো সীমাবদ্ধতা]\n• [বিকল্প চিন্তা]",
              lang: "bn",
            },
            { stickyColor: "pink", fontSize: 13 },
          ),
          el(56, 436, 682, 260, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Criteria / মানদণ্ড", "Weight", "Option A", "Option B", "Option C"],
              ["Cost / বাজেট", "30%", "[উচ্চ / সাশ্রয়ী]", "[মাঝারি]", "[কম]"],
              ["Speed / সময়", "25%", "[দ্রুত]", "[সাধারণ]", "[ধীর]"],
              ["Quality / স্থায়িত্ব", "30%", "[উন্নত]", "[ভালো]", "[গড়]"],
              ["Support / সাপোর্ট", "15%", "[২৪/৭]", "[সীমিত]", "[কমিউনিটি]"],
            ],
          }),
          el(
            56,
            712,
            682,
            140,
            "sticky",
            {
              kind: "sticky",
              text: "FINAL VERDICT / চূড়ান্ত সিদ্ধান্ত:\n• নির্বাচিত বিকল্প: [Option A / B]   |   কারণ: [সংক্ষিপ্ত যুক্তি ও পরবর্তী পদক্ষেপ…]",
              lang: "bn",
            },
            { stickyColor: "purple", fontSize: 14 },
          ),
        ];

      case "mind_map":
        return [
          heading("Concept Mind Map — [মূল ধারণা / Topic]", "bn", "#0F766E"),
          el(56, 118, 682, 290, "diagram", {
            kind: "diagram",
            title: "Central Concept Hub",
            nodes: [
              { id: "hub", label: "মূল ধারণা / Core", x: 246, y: 24, width: 186, height: 56 },
              { id: "b1", label: "শাখা ১ / Concept A", x: 18, y: 148, width: 152, height: 52 },
              { id: "b2", label: "শাখা ২ / Concept B", x: 184, y: 148, width: 152, height: 52 },
              { id: "b3", label: "শাখা ৩ / Concept C", x: 350, y: 148, width: 152, height: 52 },
              { id: "b4", label: "শাখা ৪ / Concept D", x: 516, y: 148, width: 152, height: 52 },
            ],
            edges: [
              { from: "hub", to: "b1" },
              { from: "hub", to: "b2" },
              { from: "hub", to: "b3" },
              { from: "hub", to: "b4" },
            ],
          }),
          el(
            56,
            424,
            332,
            220,
            "sticky",
            {
              kind: "sticky",
              text: "BRANCHES 1 & 2 NOTES:\n• শাখা ১ বিস্তারিত: [এখানে লিখুন]\n• শাখা ২ বিস্তারিত: [এখানে লিখুন]",
              lang: "bn",
            },
            { stickyColor: "yellow", fontSize: 13 },
          ),
          el(
            406,
            424,
            332,
            220,
            "sticky",
            {
              kind: "sticky",
              text: "BRANCHES 3 & 4 NOTES:\n• শাখা ৩ বিস্তারিত: [এখানে লিখুন]\n• শাখা ৪ বিস্তারিত: [এখানে লিখুন]",
              lang: "bn",
            },
            { stickyColor: "blue", fontSize: 13 },
          ),
          el(
            56,
            660,
            682,
            160,
            "text",
            {
              kind: "text",
              text: "CORE SYNTHESIS (শাখাগুলোর পারস্পরিক সম্পর্ক):\n[এই সব ধারণা কীভাবে একে অপরের সাথে যুক্ত হয়ে পূর্ণাঙ্গ চিত্র তৈরি করে তা নিজের ভাষায় লিখুন…]",
              lang: "bn",
            },
            { fontSize: 14, fontFamily: "bn" },
          ),
        ];

      case "tech_architecture":
        return [
          heading("System Architecture & Code Spec — [Service Name]", "en", "#1B1712"),
          el(56, 118, 682, 210, "diagram", {
            kind: "diagram",
            title: "End-to-End Request Flow",
            nodes: [
              { id: "client", label: "Client / Mobile", x: 20, y: 42, width: 156, height: 54 },
              { id: "api", label: "Edge API / Worker", x: 244, y: 42, width: 168, height: 54 },
              { id: "db", label: "Postgres / R2", x: 472, y: 42, width: 170, height: 54 },
            ],
            edges: [
              { from: "client", to: "api" },
              { from: "api", to: "db" },
            ],
          }),
          el(56, 344, 366, 270, "code", {
            kind: "code",
            language: "typescript",
            code: "export async function handleRequest(input: unknown) {\n  // 1. Authenticate & check ownership\n  // 2. Validate input with zod schema\n  // 3. Execute transaction cleanly\n  return { ok: true, data: input };\n}",
          }),
          el(438, 344, 300, 270, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Layer", "Choice", "Limit"],
              ["Runtime", "CF Workers", "50ms CPU"],
              ["Auth", "Session Cookie", "Strict"],
              ["DB", "Neon Postgres", "Pooled"],
              ["Storage", "R2 Object", "Presigned"],
            ],
          }),
          el(56, 630, 682, 180, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "Boundary Zod validation & ownership checks enforced", checked: false },
              { text: "Rate limits & quota guards verified on write endpoints", checked: false },
              { text: "Secrets kept server-side (zero NEXT_PUBLIC leaks)", checked: false },
            ],
          }),
          el(
            56,
            826,
            682,
            120,
            "sticky",
            {
              kind: "sticky",
              text: "DEPLOYMENT & ROLLBACK NOTES:\n• Required Env: DATABASE_URL, AUTH_SECRET   |   Healthcheck: /api/health",
              lang: "en",
            },
            { stickyColor: "blue", fontSize: 13 },
          ),
        ];

      case "bug_report":
        return [
          heading("Bug Report & Root-Cause Log — [Issue #]", "en", "#DC2626"),
          el(
            56,
            118,
            332,
            160,
            "sticky",
            {
              kind: "sticky",
              text: "EXPECTED BEHAVIOR\n• Severity: [Critical / High / Medium]\n• Environment: [Browser / Prod / Mobile]\n• Should happen: [স্বাভাবিক ফলাফল]",
              lang: "en",
            },
            { stickyColor: "green", fontSize: 13 },
          ),
          el(
            406,
            118,
            332,
            160,
            "sticky",
            {
              kind: "sticky",
              text: "ACTUAL BEHAVIOR\n• Symptom: [আসলে কী ঘটছে?]\n• Console / Status: [যেমন 500 / Null error]\n• Affected Users: [কাদের হচ্ছে]",
              lang: "en",
            },
            { stickyColor: "pink", fontSize: 13 },
          ),
          el(56, 294, 682, 220, "code", {
            kind: "code",
            language: "typescript",
            code: "// Stack trace or minimal failing reproduction snippet:\nError: Failed query or unexpected state\n  at handler (/src/app/api/example/route.ts:42:15)",
          }),
          el(56, 530, 332, 220, "list", {
            kind: "list",
            variant: "ordered",
            items: [
              { text: "[Step 1: এই পেজে যান…]" },
              { text: "[Step 2: এই বাটনে ক্লিক করুন…]" },
              { text: "[Step 3: সাথে সাথে error দেখা যায়]" },
            ],
          }),
          el(406, 530, 332, 220, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "Reproduced locally with minimal test", checked: false },
              { text: "Fixed root cause cleanly", checked: false },
              { text: "Regression test & lint/build green", checked: false },
            ],
          }),
          el(
            56,
            766,
            682,
            140,
            "text",
            {
              kind: "text",
              text: "ROOT CAUSE & FIX SUMMARY:\n[সমস্যাটির মূল কারণ কী ছিল এবং কী পরিবর্তন করে স্থায়ীভাবে সমাধান করা হলো…]",
              lang: "bn",
            },
            { fontSize: 14, fontFamily: "bn" },
          ),
        ];

      case "api_spec":
        return [
          heading("REST API Endpoint Specification — [POST /api/...]", "en", "#2563EB"),
          el(56, 118, 682, 230, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Field", "Location", "Type", "Required", "Description"],
              ["Authorization", "Header / Cookie", "Session JWT", "Yes", "Authenticated user session"],
              ["id", "Path / Body", "string (uuid)", "Yes", "Target resource ID"],
              ["title", "JSON Body", "string (1..120)", "No", "Optional display title"],
              ["limit", "Query", "number (1..100)", "No", "Page size (default 20)"],
            ],
          }),
          el(56, 364, 332, 240, "code", {
            kind: "code",
            language: "json",
            code: '{\n  "id": "00000000-0000-0000-0000-000000000000",\n  "title": "Sample Request",\n  "options": {\n    "dryRun": false\n  }\n}',
          }),
          el(406, 364, 332, 240, "code", {
            kind: "code",
            language: "json",
            code: '{\n  "ok": true,\n  "data": {\n    "id": "00000000-0000-0000-0000-000000000000",\n    "status": "ready"\n  }\n}',
          }),
          el(56, 620, 682, 180, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["HTTP Status", "Error Code", "Cause & Client Handling"],
              ["400 Bad Request", "VALIDATION_ERROR", "Highlight invalid Zod fields inline"],
              ["401 / 403", "UNAUTHORIZED / FORBIDDEN", "Redirect to /login or show permission notice"],
              ["402 Payment", "QUOTA_EXCEEDED", "Open Upgrade dialog or BYO settings"],
            ],
          }),
          el(
            56,
            816,
            682,
            110,
            "sticky",
            {
              kind: "sticky",
              text: "RATE LIMIT & IDEMPOTENCY NOTES:\n• Rate limit: 60 req/min per user   |   Safe retry key: `idempotencyKey` header/field",
              lang: "en",
            },
            { stickyColor: "yellow", fontSize: 13 },
          ),
        ];

      case "daily_routine":
        return [
          heading("Daily Focus & Reflection — [আজকের তারিখ]", "bn", "#D98324"),
          el(
            56,
            118,
            682,
            100,
            "sticky",
            {
              kind: "sticky",
              text: "MORNING INTENTION (সকালের লক্ষ্য):\n• আজকের ১টি কাজ যা শেষ করলেই দিনটি সফল হবে: [এখানে লিখুন…]\n• Energy Level: [৮/১০]",
              lang: "bn",
            },
            { stickyColor: "yellow", fontSize: 14 },
          ),
          el(56, 234, 682, 300, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["সময় (Time Block)", "Focus Activity / কাজ", "Priority", "Done?"],
              ["সকাল ৬:০০ - ৮:০০", "[ফজর, হাঁটা/ব্যায়াম ও পড়াশোনা]", "High", "☐"],
              ["সকাল ৯:০০ - ১:০০", "[Deep Work — ১নং প্রজেক্ট/পড়া]", "Must", "☐"],
              ["বিকাল ৩:০০ - ৬:০০", "[কমিউনিকেশন, কল ও রিভিশন]", "Normal", "☐"],
              ["রাত ৮:০০ - ১০:০০", "[হালকা পড়া ও পরিবারকে সময়]", "Balance", "☐"],
            ],
          }),
          el(56, 550, 332, 220, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "কমপক্ষে ২ লিটার পানি পান ও স্বাস্থ্যকর খাবার", checked: false },
              { text: "২ ঘণ্টা মোবাইল ছাড়া Deep Work", checked: false },
              { text: "৩০ মিনিট বই পড়া বা স্কিল শেখা", checked: false },
              { text: "রাত ১১টার মধ্যে ঘুম", checked: false },
            ],
          }),
          el(
            406,
            550,
            332,
            220,
            "sticky",
            {
              kind: "sticky",
              text: "EVENING GRATITUDE & WIN (সন্ধ্যা রিভিউ):\n• আজ যে ৩টি বিষয়ে কৃতজ্ঞ: [লিখুন…]\n• আজ কী নতুন শিখলাম: [লিখুন…]",
              lang: "bn",
            },
            { stickyColor: "green", fontSize: 13 },
          ),
          el(
            56,
            786,
            682,
            110,
            "text",
            {
              kind: "text",
              text: "TOMORROW'S FIRST STEP (আগামীকাল সকালের প্রথম কাজ): [ঘুম থেকে উঠে সবার আগে যে কাজটি শুরু করব…]",
              lang: "bn",
            },
            { fontSize: 14, fontFamily: "bn" },
          ),
        ];

      case "book_notes":
        return [
          heading("Book / Podcast / Article Digest — [Title]", "bn", "#7C3AED"),
          el(
            56,
            118,
            332,
            160,
            "sticky",
            {
              kind: "sticky",
              text: "SOURCE & CORE THESIS\n• Title / Author: [নাম ও লেখক]\n• Category: [বই / ভিডিও / আর্টিকেল]\n• Core Message: [মূল বক্তব্য ১ লাইনে]",
              lang: "bn",
            },
            { stickyColor: "yellow", fontSize: 13 },
          ),
          el(
            406,
            118,
            332,
            160,
            "sticky",
            {
              kind: "sticky",
              text: "MEMORABLE QUOTES (প্রিয় উক্তি)\n\n“এখানে সবচেয়ে অনুপ্রেরণাদায়ক বা গুরুত্বপূর্ণ একটি উদ্ধৃতি লিখুন…” — (পৃষ্ঠা __)",
              lang: "bn",
            },
            { stickyColor: "purple", fontSize: 13 },
          ),
          el(56, 294, 682, 250, "list", {
            kind: "list",
            variant: "ordered",
            items: [
              { text: "Key Insight 1: [১ম গুরুত্বপূর্ণ শিক্ষা নিজের ভাষায়]" },
              { text: "Key Insight 2: [২য় গুরুত্বপূর্ণ শিক্ষা]" },
              { text: "Key Insight 3: [৩য় গুরুত্বপূর্ণ শিক্ষা]" },
              { text: "Key Insight 4: [গুরুত্বপূর্ণ ফ্রেমওয়ার্ক বা মডেল]" },
            ],
          }),
          el(
            56,
            560,
            682,
            160,
            "text",
            {
              kind: "text",
              text: "PERSONAL REFLECTION & CRITIQUE (আমার মতামত):\n[লেখকের কোন যুক্তির সাথে আমি একমত, এবং কোন বিষয়টি আমার কাজ বা পড়াশোনায় ভিন্নভাবে প্রয়োগ করা উচিত…]",
              lang: "bn",
            },
            { fontSize: 14, fontFamily: "bn" },
          ),
          el(56, 736, 682, 160, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "Action 1: [এই সপ্তাহেই বাস্তবে কী প্রয়োগ করব?]", checked: false },
              { text: "Action 2: [কার সাথে এই আইডিয়া শেয়ার করব?]", checked: false },
              { text: "Action 3: [পরবর্তী সংশ্লিষ্ট বই/টপিক নোট]", checked: false },
            ],
          }),
        ];

      case "bd_modern_cv":
        return [
          heading("CURRICULUM VITAE — [Your Full Name]", "en", "#0F766E"),
          el(
            56,
            118,
            682,
            76,
            "text",
            {
              kind: "text",
              text: "Phone: [+880 1XXX-XXXXXX]   |   Email: [you@example.com]   |   Address: [Mirpur, Dhaka]\nPortfolio / LinkedIn: [linkedin.com/in/username]   |   Target Role: [Software Engineer / Executive]",
              lang: "en",
            },
            { fontSize: 13, fontFamily: "sans" },
          ),
          el(
            56,
            210,
            682,
            92,
            "sticky",
            {
              kind: "sticky",
              text: "CAREER OBJECTIVE\n• [Results-driven professional seeking a role in … where my skills in … deliver measurable business impact.]",
              lang: "en",
            },
            { stickyColor: "blue", fontSize: 13 },
          ),
          el(
            56,
            318,
            220,
            260,
            "sticky",
            {
              kind: "sticky",
              text: "CORE SKILLS\n• Technical: [TypeScript, Excel, Photoshop]\n• Tools: [Git, Analytics, Office]\n• Languages: [Bangla (Native), English (Fluent)]\n• Soft Skills: [Leadership, Ownership]",
              lang: "bn",
            },
            { stickyColor: "yellow", fontSize: 12 },
          ),
          el(294, 318, 444, 260, "list", {
            kind: "list",
            variant: "bullet",
            items: [
              { text: "Experience 1: [Role Title] at [Company, 2024–Present] — Key measurable achievement" },
              { text: "Experience 2: [Previous Role] at [Org, 2022–2024] — Delivered X impact" },
              { text: "Key Responsibility: [Team coordination / System build / Client delivery]" },
              { text: "Recognition: [Employee of Quarter / Competition Award]" },
            ],
          }),
          el(56, 594, 682, 230, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Exam / Degree", "Institution / Board", "Group / Subject", "GPA / CGPA", "Year"],
              ["BSc / Honours", "[DU / BUET / NSU]", "[CSE / BBA / English]", "[3.75 / 4.00]", "[2024]"],
              ["HSC", "[Dhaka Board]", "[Science / Business]", "[5.00 / 5.00]", "[2019]"],
              ["SSC", "[Dhaka Board]", "[Science]", "[5.00 / 5.00]", "[2017]"],
            ],
          }),
          el(56, 840, 332, 190, "list", {
            kind: "list",
            variant: "bullet",
            items: [
              { text: "Project 1: [Name — 1-line outcome / URL]" },
              { text: "Project 2: [Certification / Training]" },
              { text: "Extra-Curricular: [Club / Volunteering]" },
            ],
          }),
          el(
            406,
            840,
            332,
            190,
            "sticky",
            {
              kind: "sticky",
              text: "REFERENCES & DECLARATION\n• Referee 1: [Name, Title, Org, Phone]\n• I certify all details above are true.\n\nDate: [06 Dec 2026]   Sign: ____________",
              lang: "en",
            },
            { stickyColor: "green", fontSize: 12 },
          ),
        ];

      case "bd_biodata":
        return [
          heading("জীবনবৃত্তান্ত / BIO-DATA — [সম্পূর্ণ নাম]", "bn", "#0F766E"),
          el(56, 118, 682, 370, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["ব্যক্তিগত তথ্য / Field", "বিবরণ / Particulars"],
              ["পূর্ণ নাম (Full Name)", "[আবেদনকারীর পূর্ণ নাম বাংলা ও ইংরেজিতে]"],
              ["পিতার নাম (Father's Name)", "[পিতার নাম]"],
              ["মাতার নাম (Mother's Name)", "[মাতার নাম]"],
              ["জন্ম তারিখ ও জাতীয়তা", "[০১ জানুয়ারি ১৯৯৮]   |   বাংলাদেশি (জন্মসূত্রে)"],
              ["জাতীয় পরিচয়পত্র (NID) ও ধর্ম", "[NID নম্বর]   |   [ধর্ম ও বৈবাহিক অবস্থা]"],
              ["মোবাইল ও ইমেইল", "[+880 1XXX-XXXXXX]   |   [you@example.com]"],
              ["বর্তমান ঠিকানা", "[বাসা, রোড, থানা, জেলা]"],
              ["স্থায়ী ঠিকানা", "[গ্রাম/বাড়ি, ডাকঘর, উপজেলা, জেলা]"],
            ],
          }),
          el(56, 504, 682, 210, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["পরীক্ষা / Exam", "বোর্ড / বিশ্ববিদ্যালয়", "বিভাগ / বিষয়", "ফলাফল (GPA)", "পাশের সাল"],
              ["স্নাতক / Honours", "[বিশ্ববিদ্যালয়]", "[বিষয়]", "[৩.৬৫ / ৪.০০]", "[২০২৩]"],
              ["এইচ.এস.সি (HSC)", "[বোর্ড]", "[বিভাগ]", "[৫.০০]", "[২০১৮]"],
              ["এস.এস.সি (SSC)", "[বোর্ড]", "[বিভাগ]", "[৫.০০]", "[২০১৬]"],
            ],
          }),
          el(56, 730, 682, 150, "list", {
            kind: "list",
            variant: "bullet",
            items: [
              { text: "কম্পিউটার দক্ষতা: [MS Office, Bangla Bijoy/Avro Typing, Internet & Email]" },
              { text: "অভিজ্ঞতা / প্রশিক্ষণ: [প্রতিষ্ঠানের নাম, পদবি ও সময়কাল অথবা প্রযোজ্য প্রশিক্ষণ]" },
              { text: "ভাষা দক্ষতা: বাংলা (মাতৃভাষা) ও ইংরেজি (লিখন ও কথনে সাবলীল)" },
            ],
          }),
          el(
            56,
            896,
            682,
            140,
            "text",
            {
              kind: "text",
              text: "অঙ্গীকারনামা (Declaration): আমি এই মর্মে প্রত্যয়ন করছি যে, উপরে বর্ণিত সকল তথ্য সম্পূর্ণ সত্য ও নির্ভুল।\n\nতারিখ: [০৬/১২/২০২৬]                                              বিনীত নিবেদক / স্বাক্ষর: _______________________",
              lang: "bn",
            },
            { fontSize: 13, fontFamily: "bn" },
          ),
        ];

      case "cover_letter_bd":
        return [
          heading("Cover Letter — Application for [Job Title]", "en", "#2563EB"),
          el(
            56,
            118,
            682,
            140,
            "text",
            {
              kind: "text",
              text: "Date: [06 December 2026]\n\nTo,\nThe Hiring Manager / Head of HR\n[Company Name, Dhaka, Bangladesh]\n\nSubject: Application for the post of [Position Title].",
              lang: "en",
            },
            { fontSize: 13, fontFamily: "sans" },
          ),
          el(
            56,
            274,
            682,
            340,
            "text",
            {
              kind: "text",
              text: "Dear Sir / Madam,\n\nI am writing to express my strong interest in the [Position Title] position at [Company Name]. With [X years] of practical experience in [Core Domain/Skills], I am confident in my ability to add immediate value to your team.\n\nIn my previous work at [Previous Org / Academic Project], I successfully [Describe 1–2 measurable achievements, e.g., reduced turnaround time by 30% / managed client delivery]. I admire [Company Name]'s commitment to excellence and would welcome the opportunity to contribute.\n\nThank you for your time and consideration. I look forward to discussing my application at an interview.",
              lang: "en",
            },
            { fontSize: 13, fontFamily: "sans" },
          ),
          el(56, 630, 682, 190, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "Enclosure 1: Updated Curriculum Vitae (CV)", checked: true },
              { text: "Enclosure 2: Copies of Academic Transcripts & Certificates", checked: false },
              { text: "Enclosure 3: National ID (NID) Photocopy & 2 Passport Photos", checked: false },
            ],
          }),
          el(
            56,
            836,
            682,
            140,
            "text",
            {
              kind: "text",
              text: "Sincerely,\n\n_______________________\n[Your Full Name]\nPhone: [+880 1XXX-XXXXXX]   |   Email: [you@example.com]",
              lang: "en",
            },
            { fontSize: 13, fontFamily: "sans" },
          ),
        ];

      case "bangla_application":
        return [
          heading("আনুষ্ঠানিক আবেদনপত্র — [প্রতিষ্ঠানের নাম]", "bn", "#0F766E"),
          el(
            56,
            118,
            682,
            150,
            "text",
            {
              kind: "text",
              text: "তারিখ: [০৬ ডিসেম্বর ২০২৬]\n\nবরাবর,\n[অধ্যক্ষ / প্রধান শিক্ষক / ম্যানেজার / অফিসার ইনচার্জ],\n[প্রতিষ্ঠান বা অফিসের নাম ও ঠিকানা]।\n\nবিষয়: [আবেদনের সুনির্দিষ্ট বিষয়, যেমন— ৩ দিনের ছুটির / প্রত্যয়নপত্রের / সংযোগের জন্য আবেদন]।",
              lang: "bn",
            },
            { fontSize: 14, fontFamily: "bn" },
          ),
          el(
            56,
            284,
            682,
            360,
            "text",
            {
              kind: "text",
              text: "জনাব,\nযথাবিহীত সম্মানপূর্বক বিনীত নিবেদন এই যে, আমি [আপনার পরিচয়, যেমন— আপনার প্রতিষ্ঠানের একাদশ শ্রেণির নিয়মিত শিক্ষার্থী / মার্কেটিং বিভাগের কর্মকর্তা]। [এখানে আবেদনের মূল কারণ স্পষ্ট ও সংক্ষেপে লিখুন — যেমন পারিবারিক জরুরি কাজ / অসুস্থতা / দাপ্তরিক প্রয়োজন] কারণে আগামী [শুরুর তারিখ] থেকে [শেষের তারিখ] পর্যন্ত আমার [অনুরোধের বিবরণ] একান্ত প্রয়োজন।\n\nঅতএব, মহোদয়ের নিকট বিনীত আবেদন এই যে, আমার বিষয়টি সদয় বিবেচনা করে উল্লিখিত [ছুটি / সনদ / অনুমতি] মঞ্জুর করলে আমি চিরকৃতজ্ঞ থাকব।",
              lang: "bn",
            },
            { fontSize: 14, fontFamily: "bn" },
          ),
          el(56, 660, 332, 190, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "সংযুক্তি ১: জাতীয় পরিচয়পত্র / আইডি কার্ডের কপি", checked: true },
              { text: "সংযুক্তি ২: প্রাসঙ্গিক কাগজপত্র বা পূর্বের রশিদ", checked: false },
              { text: "সংযুক্তি ৩: অভিভাবক / সুপারভাইজারের সুপারিশ (যদি লাগে)", checked: false },
            ],
          }),
          el(
            406,
            660,
            332,
            190,
            "text",
            {
              kind: "text",
              text: "বিনীত নিবেদক,\n\n_______________________\nনাম: [আপনার পূর্ণ নাম]\nপদবি / শ্রেণি / রোল: [পদবি বা রোল]\nপ্রতিষ্ঠান / শাখা: [শাখার নাম]\nমোবাইল: [+880 1XXX-XXXXXX]",
              lang: "bn",
            },
            { fontSize: 13, fontFamily: "bn" },
          ),
        ];

      case "english_application":
        return [
          heading("Official Request / Leave Application", "en", "#1B1712"),
          el(
            56,
            118,
            682,
            130,
            "text",
            {
              kind: "text",
              text: "Date: [06 December 2026]\n\nTo: [HR Manager / Department Head / Principal]\n[Organization / Institution Name]\n\nSubject: Application for [Casual Leave / Bank Verification / Official Request].",
              lang: "en",
            },
            { fontSize: 13, fontFamily: "sans" },
          ),
          el(
            56,
            264,
            682,
            260,
            "text",
            {
              kind: "text",
              text: "Respected Sir / Madam,\n\nI would like to formally request [type of leave or official request, e.g., 3 days of casual leave from 08 Dec to 10 Dec 2026] due to [brief clear reason].\n\nDuring this period, all urgent responsibilities have been briefed to [Colleague / Team Backup] and I will remain reachable by phone/email for critical queries. Kindly approve my request and oblige.",
              lang: "en",
            },
            { fontSize: 13, fontFamily: "sans" },
          ),
          el(56, 540, 682, 180, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Leave / Request Item", "Date / Duration", "Handover / Contact", "Status"],
              ["[Casual / Medical Leave]", "[08–10 Dec 2026 (3 Days)]", "[Backup Name · Phone]", "Pending Approval"],
              ["[Urgent Deliverables]", "[Completed prior to leave]", "[Shared Drive Link]", "Ready"],
            ],
          }),
          el(
            56,
            736,
            332,
            170,
            "text",
            {
              kind: "text",
              text: "Yours sincerely,\n\n_______________________\n[Your Full Name]\nID / Dept: [EMP-012 / Engineering]\nPhone: [+880 1XXX-XXXXXX]",
              lang: "en",
            },
            { fontSize: 13, fontFamily: "sans" },
          ),
          el(
            406,
            736,
            332,
            170,
            "sticky",
            {
              kind: "sticky",
              text: "AUTHORITY / HR SECTION\n• Decision: [Approved / Declined]\n• Remarks: [Notes if any]\n• Sign & Seal: ________________\n• Date: [__/__/2026]",
              lang: "en",
            },
            { stickyColor: "yellow", fontSize: 12 },
          ),
        ];

      case "noc_experience_cert":
        return [
          heading("[COMPANY / ORGANIZATION NAME] — OFFICIAL LETTERHEAD", "en", "#0F766E"),
          el(
            56,
            118,
            682,
            74,
            "sticky",
            {
              kind: "sticky",
              text: "Address: [Office Address, Dhaka]   |   Ref No: [ORG/HR/2026/045]   |   Date: [06 Dec 2026]\nPhone: [+880 2-XXXXXXX]   |   Email / Web: [hr@company.com]",
              lang: "en",
            },
            { stickyColor: "blue", fontSize: 12 },
          ),
          el(
            56,
            208,
            682,
            320,
            "text",
            {
              kind: "text",
              text: "TO WHOM IT MAY CONCERN (অভিজ্ঞতা সনদ / No Objection Certificate)\n\nThis is to certify that Mr./Ms. [Employee Full Name], bearing NID No. [NID Number], has been serving / worked at [Organization Name] as a [Designation] in the [Department] department from [Joining Date] to [End Date / Present].\n\nDuring their tenure, we found them sincere, hardworking, and professionally competent. Furthermore, the organization has no objection to their [higher studies / passport renewal / visa application / career transition]. We wish them every success in future endeavors.",
              lang: "bn",
            },
            { fontSize: 13, fontFamily: "bn" },
          ),
          el(56, 544, 682, 200, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Official Record Field", "Verified Detail"],
              ["Employee Name & ID", "[Full Name]   |   ID: [EMP-104]"],
              ["Designation & Department", "[Senior Executive — Operations]"],
              ["Employment Period", "[01 Jan 2023 – Present]"],
              ["Document Purpose", "[Experience Verification / NOC for Passport & Visa]"],
            ],
          }),
          el(
            56,
            760,
            682,
            160,
            "text",
            {
              kind: "text",
              text: "Authorized Signatory:\n\n\n___________________________                                        ___________________________\n[Signatory Name & Designation]                                      [Official Company Seal / Stamp]\n[Organization Name]",
              lang: "en",
            },
            { fontSize: 13, fontFamily: "sans" },
          ),
        ];

      case "cash_memo_voucher":
        return [
          heading("ক্যাশ মেমো ও পেমেন্ট ভাউচার — [প্রতিষ্ঠানের নাম]", "bn", "#0F766E"),
          el(
            56,
            118,
            332,
            118,
            "sticky",
            {
              kind: "sticky",
              text: "গ্রাহক / প্রাপক (BILL TO):\n• নাম: [গ্রাহক বা প্রতিষ্ঠানের নাম]\n• মোবাইল: [+880 1XXX-XXXXXX]\n• ঠিকানা: [ঠিকানা লিখুন]",
              lang: "bn",
            },
            { stickyColor: "yellow", fontSize: 12 },
          ),
          el(
            406,
            118,
            332,
            118,
            "sticky",
            {
              kind: "sticky",
              text: "মেমো তথ্য (VOUCHER INFO):\n• মেমো নং: #CM-[২০২৬-০০১]\n• তারিখ: [০৬/১২/২০২৬]\n• পেমেন্ট: [Cash / bKash / Bank]",
              lang: "bn",
            },
            { stickyColor: "green", fontSize: 12 },
          ),
          el(56, 252, 682, 390, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["নং", "পণ্য বা সেবার বিবরণ (Description)", "পরিমাণ", "দর (৳)", "মোট (৳)"],
              ["১", "[প্রথম পণ্য বা সার্ভিসের বিবরণ]", "২", "৳১,৫০০", "৳৩,০০০"],
              ["২", "[দ্বিতীয় আইটেম / ডেলিভারি চার্জ]", "১", "৳৫০০", "৳৫০০"],
              ["৩", "[অতিরিক্ত আইটেম (প্রয়োজনে)]", "১", "৳০", "৳০"],
              ["", "সর্বমোট (Subtotal)", "", "", "৳৩,৫০০"],
              ["", "ছাড় / অগ্রিম (Discount / Paid)", "", "", "৳০"],
              ["", "নিট প্রদেয় (GRAND TOTAL ৳)", "", "", "৳৩,৫০০"],
            ],
          }),
          el(
            56,
            658,
            682,
            86,
            "sticky",
            {
              kind: "sticky",
              text: "কথায় (In Words): [তিন হাজার পাঁচ শত টাকা মাত্র।]\nনোট / শর্ত: [বিক্রিত পণ্য পরিবর্তনযোগ্য নয় / bKash Ref: ...]",
              lang: "bn",
            },
            { stickyColor: "blue", fontSize: 13 },
          ),
          el(
            56,
            760,
            332,
            120,
            "text",
            {
              kind: "text",
              text: "গ্রাহক / প্রাপকের স্বাক্ষর\n\n_______________________\nতারিখ:",
              lang: "bn",
            },
            { fontSize: 13, fontFamily: "bn" },
          ),
          el(
            406,
            760,
            332,
            120,
            "text",
            {
              kind: "text",
              text: "অনুমোদিত স্বাক্ষর ও সিল\n\n_______________________\n[দোকান বা অফিসের নাম]",
              lang: "bn",
            },
            { fontSize: 13, fontFamily: "bn" },
          ),
        ];

      case "rent_service_agreement":
        return [
          heading("বাড়িভাড়া / সার্ভিস চুক্তিপত্র (Official Agreement)", "bn", "#D98324"),
          el(
            56,
            118,
            332,
            140,
            "sticky",
            {
              kind: "sticky",
              text: "১ম পক্ষ (মালিক / দাতা):\n• নাম: [পূর্ণ নাম]\n• পিতা: [পিতার নাম]\n• NID: [নম্বর] · ফোন: [নম্বর]\n• ঠিকানা: [ঠিকানা]",
              lang: "bn",
            },
            { stickyColor: "blue", fontSize: 12 },
          ),
          el(
            406,
            118,
            332,
            140,
            "sticky",
            {
              kind: "sticky",
              text: "২য় পক্ষ (ভাড়াটিয়া / গ্রহীতা):\n• নাম: [পূর্ণ নাম]\n• পিতা: [পিতার নাম]\n• NID: [নম্বর] · ফোন: [নম্বর]\n• ঠিকানা: [স্থায়ী ঠিকানা]",
              lang: "bn",
            },
            { stickyColor: "orange", fontSize: 12 },
          ),
          el(56, 274, 682, 200, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["চুক্তির প্রধান শর্ত (Key Clause)", "নির্ধারিত তথ্য ও পরিমাণ (৳)"],
              ["সম্পত্তি / সার্ভিসের বিবরণ", "[ফ্ল্যাট নং / অফিস স্পেস / সার্ভিসের নাম ও ঠিকানা]"],
              ["মাসিক ভাড়া বা সার্ভিস ফি", "[৳১৫,০০০ (প্রতি মাসের ৭ তারিখের মধ্যে পরিশোধযোগ্য)]"],
              ["অগ্রিম / জামানত (Security Deposit)", "[৳৩০,০০০ (চুক্তি শেষে ফেরতযোগ্য)]"],
              ["মেয়াদ ও নোটিশ পিরিয়ড", "[২ বছর · কার্যকর: ০১/১২/২০২৬ · ২ মাসের পূর্ব নোটিশ]"],
            ],
          }),
          el(56, 490, 682, 290, "list", {
            kind: "list",
            variant: "ordered",
            items: [
              { text: "২য় পক্ষ প্রতি মাসের নির্ধারিত তারিখের মধ্যে ভাড়া/ফি পরিশোধ করে রশিদ সংগ্রহ করবেন।" },
              { text: "বিদ্যুৎ, গ্যাস, পানি ও সার্ভিস চার্জ মিটার ও বিল অনুযায়ী ২য় পক্ষ পরিশোধ করবেন।" },
              { text: "১ম পক্ষের লিখিত অনুমতি ছাড়া কোনো অবকাঠামোগত পরিবর্তন বা সাবলেট করা যাবে না।" },
              { text: "কোনো পক্ষ চুক্তি বাতিল করতে চাইলে অন্তত ৬০ দিন আগে লিখিত নোটিশ প্রদান করবেন।" },
              { text: "সকল তথ্য ও শর্ত উভয় পক্ষ সুস্থ মস্তিষ্কে পাঠ করে স্বাক্ষর করলেন।" },
            ],
          }),
          el(
            56,
            796,
            682,
            160,
            "text",
            {
              kind: "text",
              text: "১ম পক্ষের স্বাক্ষর: _____________________          ২য় পক্ষের স্বাক্ষর: _____________________\n\nসাক্ষী ১ (নাম ও ফোন): ___________________          সাক্ষী ২ (নাম ও ফোন): ___________________",
              lang: "bn",
            },
            { fontSize: 13, fontFamily: "bn" },
          ),
        ];

      case "office_notice_circular":
        return [
          heading("[প্রতিষ্ঠানের নাম] — জরুরি অফিস নোটিশ / Circular", "bn", "#DC2626"),
          el(
            56,
            118,
            682,
            74,
            "sticky",
            {
              kind: "sticky",
              text: "স্মারক নং (Ref): [অফিস/প্রশা/২০২৬/১২৮]   |   প্রকাশের তারিখ: [০৬/১২/২০২৬]   |   কার্যকর: [আগামীকাল থেকে]",
              lang: "bn",
            },
            { stickyColor: "yellow", fontSize: 13 },
          ),
          el(
            56,
            208,
            682,
            260,
            "text",
            {
              kind: "text",
              text: "বিষয়: [নোটিশের মূল বিষয় — যেমন অফিস সময়সূচি / বার্ষিক ছুটি / নিরাপত্তা নির্দেশনা প্রসঙ্গে]।\n\nএতদ্বারা অত্র প্রতিষ্ঠানের সকল কর্মকর্তা, কর্মচারী ও সংশ্লিষ্ট সকলের অবগতির জন্য জানানো যাচ্ছে যে, প্রশাসনিক সিদ্ধান্ত মোতাবেক আগামী [তারিখ] হতে নিম্নোক্ত নিয়মাবলি কার্যকর করা হবে।\n\nসকলকে নির্ধারিত সময় ও নির্দেশনা যথাযথভাবে অনুসরণ করার জন্য বিশেষভাবে অনুরোধ করা হলো।",
              lang: "bn",
            },
            { fontSize: 14, fontFamily: "bn" },
          ),
          el(56, 484, 682, 230, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "নির্দেশনা ১: [সকলকে সকাল ৯:৩০ মিনিটের মধ্যে উপস্থিতি নিশ্চিত করতে হবে]", checked: false },
              { text: "নির্দেশনা ২: [ছুটি বা অনুপস্থিতির ক্ষেত্রে পূর্বানুমতি বাধ্যতামূলক]", checked: false },
              { text: "নির্দেশনা ৩: [প্রয়োজনীয় রিপোর্ট প্রতিদিন বিকাল ৫টার আগে জমা দিন]", checked: false },
              { text: "নির্দেশনা ৪: [জরুরি যোগাযোগ: অ্যাডমিন ডেস্ক / এক্সটেনশন ১০১]", checked: false },
            ],
          }),
          el(
            56,
            730,
            332,
            170,
            "text",
            {
              kind: "text",
              text: "সদয় অবগতি ও প্রয়োজনীয় ব্যবস্থা গ্রহণের জন্য অনুলিপি:\n• ১. সকল বিভাগীয় প্রধান\n• ২. হিসাব ও মানবসম্পদ বিভাগ\n• ৩. নোটিশ বোর্ড / ডিজিটাল আর্কাইভ",
              lang: "bn",
            },
            { fontSize: 13, fontFamily: "bn" },
          ),
          el(
            406,
            730,
            332,
            170,
            "text",
            {
              kind: "text",
              text: "কর্তৃপক্ষের আদেশক্রমে,\n\n_______________________\n[নাম ও পদবি — যেমন ব্যবস্থাপনা পরিচালক]\n[প্রতিষ্ঠানের নাম ও সিল]",
              lang: "bn",
            },
            { fontSize: 13, fontFamily: "bn" },
          ),
        ];

      case "daily_attendance_handover":
        return [
          heading("দৈনিক স্টাফ হাজিরা ও শিফট হ্যান্ডওভার — [তারিখ]", "bn", "#0F766E"),
          el(
            56,
            118,
            682,
            74,
            "sticky",
            {
              kind: "sticky",
              text: "তারিখ (Date): [০৬/১২/২০২৬]   |   শাখা / শিফট: [Main Branch · Day]   |   ইনচার্জ: [নাম]",
              lang: "bn",
            },
            { stickyColor: "green", fontSize: 13 },
          ),
          el(56, 208, 682, 380, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["কর্মীর নাম", "পদবি / শাখা", "আগমন (In)", "প্রস্থান (Out)", "আজকের কাজের বিবরণ ও স্ট্যাটাস"],
              ["[১. রফিকুল ইসলাম]", "Sales Lead", "০৯:০০ AM", "০৬:০০ PM", "[১২টি ক্লায়েন্ট কল ও ৩টি ডেলিভারি সম্পন্ন]"],
              ["[২. তানজিলা আক্তার]", "Accounts", "০৯:১০ AM", "০৬:০০ PM", "[দৈনিক ক্যাশ হিসাব ও bKash রিকনসাইল]"],
              ["[৩. মেহেদী হাসান]", "Support", "০৯:৩০ AM", "০৬:৩০ PM", "[সাপোর্ট টিকিট #৪১–#৫২ সমাধান]"],
              ["[৪. নুসরাত জাহান]", "Operations", "১০:০০ AM", "০৭:০০ PM", "[ইনভেন্টরি আপডেট ও প্যাকেজিং]"],
              ["[৫. —]", "—", "—", "—", "[অতিরিক্ত স্টাফ / নোট]"],
            ],
          }),
          el(56, 604, 420, 230, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "পরবর্তী শিফটের জরুরি কাজ ১: [যে কাজটি বাকি রয়েছে]", checked: false },
              { text: "পেন্ডিং ডেলিভারি / ফলো-আপ: [ক্লায়েন্ট নাম ও ফোন]", checked: false },
              { text: "স্টক বা অফিস সাপ্লাই প্রয়োজন: [তালিকা লিখুন]", checked: false },
            ],
          }),
          el(
            494,
            604,
            244,
            230,
            "sticky",
            {
              kind: "sticky",
              text: "ক্যাশ ও নোট (CLOSING):\n• প্রারম্ভিক ক্যাশ: [৳__]\n• দিনের মোট বিক্রি: [৳__]\n• হাতে জমা ক্যাশ: [৳__]\n\nসুপারভাইজার স্বাক্ষর: _________",
              lang: "bn",
            },
            { stickyColor: "orange", fontSize: 12 },
          ),
        ];

      case "budget_tracker":
      default:
        return [
          heading("Monthly Budget & Expense Ledger — [মাস ও সাল]", "bn", "#0F766E"),
          el(
            56,
            118,
            216,
            130,
            "sticky",
            {
              kind: "sticky",
              text: "TOTAL INCOME\n\n• Salary / Work: [৳__]\n• Freelance / Other: [৳__]\n• Total: [৳__]",
              lang: "bn",
            },
            { stickyColor: "green", fontSize: 13 },
          ),
          el(
            289,
            118,
            216,
            130,
            "sticky",
            {
              kind: "sticky",
              text: "FIXED BUDGET\n\n• Rent / Bills: [৳__]\n• Food / Transport: [৳__]\n• Total Cap: [৳__]",
              lang: "bn",
            },
            { stickyColor: "blue", fontSize: 13 },
          ),
          el(
            522,
            118,
            216,
            130,
            "sticky",
            {
              kind: "sticky",
              text: "SAVINGS GOAL\n\n• Target Savings: [৳__]\n• Emergency / DPS: [৳__]\n• Saved %: [__%]",
              lang: "bn",
            },
            { stickyColor: "yellow", fontSize: 13 },
          ),
          el(56, 264, 682, 340, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Date / তারিখ", "Category / খাত", "Description / বিবরণ", "Amount (৳)", "Paid Via"],
              ["[০১/১২]", "Rent & Utility", "[বাসা ভাড়া / বিদ্যুৎ বিল]", "[৳১২,০০০]", "Bank"],
              ["[০৩/১২]", "Groceries", "[বাজার ও নিত্যপ্রয়োজনীয়]", "[৳২,৫০০]", "Cash"],
              ["[০৫/১২]", "Internet & Mobile", "[ব্রডব্যান্ড ও রিচার্জ]", "[৳১,০০০]", "bKash"],
              ["[০৬/১২]", "Education / Tools", "[বই / সাবস্ক্রিপশন]", "[৳৫০০]", "bKash"],
              ["", "TOTAL SPENT", "", "[৳১৬,০০০]", ""],
            ],
          }),
          el(56, 620, 332, 200, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "সেভিংস টাকা মাসের শুরুতেই আলাদা করা হয়েছে", checked: false },
              { text: "বাড়ি ভাড়া, বিদ্যুৎ ও ইন্টারনেট বিল পরিশোধ", checked: false },
              { text: "অপ্রয়োজনীয় সাবস্ক্রিপশন বাদ দেওয়া হয়েছে", checked: false },
            ],
          }),
          el(
            406,
            620,
            332,
            200,
            "sticky",
            {
              kind: "sticky",
              text: "MONTH-END SUMMARY & CUTBACKS:\n• Remaining Balance: [৳__]\n• যে খাতে পরের মাসে খরচ কমাব: [এখানে লিখুন…]",
              lang: "bn",
            },
            { stickyColor: "orange", fontSize: 13 },
          ),
        ];
    }
  })();

  return applySlotValues(raw, slotValues);
}

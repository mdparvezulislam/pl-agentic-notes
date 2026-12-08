import { z } from "zod";
import type { ElementContent, ElementStyle, ElementType, TextRun } from "@/lib/notebooks/elements";
import { PAGE_HEIGHT, PAGE_WIDTH } from "@/lib/notebooks/geometry";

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
        items: z.array(SlotListItemSchema).min(0).max(20),
      }),
    )
    .max(6)
    .optional(),
  tables: z
    .array(
      z.object({
        rows: z.array(SlotTableRowSchema).min(0).max(15),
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
    id: "presentation_deck",
    name: "Presentation Deck Blueprint",
    nameBn: "প্রেজেন্টেশন ও স্লাইড ডেক",
    description: "Data-backed slide deck: Minto pyramid, narrative arc, slide-by-slide outline, native PPTX & HTML export",
    structure: "Brief · Minto · Arc Flow · Slide Table · Notes",
    category: "Business",
    badge: "Deck",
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
    id: "system_architecture_blueprint",
    name: "A–Z Project & System Design",
    nameBn: "A–Z প্রজেক্ট ও সিস্টেম ডিজাইন",
    description: "Full A–Z project setup: stack, 5-node diagram, data models, MVP & AI spec",
    structure: "Stack · Diagram · Models · MVP · AI Spec",
    category: "Tech",
    badge: "System A-Z",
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
    id: "case_story",
    name: "Case Story & Life Arc",
    nameBn: "কেস স্টোরি ও জীবনগল্প",
    description: "End-to-end factual life/case story from voice or text: POV, arc, acts, lessons & source notes",
    structure: "Brief · Story Map · Arc Flow · 2-Col Acts · Lessons",
    category: "Analysis",
    badge: "Story",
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
    description: "Clean single-column experience, full GPA table, skills & references",
    structure: "Banner · Experience · GPA Table · Skills",
    category: "Career",
    badge: "CV",
  },
  {
    id: "bd_executive_cv",
    name: "Executive 2-Column CV",
    nameBn: "কর্পোরেট ২-কলাম সিভি",
    description: "Sidebar skills & personal profile with wide experience & education",
    structure: "Sidebar · Executive · Experience · GPA",
    category: "Career",
    badge: "Exec CV",
  },
  {
    id: "bd_ats_tech_cv",
    name: "ATS Tech / Engineering CV",
    nameBn: "টেক ও ইঞ্জিনিয়ারিং ATS সিভি",
    description: "Tech stack, impact-first engineering roles, projects & education",
    structure: "Stack · Impact · Projects · Education",
    category: "Career",
    badge: "Tech CV",
  },
  {
    id: "bd_photo_corporate_cv",
    name: "BD Corporate Photo CV",
    nameBn: "ছবিসহ কর্পোরেট বিডি সিভি",
    description: "Teal corporate layout with passport photo box, personal details, education & employment",
    structure: "Photo · Objective · Personal · Education · Career",
    category: "Career",
    badge: "Photo CV",
  },
  {
    id: "bdjobs_standard_cv",
    name: "BDJobs Standard Resume",
    nameBn: "বিডিজবস স্ট্যান্ডার্ড সিভি",
    description: "Classic BDJobs format with photo, academic & professional tables and career info",
    structure: "Photo · Tables · Career Info · Specialization",
    category: "Career",
    badge: "BDJobs",
  },
  {
    id: "bd_classic_formal_cv",
    name: "Classic Formal BD CV",
    nameBn: "ক্লাসিক ফরমাল চাকরির সিভি",
    description: "Formal Bangladeshi CV with photo, detailed working experience, degree list & computer literacy",
    structure: "Photo · Objective · Experience · Degrees · IT",
    category: "Career",
    badge: "Formal CV",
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
    description: "Shift summary, 6-staff attendance log, urgent handover & cash closing",
    structure: "Shift Info · 6-Row Attendance · Closing",
    category: "Office",
    badge: "Shift Log",
  },
  {
    id: "purchase_order_bd",
    name: "Purchase Order / Requisition",
    nameBn: "ক্রয়াদেশ ও রিকুইজিশন (PO)",
    description: "Vendor & PO metadata, BDT itemized quantity table, delivery terms & approvals",
    structure: "Vendor/PO · BDT Table · 3-Sign Approval",
    category: "Office",
    badge: "PO (৳)",
  },
  {
    id: "employee_appointment_offer",
    name: "Job Offer / Appointment Letter",
    nameBn: "চাকরির নিয়োগপত্র ও বেতন ছক",
    description: "Official letterhead, offer letter body, salary breakdown table (৳) & acceptance",
    structure: "Letterhead · Salary Table · Acceptance",
    category: "Career",
    badge: "Offer/Job",
  },
  {
    id: "police_bank_application",
    name: "Bank / Utility / Citizen Request",
    nameBn: "ব্যাংক, এনআইডি ও নাগরিক আবেদন",
    description: "Account/NID reference table, formal Bangla request letter & verification block",
    structure: "Ref Table · Bangla Letter · Verification",
    category: "Career",
    badge: "Bank/NID",
  },
  {
    id: "marriage_family_biodata",
    name: "Marriage / Family Bio-Data",
    nameBn: "বিবাহ ও পারিবারিক বায়োডাটা",
    description: "Personal & religious details, academic/job records, family tree table & guardian contact",
    structure: "Personal · Education · Family · Contact",
    category: "Career",
    badge: "পারিবারিক",
  },
  {
    id: "salary_payslip_bd",
    name: "Monthly Salary Payslip (৳)",
    nameBn: "কর্মীর মাসিক বেতন স্লিপ (Pay Slip)",
    description: "Employee meta, side-by-side Earnings & Deductions (৳) tables, Net Pay & HR sign",
    structure: "Emp Meta · Earnings/Deductions · Net ৳",
    category: "Office",
    badge: "Payslip ৳",
  },
  {
    id: "daily_expense_voucher",
    name: "Conveyance & TA/DA Bill (৳)",
    nameBn: "অফিস যাতায়াত ও কনভেয়েন্স বিল",
    description: "Trip date/route/transport/purpose ledger (৳), in-words total & 3-step approval",
    structure: "Claimant · 6-Trip Table · 3-Sign Approval",
    category: "Office",
    badge: "TA/DA (৳)",
  },
  {
    id: "quotation_tender_bd",
    name: "Corporate Price Quotation",
    nameBn: "কর্পোরেট দরপত্র ও প্রাইস কোটেশন",
    description: "Supplier letterhead, procurement recipient, BDT rate + VAT table & T&C",
    structure: "Letterhead · Rate/VAT Table · Terms/Seal",
    category: "Business",
    badge: "Quotation",
  },
  {
    id: "tuition_batch_sheet",
    name: "Coaching Batch Fee & Marks",
    nameBn: "ব্যাচ হাজিরা, মাসিক ফি ও রেজাল্ট",
    description: "Batch schedule bar, 8-student fee/score ledger (৳) & pending fee follow-ups",
    structure: "Batch Info · 8-Student Ledger · Summary",
    category: "Teacher",
    badge: "Batch/Fee",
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

function unescapeSlotText(value: string): string {
  return value
    .replace(/\\r\\n/g, "\n")
    .replace(/\\n/g, "\n")
    .replace(/\\t/g, "  ")
    .replace(/\*\*([^*\n]+)\*\*/g, "$1")
    .trim();
}

const SINGLE_PAGE_LAYOUT_IDS = new Set([
  "bd_modern_cv",
  "bd_executive_cv",
  "bd_ats_tech_cv",
  "bd_photo_corporate_cv",
  "bdjobs_standard_cv",
  "bd_classic_formal_cv",
  "bd_biodata",
  "marriage_family_biodata",
  "cover_letter_bd",
  "bangla_application",
  "english_application",
  "police_bank_application",
  "noc_experience_cert",
  "employee_appointment_offer",
  "cash_memo_voucher",
  "purchase_order_bd",
  "salary_payslip_bd",
  "daily_expense_voucher",
  "rent_service_agreement",
  "office_notice_circular",
  "daily_attendance_handover",
  "quotation_tender_bd",
  "campaign_planner",
  "invoice_quote",
  "meeting_summary",
  "bug_report",
  "api_spec",
  "daily_routine",
  "budget_tracker",
]);

export function isSinglePageLayout(layoutId: string): boolean {
  return SINGLE_PAGE_LAYOUT_IDS.has(layoutId);
}

function hasBanglaChars(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text);
}

function estimateElementHeight(
  el: BuiltLayoutElement,
  shrinkToFit = false,
  compactScale = 1,
): number {
  const { content, width, height, style } = el;
  if (content.kind === "text" || content.kind === "sticky") {
    const fontSize = style.fontSize ?? (content.kind === "sticky" ? 13 : 14);
    const isBn = hasBanglaChars(content.text);
    // Preserve Bangla line-height >= 1.72 so matras and conjuncts never clip.
    const lineHeightFactor = isBn ? 1.72 : fontSize >= 18 ? 1.48 : 1.58;
    const lineHeight = fontSize * lineHeightFactor;
    const charWidth = fontSize * (isBn ? 0.68 : 0.56);
    const padX = content.kind === "sticky" ? 28 : 20;
    const charsPerLine = Math.max(14, Math.floor((width - padX) / charWidth));
    const lines = content.text.split("\n").reduce(
      (sum, line) => sum + Math.max(1, Math.ceil(Math.max(1, line.length) / charsPerLine)),
      0,
    );
    const padY = content.kind === "sticky" ? 28 : 22;
    const estimated = Math.ceil(lines * lineHeight + padY);
    void compactScale;
    return shrinkToFit ? Math.max(40, estimated) : Math.max(height, estimated);
  }

  if (content.kind === "list") {
    const allText = content.items.map((i) => i.text).join(" ");
    const isBn = hasBanglaChars(allText);
    const fontSize = style.fontSize ?? 14;
    const charWidth = fontSize * (isBn ? 0.68 : 0.56);
    const charsPerLine = Math.max(14, Math.floor((width - 44) / charWidth));
    const rowStep = Math.ceil(fontSize * (isBn ? 1.72 : 1.56));
    const itemPad = 6;
    const totalHeight = content.items.reduce((sum, item) => {
      const wrapped = item.text
        .split("\n")
        .reduce((lines, part) => lines + Math.max(1, Math.ceil(Math.max(1, part.length) / charsPerLine)), 0);
      return sum + wrapped * rowStep + itemPad;
    }, 20);
    return shrinkToFit ? Math.max(48, totalHeight) : Math.max(height, totalHeight);
  }

  if (content.kind === "table") {
    const colCount = Math.max(1, ...content.rows.map((r) => r.length));
    const colWidth = Math.max(48, Math.floor(width / colCount) - 16);
    const allCells = content.rows.flat().join(" ");
    const isBn = hasBanglaChars(allCells);
    const charsPerLine = Math.max(7, Math.floor(colWidth / (isBn ? 8.4 : 7.0)));
    const rowStep = isBn ? 22 : 18;
    const rowPad = 12;
    const totalHeight = content.rows.reduce((sum, row) => {
      const maxLines = Math.max(
        1,
        ...row.map((cell) => Math.max(1, Math.ceil((cell || " ").length / charsPerLine))),
      );
      return sum + maxLines * rowStep + rowPad;
    }, 10);
    return shrinkToFit ? Math.max(56, totalHeight) : Math.max(height, totalHeight);
  }

  return height;
}

function layoutWithGap(
  original: BuiltLayoutElement[],
  sized: BuiltLayoutElement[],
  minGap: number,
  compactGaps = false,
): BuiltLayoutElement[] {
  const result = sized.map((el) => ({ ...el }));
  const order = result
    .map((_, idx) => idx)
    .sort((a, b) => original[a]!.y - original[b]!.y || original[a]!.x - original[b]!.x);

  const placedIndices: number[] = [];

  for (const idxB of order) {
    const origB = original[idxB]!;
    let nextY = result[idxB]!.y;
    let hasPredecessor = false;
    let minRequiredY = 0;

    for (const idxA of placedIndices) {
      const origA = original[idxA]!;
      const curA = result[idxA]!;
      const horizOverlap =
        origA.x < origB.x + origB.width && origA.x + origA.width > origB.x;
      const origBottomA = origA.y + origA.height;

      if (horizOverlap && origB.y >= origBottomA - 8) {
        hasPredecessor = true;
        const curBottomA = curA.y + curA.height;
        const origGap = Math.max(0, origB.y - origBottomA);
        const effectiveMinGap =
          origA.type === "divider" || origB.type === "divider"
            ? Math.min(minGap, 8)
            : minGap;
        const targetGap = compactGaps
          ? Math.max(effectiveMinGap, Math.min(origGap, 14))
          : Math.max(effectiveMinGap, origGap);
        minRequiredY = Math.max(minRequiredY, curBottomA + targetGap);
      }
    }

    if (hasPredecessor) {
      nextY = compactGaps ? minRequiredY : Math.max(nextY, minRequiredY);
      result[idxB] = { ...result[idxB]!, y: nextY };
    }
    placedIndices.push(idxB);
  }

  return result;
}

function reflowAfterSlotValues(
  original: BuiltLayoutElement[],
  updated: BuiltLayoutElement[],
  replacedMask: boolean[],
  layoutId: string,
  forceCompactGaps = false,
): BuiltLayoutElement[] {
  const sized = updated.map((el, idx) => ({
    ...el,
    height: estimateElementHeight(el, replacedMask[idx], 1),
  }));

  const shouldCompact = forceCompactGaps || replacedMask.some(Boolean);
  let placed = layoutWithGap(original, sized, 12, shouldCompact);
  const pageLimit = PAGE_HEIGHT - 36;
  const maxBottom = placed.length > 0 ? Math.max(...placed.map((el) => el.y + el.height)) : 0;

  if (maxBottom > pageLimit) {
    const passes: Array<{ gap: number; minBodyFont: number; scale: number; step: number }> =
      isSinglePageLayout(layoutId)
        ? [
            { gap: 8, minBodyFont: 11, scale: 1, step: 0 },
            { gap: 7, minBodyFont: 11, scale: 0.94, step: 1 },
            { gap: 6, minBodyFont: 11, scale: 0.88, step: 2 },
            { gap: 5, minBodyFont: 10.5, scale: 0.84, step: 2.5 },
          ]
        : [
            { gap: 8, minBodyFont: 11, scale: 1, step: 0 },
            { gap: 8, minBodyFont: 11, scale: 0.96, step: 1 },
          ];

    for (const pass of passes) {
      const compacted = sized.map((el, idx) => {
        if (idx > 0 && (el.content.kind === "text" || el.content.kind === "sticky")) {
          const isBn = hasBanglaChars(el.content.text);
          const minFont = isBn ? Math.max(11, pass.minBodyFont) : pass.minBodyFont;
          const currentSize = el.style.fontSize ?? (el.content.kind === "sticky" ? 13 : 14);
          const nextSize = Math.max(minFont, currentSize - pass.step);
          const nextEl = {
            ...el,
            style: { ...el.style, fontSize: nextSize },
          };
          return {
            ...nextEl,
            height: estimateElementHeight(nextEl, replacedMask[idx], pass.scale),
          };
        }
        return {
          ...el,
          height: estimateElementHeight(el, replacedMask[idx], pass.scale),
        };
      });
      placed = layoutWithGap(original, compacted, pass.gap, shouldCompact);
      if (Math.max(...placed.map((el) => el.y + el.height)) <= pageLimit) {
        break;
      }
    }
  }

  return placed;
}

function buildCvStyledRuns(text: string, baseFontSize = 13.5): TextRun[] | undefined {
  if (!text.trim()) return undefined;
  const runs: TextRun[] = [];
  const lines = text.split("\n");
  lines.forEach((line, idx) => {
    const suffix = idx < lines.length - 1 ? "\n" : "";
    const trimmed = line.trim();
    if (
      /^(PROFESSIONAL SUMMARY|CAREER SUMMARY|CAREER OBJECTIVE|PERSONAL DETAILS|EDUCATIONAL QUALIFICATIONS?|ACADEMIC QUALIFICATION|PROFESSIONAL QUALIFICATION|EMPLOYMENT HISTORY|WORKING EXPERIENCE|WORK EXPERIENCE|EXPERIENCE|PROJECTS|TECHNICAL STACK|TECHNICAL SKILLS|CORE SKILLS & TOOLS|TRAINING & CERTIFICATIONS|COMPUTER LITERACY|SPECIAL QUALIFICATION|CAREER & APPLICATION INFORMATION|SPECIALIZATION|LANGUAGES & AVAILABILITY|PERSONAL DETAILS & REFERENCE)\b/i.test(
        trimmed,
      )
    ) {
      runs.push({
        text: line + suffix,
        fontWeight: "bold",
        fontSize: Math.min(16, baseFontSize + 1),
        color: "#0F172A",
      });
    } else if (/^[^•\n]{3,90}\s*\|\s*[^•\n]{2,60}$/.test(trimmed) && !trimmed.includes("@")) {
      runs.push({
        text: line + suffix,
        fontWeight: "bold",
        color: "#1E293B",
      });
    } else if (/^[A-Za-z][A-Za-z0-9\s/&'().-]{1,32}:\s+\S/.test(trimmed)) {
      const colonIdx = line.indexOf(":");
      runs.push({ text: line.slice(0, colonIdx + 1), fontWeight: "bold", color: "#0F172A" });
      runs.push({ text: line.slice(colonIdx + 1) + suffix });
    } else if (/^•\s+[^:]{2,32}:/.test(trimmed)) {
      const colonIdx = line.indexOf(":");
      runs.push({ text: line.slice(0, colonIdx + 1), fontWeight: "bold", color: "#0F172A" });
      runs.push({ text: line.slice(colonIdx + 1) + suffix });
    } else {
      runs.push({ text: line + suffix });
    }
  });
  return runs.some((r) => r.fontWeight === "bold") ? runs : undefined;
}

function buildReportStyledRuns(text: string, baseFontSize = 15): TextRun[] | undefined {
  if (!text.trim()) return undefined;
  const runs: TextRun[] = [];
  const lines = text.split("\n");
  lines.forEach((line, idx) => {
    const suffix = idx < lines.length - 1 ? "\n" : "";
    const trimmed = line.trim();
    if (/^(STORY MAP|ACTS 1–2|ACTS 3–4|SOURCE NOTES|STORY BRIEF|DECK BRIEF|GOVERNING THOUGHT|VERIFIED METRICS)/i.test(trimmed)) {
      runs.push({
        text: line + suffix,
        fontWeight: "bold",
        fontSize: Math.min(20, baseFontSize + 1),
        color: "#0F766E",
      });
    } else if (/^\d+\.\s+\S/.test(trimmed)) {
      runs.push({
        text: line + suffix,
        fontWeight: "bold",
        color: "#0F172A",
      });
    } else if (/^•\s+[^:]{2,36}:/.test(trimmed)) {
      const colonIdx = line.indexOf(":");
      runs.push({ text: line.slice(0, colonIdx + 1), fontWeight: "bold", color: "#1E293B" });
      runs.push({ text: line.slice(colonIdx + 1) + suffix });
    } else {
      runs.push({ text: line + suffix });
    }
  });
  return runs.some((r) => r.fontWeight === "bold") ? runs : undefined;
}

/**
 * Splits a tall built layout into page-sized chunks so elements never clip
 * below the A4 page boundary (`1123px`). Multi-paragraph text blocks split
 * cleanly at paragraph boundaries so Page 1 has no large empty bottom gap.
 */
export function splitLayoutOverflowPages<T extends { y: number; height: number }>(
  elements: T[],
  pageHeightLimit = PAGE_HEIGHT - 32,
): T[][] {
  if (elements.length === 0) return [];
  const maxBottom = Math.max(...elements.map((el) => el.y + el.height));
  if (maxBottom <= pageHeightLimit) return [elements];

  const page1: T[] = [];
  const overflow: T[] = [];

  for (const el of elements) {
    if (el.y + el.height <= pageHeightLimit) {
      page1.push(el);
      continue;
    }

    const maybeBuilt = el as unknown as BuiltLayoutElement;
    const remainingSpace = pageHeightLimit - el.y;
    if (
      overflow.length === 0 &&
      remainingSpace >= 120 &&
      maybeBuilt.content?.kind === "text" &&
      maybeBuilt.content.text.includes("\n")
    ) {
      const separator = maybeBuilt.content.text.includes("\n\n") ? "\n\n" : "\n";
      const paras = maybeBuilt.content.text.split(separator);
      let splitIdx = 0;
      for (let k = 1; k < paras.length; k++) {
        const candidateText = paras.slice(0, k).join(separator);
        const candidateHeight = estimateElementHeight(
          { ...maybeBuilt, content: { ...maybeBuilt.content, text: candidateText } },
          true,
          1,
        );
        if (candidateHeight <= remainingSpace) {
          splitIdx = k;
        } else {
          break;
        }
      }

      if (splitIdx >= 1 && splitIdx < paras.length) {
        const headText = paras.slice(0, splitIdx).join(separator);
        const tailText = paras.slice(splitIdx).join(separator);
        const baseSize = maybeBuilt.style?.fontSize ?? 15;
        const headEl: BuiltLayoutElement = {
          ...maybeBuilt,
          height: estimateElementHeight(
            { ...maybeBuilt, content: { ...maybeBuilt.content, text: headText } },
            true,
            1,
          ),
          content: {
            ...maybeBuilt.content,
            text: headText,
            runs: buildReportStyledRuns(headText, baseSize),
          },
        };
        const tailEl: BuiltLayoutElement = {
          ...maybeBuilt,
          id: crypto.randomUUID(),
          height: estimateElementHeight(
            { ...maybeBuilt, content: { ...maybeBuilt.content, text: tailText } },
            true,
            1,
          ),
          content: {
            ...maybeBuilt.content,
            text: tailText,
            runs: buildReportStyledRuns(tailText, baseSize),
          },
        };
        page1.push(headEl as unknown as T);
        overflow.push(tailEl as unknown as T);
        continue;
      }
    }

    if (
      overflow.length === 0 &&
      remainingSpace >= 120 &&
      maybeBuilt.content?.kind === "list" &&
      maybeBuilt.content.items.length >= 3
    ) {
      const items = maybeBuilt.content.items;
      let splitIdx = 0;
      for (let k = 1; k < items.length; k++) {
        const candidateHeight = estimateElementHeight(
          { ...maybeBuilt, content: { ...maybeBuilt.content, items: items.slice(0, k) } },
          true,
          1,
        );
        if (candidateHeight <= remainingSpace) {
          splitIdx = k;
        } else {
          break;
        }
      }
      if (splitIdx >= 1 && splitIdx < items.length) {
        const headItems = items.slice(0, splitIdx);
        const tailItems = items.slice(splitIdx);
        const headEl: BuiltLayoutElement = {
          ...maybeBuilt,
          height: estimateElementHeight(
            { ...maybeBuilt, content: { ...maybeBuilt.content, items: headItems } },
            true,
            1,
          ),
          content: { ...maybeBuilt.content, items: headItems },
        };
        const tailEl: BuiltLayoutElement = {
          ...maybeBuilt,
          id: crypto.randomUUID(),
          height: estimateElementHeight(
            { ...maybeBuilt, content: { ...maybeBuilt.content, items: tailItems } },
            true,
            1,
          ),
          content: { ...maybeBuilt.content, items: tailItems },
        };
        page1.push(headEl as unknown as T);
        overflow.push(tailEl as unknown as T);
        continue;
      }
    }

    overflow.push(el);
  }

  if (page1.length === 0 || overflow.length === 0) {
    return [elements];
  }

  const minOverflowY = Math.min(...overflow.map((el) => el.y));
  const rebasedOverflow = overflow.map((el) => ({
    ...el,
    y: 48 + (el.y - minOverflowY),
  }));

  // Compact vertical gaps in rebasedOverflow with predecessor awareness (no overlap, no large holes)
  const compactedOverflow = rebasedOverflow.map((el) => ({ ...el }));
  const overflowOrder = compactedOverflow
    .map((_, idx) => idx)
    .sort((a, b) => compactedOverflow[a]!.y - compactedOverflow[b]!.y);

  const placedOverflow: number[] = [];
  for (const idxB of overflowOrder) {
    const b = compactedOverflow[idxB]!;
    const maybeBuiltB = b as unknown as BuiltLayoutElement;
    const bx = maybeBuiltB.x ?? 0;
    const bw = maybeBuiltB.width ?? PAGE_WIDTH;
    let hasPred = false;
    let minRequiredY = 0;

    for (const idxA of placedOverflow) {
      const a = compactedOverflow[idxA]!;
      const maybeBuiltA = a as unknown as BuiltLayoutElement;
      const ax = maybeBuiltA.x ?? 0;
      const aw = maybeBuiltA.width ?? PAGE_WIDTH;
      const horizOverlap = ax < bx + bw && ax + aw > bx;
      if (horizOverlap && overflow[idxB]!.y >= overflow[idxA]!.y + overflow[idxA]!.height - 8) {
        hasPred = true;
        const origGap = Math.max(0, overflow[idxB]!.y - (overflow[idxA]!.y + overflow[idxA]!.height));
        minRequiredY = Math.max(minRequiredY, a.y + a.height + Math.max(10, Math.min(origGap, 14)));
      }
    }

    if (hasPred) {
      compactedOverflow[idxB] = { ...b, y: minRequiredY };
    }
    placedOverflow.push(idxB);
  }

  return [page1, ...splitLayoutOverflowPages(compactedOverflow, pageHeightLimit)];
}

/**
 * Applies AI/Voice-supplied slot overrides cleanly onto any layout skeleton
 * without breaking column coordinates or overlapping subsequent blocks.
 */
function normalizeAtsCvSlots(slotValues: LayoutSlotValues): LayoutSlotValues {
  const hasLegacyListsOrTables =
    (slotValues.lists && slotValues.lists.length > 0) ||
    (slotValues.tables && slotValues.tables.length > 0);
  if (!hasLegacyListsOrTables) return slotValues;

  const texts = [...(slotValues.texts ?? [])];
  const contact = texts[0] ?? "";
  const summaryOrStack = texts[1] ?? "";
  const tailLang = texts.length <= 3 ? (texts[2] ?? "") : (texts[5] ?? "");

  const expItems = slotValues.lists?.[0]?.items ?? [];
  const expText =
    expItems.length > 0
      ? `WORK EXPERIENCE\n${expItems.map((i) => `• ${i.text}`).join("\n")}`
      : (texts[2] ?? "");

  const projItems = slotValues.lists?.[1]?.items ?? [];
  const projText =
    projItems.length > 0
      ? `PROJECTS\n${projItems.map((i) => `• ${i.text}`).join("\n")}`
      : (texts[3] ?? "");

  const eduRows = slotValues.tables?.[0]?.rows ?? [];
  const eduText =
    eduRows.length > 0
      ? `EDUCATION & CERTIFICATIONS\n${eduRows
          .filter((r, idx) => !(idx === 0 && /degree|exam|cert/i.test(r[0] ?? "")))
          .map((r) => `• ${r.filter(Boolean).join(" | ")}`)
          .join("\n")}`
      : (texts[4] ?? "");

  return {
    ...slotValues,
    texts: [contact, summaryOrStack, expText, projText, eduText, tailLang],
    lists: undefined,
    tables: undefined,
  };
}

function applySlotValues(
  elements: BuiltLayoutElement[],
  rawSlotValues: LayoutSlotValues | undefined,
  layoutId: string,
): BuiltLayoutElement[] {
  if (!rawSlotValues) return elements;
  const slotValues =
    layoutId === "bd_ats_tech_cv" ? normalizeAtsCvSlots(rawSlotValues) : rawSlotValues;

  let textIdx = 0;
  let listIdx = 0;
  let tableIdx = 0;
  let codeIdx = 0;
  let eqIdx = 0;
  let diagIdx = 0;

  const replacedMask = new Array<boolean>(elements.length).fill(false);
  const omittedIndices = new Set<number>();

  const updated: BuiltLayoutElement[] = elements.map((item, idx) => {
    if (idx === 0 && item.content.kind === "text" && slotValues.heading?.trim()) {
      replacedMask[idx] = true;
      return {
        ...item,
        content: { ...item.content, text: unescapeSlotText(slotValues.heading) },
      };
    }

    if (idx > 0 && (item.content.kind === "text" || item.content.kind === "sticky")) {
      const replacement = slotValues.texts?.[textIdx++];
      if (typeof replacement === "string" && replacement === "") {
        omittedIndices.add(idx);
        return item;
      }
      if (typeof replacement === "string" && replacement.trim()) {
        replacedMask[idx] = true;
        const cleaned = unescapeSlotText(replacement);
        const styledRuns =
          layoutId === "case_story" || layoutId === "presentation_deck"
            ? buildReportStyledRuns(
                cleaned,
                item.style.fontSize ?? (item.content.kind === "sticky" ? 13.5 : 15),
              )
            : layoutId === "bd_ats_tech_cv" ||
                layoutId === "bd_modern_cv" ||
                layoutId === "bd_executive_cv" ||
                layoutId === "bd_photo_corporate_cv" ||
                layoutId === "bdjobs_standard_cv" ||
                layoutId === "bd_classic_formal_cv" ||
                layoutId === "employee_appointment_offer"
              ? buildCvStyledRuns(cleaned, item.style.fontSize ?? 13.5)
              : undefined;
        return {
          ...item,
          content:
            item.content.kind === "sticky"
              ? {
                  ...item.content,
                  text: cleaned,
                  lang: hasBanglaChars(cleaned) ? "bn" : "en",
                  ...(styledRuns ? { runs: styledRuns } : {}),
                }
              : {
                  ...item.content,
                  text: cleaned,
                  lang: hasBanglaChars(cleaned) ? "bn" : "en",
                  ...(styledRuns ? { runs: styledRuns } : {}),
                },
        };
      }
      return item;
    }

    if (item.content.kind === "list") {
      const replacement = slotValues.lists?.[listIdx++];
      if (replacement && replacement.items.length === 0) {
        omittedIndices.add(idx);
        return item;
      }
      if (replacement && replacement.items.length > 0) {
        replacedMask[idx] = true;
        return {
          ...item,
          content: {
            ...item.content,
            items: replacement.items.map((entry) => ({
              text: unescapeSlotText(entry.text),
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
      if (replacement && replacement.rows.length === 0) {
        omittedIndices.add(idx);
        return item;
      }
      if (replacement && replacement.rows.length > 0) {
        replacedMask[idx] = true;
        return {
          ...item,
          content: {
            ...item.content,
            rows: replacement.rows.map((row) => row.map((cell) => unescapeSlotText(cell))),
          },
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
            code: unescapeSlotText(replacement.code),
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

  if (omittedIndices.size > 0) {
    const keptOriginal = elements.filter((_, idx) => !omittedIndices.has(idx));
    const keptUpdated = updated.filter((_, idx) => !omittedIndices.has(idx));
    const keptMask = replacedMask.filter((_, idx) => !omittedIndices.has(idx));
    return reflowAfterSlotValues(keptOriginal, keptUpdated, keptMask, layoutId, true);
  }

  return reflowAfterSlotValues(elements, updated, replacedMask, layoutId);
}

export interface LayoutAuditIssue {
  kind: "overlap" | "out_of_bounds" | "clipped_text" | "excessive_gap" | "placeholder_leak";
  elementId?: string;
  pageIndex: number;
  message: string;
}

export interface LayoutAuditReport {
  passed: boolean;
  pageCount: number;
  issues: LayoutAuditIssue[];
  maxVerticalGap: number;
  minFontSize: number;
}

function hasUnfilledTemplatePlaceholder(text: string): boolean {
  const matches = text.match(/\[[^\]\n]{2,60}\]/g);
  if (!matches) return false;
  return matches.some((token) => {
    const inner = token.slice(1, -1).trim();
    // Allow genuine source/page/bridge citations such as [ds1.col.Revenue], [p.12], [1], [narrative bridge: ...]
    if (/^(ds\d+\b|p\.\s*\d+|narrative bridge:|\d+$|brief$)/i.test(inner)) {
      return false;
    }
    return true;
  });
}

/**
 * Deterministic spacing, text-clipping, bounds, overlap, and pagination validator.
 * Runs pure geometry checks on generated A4 layouts before/after page splitting.
 */
export function auditLayoutQuality(
  elements: BuiltLayoutElement[],
  opts: {
    maxVerticalGapPx?: number;
    singlePage?: boolean;
    checkPlaceholders?: boolean;
  } = {},
): LayoutAuditReport {
  const maxAllowedGap = opts.maxVerticalGapPx ?? 36;
  const pages = opts.singlePage ? [elements] : splitLayoutOverflowPages(elements);
  const issues: LayoutAuditIssue[] = [];
  let maxVerticalGap = 0;
  let minFontSize = Number.POSITIVE_INFINITY;

  pages.forEach((pageEls, pageIndex) => {
    for (let i = 0; i < pageEls.length; i++) {
      const el = pageEls[i]!;
      if (
        el.x < 0 ||
        el.y < 0 ||
        el.x + el.width > PAGE_WIDTH ||
        el.y + el.height > PAGE_HEIGHT
      ) {
        issues.push({
          kind: "out_of_bounds",
          elementId: el.id,
          pageIndex,
          message: `Element ${el.id} exceeds A4 bounds (${el.x},${el.y} ${el.width}x${el.height}).`,
        });
      }

      if (el.content.kind === "text" || el.content.kind === "sticky") {
        const fontSize = el.style.fontSize ?? (el.content.kind === "sticky" ? 13 : 14);
        minFontSize = Math.min(minFontSize, fontSize);
        const minHeight = estimateElementHeight(el, true, 1);
        if (el.height + 2 < minHeight) {
          issues.push({
            kind: "clipped_text",
            elementId: el.id,
            pageIndex,
            message: `Element ${el.id} height ${el.height}px is below estimated text height ${minHeight}px.`,
          });
        }
        if (opts.checkPlaceholders && hasUnfilledTemplatePlaceholder(el.content.text)) {
          issues.push({
            kind: "placeholder_leak",
            elementId: el.id,
            pageIndex,
            message: `Element ${el.id} contains unreplaced placeholder brackets.`,
          });
        }
      } else if (el.content.kind === "list" || el.content.kind === "table") {
        const minHeight = estimateElementHeight(el, true, 1);
        if (el.height + 2 < minHeight) {
          issues.push({
            kind: "clipped_text",
            elementId: el.id,
            pageIndex,
            message: `Element ${el.id} (${el.type}) height ${el.height}px is below estimated content height ${minHeight}px.`,
          });
        }
      }

      for (let j = i + 1; j < pageEls.length; j++) {
        const other = pageEls[j]!;
        const overlapX = el.x < other.x + other.width + 2 && other.x < el.x + el.width + 2;
        const overlapY = el.y < other.y + other.height + 2 && other.y < el.y + el.height + 2;
        if (overlapX && overlapY) {
          issues.push({
            kind: "overlap",
            elementId: el.id,
            pageIndex,
            message: `Elements ${el.id} and ${other.id} overlap.`,
          });
        }
      }
    }

    // Check consecutive vertical gaps between elements sharing horizontal band
    const sorted = [...pageEls].sort((a, b) => a.y - b.y || a.x - b.x);
    for (let j = 1; j < sorted.length; j++) {
      const curr = sorted[j]!;
      let nearestPredBottom = -1;
      for (let i = 0; i < j; i++) {
        const prev = sorted[i]!;
        const horizOverlap = prev.x < curr.x + curr.width && prev.x + prev.width > curr.x;
        const prevBottom = prev.y + prev.height;
        if (horizOverlap && prevBottom <= curr.y + 4 && prevBottom > nearestPredBottom) {
          nearestPredBottom = prevBottom;
        }
      }
      if (nearestPredBottom >= 0) {
        const gap = curr.y - nearestPredBottom;
        maxVerticalGap = Math.max(maxVerticalGap, gap);
        if (gap > maxAllowedGap) {
          issues.push({
            kind: "excessive_gap",
            elementId: curr.id,
            pageIndex,
            message: `Gap of ${Math.round(gap)}px before ${curr.id} exceeds ${maxAllowedGap}px.`,
          });
        }
      }
    }
  });

  return {
    passed: issues.length === 0,
    pageCount: pages.length,
    issues,
    maxVerticalGap: Math.round(maxVerticalGap),
    minFontSize: Number.isFinite(minFontSize) ? minFontSize : 14,
  };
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
      44,
      682,
      48,
      "text",
      { kind: "text", text: customTitle?.trim() || defaultText, lang },
      { fontSize: 21, fontFamily: lang === "bn" ? "bn" : "sans", color },
    );

  const rule = (y: number, color = "#CBD5E1") =>
    el(56, y, 682, 12, "divider", { kind: "divider" }, { color });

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
          rule(94, "#2563EB"),
          el(56, 118, 332, 110, "equation", {
            kind: "equation",
            latex: "F = ma \\quad\\Rightarrow\\quad a = \\frac{F}{m}",
            displayMode: true,
          }),
          el(406, 118, 332, 110, "equation", {
            kind: "equation",
            latex: "v^2 = u^2 + 2as",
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

      case "presentation_deck":
        return [
          heading("Presentation: [Deck Title]", "bn", "#1D4ED8"),
          rule(96, "#1D4ED8"),
          el(
            56,
            114,
            333,
            110,
            "sticky",
            {
              kind: "sticky",
              text: "DECK BRIEF & THEME\n• Audience: [Executive / Investors / Clients / Team]\n• Goal: [Inform / Persuade / Pitch / Report]\n• Duration: [20 min · ~10 slides]  |  Arc: [SCQA / QBR / Pitch]",
              lang: "bn",
            },
            { stickyColor: "blue", fontSize: 12 },
          ),
          el(
            405,
            114,
            333,
            110,
            "text",
            {
              kind: "text",
              text: "GOVERNING THOUGHT (MINTO PYRAMID)\n• Main Claim: [One clear headline claim supported by verified data]\n• Supporting Pillars: [1. Growth driver · 2. Cost/risk · 3. Next action]",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
          el(56, 232, 682, 200, "diagram", {
            kind: "diagram",
            title: "Presentation Narrative Flow",
            nodes: [
              { id: "s1", label: "1. Hook & Context", x: 12, y: 12, width: 176, height: 46 },
              { id: "s2", label: "2. Core Insight", x: 236, y: 12, width: 176, height: 46 },
              { id: "s3", label: "3. Data & Proof", x: 460, y: 12, width: 176, height: 46 },
              { id: "s4", label: "4. Recommendation", x: 110, y: 86, width: 190, height: 46 },
              { id: "s5", label: "5. Next Steps / CTA", x: 360, y: 86, width: 200, height: 46 },
            ],
            edges: [
              { from: "s1", to: "s2" },
              { from: "s2", to: "s3" },
              { from: "s3", to: "s4" },
              { from: "s4", to: "s5" },
            ],
          }),
          el(56, 442, 682, 266, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Slide", "Action Title (Claim)", "Layout & Visual", "Source Ref"],
              ["01", "[Deck Title & Governing Thesis]", "title_hero + AI cover", "brief"],
              ["02", "[Situation & Key KPIs]", "kpi_row", "ds1"],
              ["03", "[Primary Data Insight]", "chart_left_text_right", "ds1"],
              ["04", "[Strategic Options / Comparison]", "comparison", "ds1"],
              ["05", "[Recommended Action Plan & CTA]", "closing_cta", "brief"],
            ],
          }),
          el(
            56,
            716,
            682,
            124,
            "sticky",
            {
              kind: "sticky",
              text: "VERIFIED METRICS & DATA-VIZ PLAN\n• Verified KPIs: [All figures traced to dataset registry — zero hallucinated metrics]\n• QA Status: [Action titles · Density caps · WCAG contrast · Native PPTX/HTML ready]",
              lang: "bn",
            },
            { stickyColor: "green", fontSize: 12 },
          ),
          el(56, 848, 682, 212, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "Slide 1–2 Talk Track: Open with the governing claim and key metrics.", checked: false },
              { text: "Slide 3–4 Talk Track: Walk through the chart callout and decision trade-offs.", checked: false },
              { text: "Closing CTA: Confirm owner, timeline, and next milestone.", checked: false },
            ],
          }),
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
          heading("INVOICE / QUOTATION — #[INV-2026-001]", "en", "#0F766E"),
          rule(94, "#0F766E"),
          el(
            56,
            116,
            332,
            150,
            "text",
            {
              kind: "text",
              text: "FROM (Vendor / আপনার প্রতিষ্ঠান):\n[Your Name / Company Ltd.]\nTrade License / BIN: [Optional Ref]\nPhone: [+880 1XXX-XXXXXX]\nEmail: [billing@company.com]\nAddress: [House, Road, Dhaka-1212]",
              lang: "bn",
            },
            { fontSize: 13, fontFamily: "bn" },
          ),
          el(
            406,
            116,
            332,
            150,
            "text",
            {
              kind: "text",
              text: "BILL TO (ক্লায়েন্ট / প্রাপক):\n[Client Name / Organization]\nContact Person: [Name · Phone]\nInvoice No: #[INV-2026-001]\nIssue Date: [06 Dec 2026]   |   Due: [13 Dec 2026]",
              lang: "bn",
            },
            { fontSize: 13, fontFamily: "bn" },
          ),
          el(56, 282, 682, 360, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Sl", "Item / Service Description (বিবরণ)", "Qty", "Unit Rate (৳)", "Amount (৳)"],
              ["01", "[UI/UX Design & Landing Page Setup]", "1", "৳১২,০০০", "৳১২,০০০"],
              ["02", "[Web Application / E-Commerce Build]", "1", "৳১৮,০০০", "৳১৮,০০০"],
              ["03", "[Domain, Hosting & Monthly Care]", "1", "৳৩,০০০", "৳৩,০০০"],
              ["", "Subtotal", "", "", "৳৩৩,০০০"],
              ["", "Discount / VAT (0%)", "", "", "৳০"],
              ["", "Advance Paid (অগ্রিম জমা)", "", "", "৳১০,০০০"],
              ["", "BALANCE DUE / NET PAYABLE (৳)", "", "", "৳২৩,০০০"],
            ],
          }),
          el(
            56,
            658,
            332,
            160,
            "text",
            {
              kind: "text",
              text: "PAYMENT ACCOUNTS (পেমেন্ট মাধ্যম):\n• bKash / Nagad (Merchant/Personal): [+880 1XXX-XXXXXX]\n• Bank Transfer: [Bank Name, Branch]\n• A/C Name & No: [Name · XXXXXXXXXXXXX]\n• Routing / Reference: [Ref: INV-2026-001]",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
          el(406, 658, 332, 160, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "50% Booking / Advance Received", checked: true },
              { text: "Staging Demo Reviewed & Approved", checked: false },
              { text: "Final Handover & Balance Cleared", checked: false },
            ],
          }),
          rule(834, "#CBD5E1"),
          el(
            56,
            858,
            682,
            140,
            "text",
            {
              kind: "text",
              text: "IN WORDS: [Twenty-Three Thousand Taka Only (৳23,000 balance due).]\nTERMS: Validity 15 days · All payments non-refundable post milestone sign-off.\n\nClient Acceptance: ___________________          Authorized Signature & Seal: ___________________",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
        ];

      case "meeting_summary":
        return [
          heading("Minutes of Meeting (MoM) — [মিটিং বিষয়]", "bn", "#0F766E"),
          rule(94, "#0F766E"),
          el(
            56,
            114,
            682,
            92,
            "sticky",
            {
              kind: "sticky",
              text: "DATE & TIME: [০৬/১২/২০২৬ · সকাল ১১:০০]   |   CHAIR / HOST: [নাম ও পদবি]   |   VENUE: [অফিস / Google Meet]\nATTENDEES: [সদস্যদের নাম ও বিভাগ]   |   AGENDA: [মিটিংয়ের মূল লক্ষ্য]",
              lang: "bn",
            },
            { stickyColor: "yellow", fontSize: 12 },
          ),
          el(56, 222, 332, 260, "list", {
            kind: "list",
            variant: "bullet",
            items: [
              { text: "আলোচনা ১: [চলতি সপ্তাহের প্রজেক্ট বা বিক্রয়ের অগ্রগতি]" },
              { text: "আলোচনা ২: [গ্রাহকের ফিডব্যাক ও জরুরি পরিবর্তন]" },
              { text: "আলোচনা ৩: [বাজেট, রিসোর্স ও জনবল প্রয়োজন]" },
              { text: "আলোচনা ৪: [ঝুঁকি ও বিকল্প সমাধান পরিকল্পনা]" },
            ],
          }),
          el(
            406,
            222,
            332,
            260,
            "sticky",
            {
              kind: "sticky",
              text: "KEY DECISIONS AGREED (চূড়ান্ত সিদ্ধান্ত):\n\n1. [১ম অনুমোদিত সিদ্ধান্ত লিখুন…]\n\n2. [২য় অনুমোদিত সিদ্ধান্ত লিখুন…]\n\n3. [পরবর্তী মিটিং: তারিখ ও সময়…]",
              lang: "bn",
            },
            { stickyColor: "green", fontSize: 13 },
          ),
          el(56, 498, 682, 270, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Sl", "Action Item / করণীয় কাজ", "Owner / দায়িত্বশীল", "Deadline", "Status"],
              ["১", "[কাজের বিস্তারিত বিবরণ লিখুন]", "[টিম মেম্বার ১]", "[০৮/১২/২০২৬]", "In Progress"],
              ["২", "[২য় কাজের বিবরণ ও লক্ষ্যমাত্রা]", "[টিম মেম্বার ২]", "[১০/১২/২০২৬]", "Pending"],
              ["৩", "[৩য় কাজের বিবরণ ও ডকুমেন্ট]", "[টিম মেম্বার ৩]", "[১২/১২/২০২৬]", "Pending"],
            ],
          }),
          el(56, 784, 682, 130, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "মিটিংয়ের সিদ্ধান্ত ও অ্যাকশন শিট সকল অংশগ্রহণকারীকে পাঠানো হয়েছে", checked: false },
              { text: "পরবর্তী ফলো-আপ রিভিউ ক্যালেন্ডারে নির্ধারিত হয়েছে", checked: false },
            ],
          }),
          el(
            56,
            930,
            682,
            90,
            "text",
            {
              kind: "text",
              text: "Prepared By (নোট প্রস্তুতকারক): _____________________          Approved By (সভাপতি): _____________________",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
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

      case "system_architecture_blueprint":
        return [
          heading("[Project Name] — A–Z System Design & Core Blueprint", "en", "#0F766E"),
          rule(96, "#0F766E"),
          el(
            56,
            110,
            682,
            96,
            "text",
            {
              kind: "text",
              text: "PROJECT CORE & TECH STACK\n• Problem & Users: [Who it serves & core value]\n• Stack: [Next.js / React + TypeScript]  |  API: [REST / tRPC / Workers]  |  DB: [PostgreSQL + Drizzle]  |  Auth: [Session / OAuth]\n• Targets: [< 200ms p95 API, RBAC/Ownership on all queries, Zero secret leaks]",
              lang: "en",
            },
            { fontSize: 12, fontFamily: "sans" },
          ),
          el(56, 218, 682, 220, "diagram", {
            kind: "diagram",
            title: "End-to-End System Architecture",
            nodes: [
              { id: "n1", label: "Web / Mobile UI", x: 18, y: 28, width: 152, height: 50 },
              { id: "n2", label: "API Gateway & Auth", x: 250, y: 28, width: 168, height: 50 },
              { id: "n3", label: "Core Services", x: 496, y: 28, width: 164, height: 50 },
              { id: "n4", label: "Postgres & Cache", x: 140, y: 126, width: 180, height: 50 },
              { id: "n5", label: "Jobs / Storage / AI", x: 400, y: 126, width: 180, height: 50 },
            ],
            edges: [
              { from: "n1", to: "n2", label: "HTTPS" },
              { from: "n2", to: "n3", label: "Auth" },
              { from: "n3", to: "n4", label: "SQL" },
              { from: "n3", to: "n5", label: "Async" },
            ],
          }),
          el(56, 452, 682, 198, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Model / Table", "Key Fields & Types", "Relations / Index", "Access / Notes"],
              ["users", "id, email, name, role, plan", "unique(email)", "Owner + Admin RBAC"],
              ["projects / items", "id, userId, title, status, data", "idx(userId, updatedAt)", "Scoped by userId"],
              ["activity_logs", "id, entityId, action, createdAt", "idx(entityId)", "Audit & analytics"],
            ],
          }),
          el(56, 664, 682, 220, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "Phase 1 Core Setup: Auth, DB schema, Zod boundary validation & ownership guards", checked: false },
              { text: "Phase 2 Main Features: CRUD APIs, responsive UI screens & real-time state", checked: false },
              { text: "Phase 3 Integrations: Payments / Notifications / File storage / AI workflow", checked: false },
              { text: "Phase 4 Launch QA: Typecheck, unit/E2E tests, rate limits & edge deploy", checked: false },
            ],
          }),
          el(
            56,
            898,
            682,
            164,
            "sticky",
            {
              kind: "sticky",
              text: "AI / ENGINEERING STARTER SPEC (COPY TO BUILD):\n• Repo Layout: src/app (routes & API) · src/db/schema.ts · src/lib (services, zod, auth) · src/components\n• Required Env: DATABASE_URL, AUTH_SECRET, APP_URL  |  Healthcheck: /api/health\n• Kickoff Prompt: Implement Phase 1 schema + auth + CRUD APIs with strict ownership checks & tests.",
              lang: "en",
            },
            { stickyColor: "blue", fontSize: 12 },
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

      case "case_story":
        return [
          heading("Case Story: [Person / Protagonist Title]", "bn", "#6D28D9"),
          rule(96, "#6D28D9"),
          el(
            56,
            114,
            682,
            96,
            "sticky",
            {
              kind: "sticky",
              text: "STORY BRIEF\n• Logline: [One-sentence summary of the full arc]\n• POV: [Hero / Witness / Retrospective]  |  Arc Type: [Success / Failure / Recovery / Mixed]  |  Outcome: [Stated outcome]",
              lang: "bn",
            },
            { stickyColor: "purple", fontSize: 13.5 },
          ),
          el(
            56,
            220,
            682,
            96,
            "text",
            {
              kind: "text",
              text: "STORY MAP (START TO END)\n[One grounded paragraph summarizing the full trajectory — starting point, disruption/catalyst, critical choices, outcome, and current equilibrium.]",
              lang: "bn",
            },
            { fontSize: 15, fontFamily: "bn" },
          ),
          el(56, 326, 682, 200, "diagram", {
            kind: "diagram",
            title: "Narrative Arc Flow",
            nodes: [
              { id: "n1", label: "1. Starting Point", x: 12, y: 12, width: 176, height: 46 },
              { id: "n2", label: "2. Catalyst / Rupture", x: 236, y: 12, width: 176, height: 46 },
              { id: "n3", label: "3. Struggle & Choice", x: 460, y: 12, width: 176, height: 46 },
              { id: "n4", label: "4. Turning Point", x: 110, y: 86, width: 190, height: 46 },
              { id: "n5", label: "5. Outcome & New Normal", x: 360, y: 86, width: 200, height: 46 },
            ],
            edges: [
              { from: "n1", to: "n2" },
              { from: "n2", to: "n3" },
              { from: "n3", to: "n4" },
              { from: "n4", to: "n5" },
            ],
          }),
          el(
            56,
            536,
            682,
            170,
            "text",
            {
              kind: "text",
              text: "ACTS 1–2: ORIGIN, TENSION & EARLY CHOICES\n• Context: [Where the protagonist started and what was at stake]\n• Tension: [The disruption, pressure, or opportunity]\n• Early Choices & Evidence: [Key actions taken and direct facts from input]",
              lang: "bn",
            },
            { fontSize: 15, fontFamily: "bn" },
          ),
          el(
            56,
            716,
            682,
            170,
            "text",
            {
              kind: "text",
              text: "ACTS 3–4: TURNING POINT, OUTCOME & AFTERMATH\n• Pivotal Choice: [The make-or-break decision]\n• Evidence: [Concrete outcome, quote, or consequence]\n• New Equilibrium: [Where things stand now and lasting impact]",
              lang: "bn",
            },
            { fontSize: 15, fontFamily: "bn" },
          ),
          el(56, 896, 682, 114, "list", {
            kind: "list",
            variant: "bullet",
            items: [
              { text: "Lesson 1: [Reflection stated directly by the protagonist — or 'Not stated in input']" },
              { text: "Lesson 2: [Trade-off, cost, or key takeaway from the journey]" },
              { text: "Lesson 3: [What they would repeat or do differently]" },
            ],
          }),
          el(
            56,
            1018,
            682,
            92,
            "sticky",
            {
              kind: "sticky",
              text: "SOURCE NOTES — GAPS & NARRATIVE BRIDGES\n• Gaps Flagged: [Missing causal links or unstated dates/decisions]\n• Narrative Bridges: [Any connective phrasing inferred between stated facts]",
              lang: "bn",
            },
            { stickyColor: "yellow", fontSize: 12 },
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
          heading("[YOUR FULL NAME] — [Target Role / Designation]", "en", "#0F766E"),
          rule(100, "#0F766E"),
          el(
            56,
            114,
            682,
            48,
            "text",
            {
              kind: "text",
              text: "Phone: [+880 1XXX-XXXXXX]  |  Email: [you@example.com]  |  Location: [Dhaka, Bangladesh]\nLinkedIn: [linkedin.com/in/username]  |  Portfolio: [portfolio.example.com]",
              lang: "en",
            },
            { fontSize: 12, fontFamily: "sans" },
          ),
          el(
            56,
            174,
            682,
            94,
            "text",
            {
              kind: "text",
              text: "CAREER SUMMARY\nResults-oriented professional with experience in delivering measurable impact, optimizing workflows, and collaborating across teams.",
              lang: "en",
            },
            { fontSize: 13, fontFamily: "sans" },
          ),
          el(56, 282, 682, 224, "list", {
            kind: "list",
            variant: "bullet",
            items: [
              { text: "WORK EXPERIENCE — [Current Role], [Company Name] (2024–Present): Led key initiatives, improved conversion/delivery by 30%, and managed cross-functional execution." },
              { text: "[Previous Role], [Company Name] (2022–2024): Built automated workflows, handled client/campaign reporting, and reduced turnaround time by 35%." },
              { text: "[Trainee / Intern], [Organization Name] (2021): Supported QA, documentation, and weekly stakeholder updates." },
            ],
          }),
          el(56, 522, 682, 192, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Exam / Degree", "Board / University", "Subject / Major", "Year", "CGPA / GPA"],
              ["B.Sc. / BBA (Hons)", "[University / Institute]", "[Department / Major]", "[2023]", "[3.75 / 4.00]"],
              ["HSC / Alim", "[Education Board]", "[Science / Business]", "[2018]", "[5.00 / 5.00]"],
              ["SSC / Dakhil", "[Education Board]", "[Science / Business]", "[2016]", "[5.00 / 5.00]"],
            ],
          }),
          el(
            56,
            730,
            330,
            195,
            "text",
            {
              kind: "text",
              text: "CORE SKILLS & TOOLS\n• Technical: [Primary Stack / Domain Skills]\n• Tools & Analytics: [Power BI, Excel, Canva, CRM]\n• Soft Skills: [Leadership, Client Comm., Problem Solving]\n• Languages: Bangla (Native), English (Fluent)",
              lang: "en",
            },
            { fontSize: 12, fontFamily: "sans" },
          ),
          el(408, 730, 330, 195, "list", {
            kind: "list",
            variant: "bullet",
            items: [
              { text: "Key Project 1: [Project Title — outcome & metrics]" },
              { text: "Key Project 2: [Portfolio Case Study / Campaign]" },
              { text: "Achievement: [Award / Certification / Club Lead]" },
            ],
          }),
          el(
            56,
            940,
            682,
            122,
            "text",
            {
              kind: "text",
              text: "PERSONAL DETAILS & REFERENCE\nFather's Name: [Father Name]  |  Mother's Name: [Mother Name]  |  DOB: [DD MMM YYYY]  |  Nationality: Bangladeshi\nReference: [Referee Name, Designation, Organization, Phone/Email]\nDate: [06 Dec 2026]                                                                Signature: _______________",
              lang: "en",
            },
            { fontSize: 12, fontFamily: "sans" },
          ),
        ];

      case "bd_executive_cv":
        return [
          heading("[FULL NAME] — [Senior Executive / Manager]", "en", "#0F766E"),
          rule(100, "#0F766E"),
          el(
            56,
            116,
            224,
            124,
            "text",
            {
              kind: "text",
              text: "CONTACT\nPhone: [+880 1XXX-XXXXXX]\nEmail: [you@example.com]\nLocation: [Dhaka, Bangladesh]\nLinkedIn: [linkedin.com/in/user]",
              lang: "en",
            },
            { fontSize: 12, fontFamily: "sans" },
          ),
          el(
            56,
            256,
            224,
            245,
            "text",
            {
              kind: "text",
              text: "CORE COMPETENCIES\n• Strategic Planning\n• Operations & P&L\n• Team Leadership\n• Stakeholder Management\n• Analytics & Reporting\n• MS Excel / Power BI",
              lang: "en",
            },
            { fontSize: 12, fontFamily: "sans" },
          ),
          el(
            56,
            516,
            224,
            245,
            "text",
            {
              kind: "text",
              text: "CERTIFICATIONS & LANGUAGES\n• [MBA / Professional Cert]\n• [Google / PMP / IELTS]\n• Bangla (Native)\n• English (Business Fluent)\n\nPERSONAL\nNationality: Bangladeshi\nDOB: [DD MMM YYYY]",
              lang: "en",
            },
            { fontSize: 12, fontFamily: "sans" },
          ),
          el(
            56,
            776,
            224,
            280,
            "text",
            {
              kind: "text",
              text: "REFERENCE\n[Referee Name]\n[Designation, Company]\n[Phone / Email]\n\nDECLARATION\nI certify that the above information is accurate.\n\nSignature: ___________",
              lang: "en",
            },
            { fontSize: 12, fontFamily: "sans" },
          ),
          el(
            298,
            116,
            440,
            124,
            "text",
            {
              kind: "text",
              text: "EXECUTIVE PROFILE\nAccomplished leader with 5+ years of experience driving revenue growth, operational efficiency, and high-performing cross-functional teams in Bangladesh.",
              lang: "en",
            },
            { fontSize: 13, fontFamily: "sans" },
          ),
          el(298, 256, 440, 290, "list", {
            kind: "list",
            variant: "bullet",
            items: [
              { text: "Senior Executive — [Company] (2024–Present): Directed 12-member team, scaled KPIs by 42%, and cut operating cost by 18%." },
              { text: "Executive — [Company] (2021–2024): Managed key enterprise accounts, launched SOPs, and achieved 115% annual target." },
              { text: "Junior Officer — [Company] (2019–2021): Coordinated vendor pipelines and executive MIS dashboards." },
            ],
          }),
          el(298, 562, 440, 200, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Degree", "Institution", "Major", "Year", "CGPA"],
              ["MBA / Masters", "[University]", "[Major]", "[2021]", "[3.80]"],
              ["BBA / B.Sc.", "[University]", "[Major]", "[2019]", "[3.68]"],
              ["HSC", "[Board]", "[Group]", "[2015]", "[5.00]"],
            ],
          }),
          el(298, 778, 440, 278, "list", {
            kind: "list",
            variant: "bullet",
            items: [
              { text: "Key Initiative 1: [Enterprise Expansion / Digital Transformation outcome]" },
              { text: "Key Initiative 2: [Cost Optimization / Process Automation result]" },
              { text: "Recognition: [Best Performer Award / Industry Fellowship]" },
            ],
          }),
        ];

      case "bd_photo_corporate_cv":
        return [
          el(
            56,
            44,
            542,
            44,
            "text",
            { kind: "text", text: customTitle?.trim() || "[MD. RAKIBUL HASAN]", lang: "en" },
            { fontSize: 22, fontFamily: "sans", color: "#0F172A" },
          ),
          el(
            56,
            94,
            542,
            54,
            "text",
            {
              kind: "text",
              text: "[Mirpur, Dhaka-1216]  ·  [+880 1712-345678]  ·  [you@email.com]\nLinkedIn: [linkedin.com/in/username]",
              lang: "en",
            },
            { fontSize: 12.5, fontFamily: "sans", color: "#334155" },
          ),
          el(
            614,
            44,
            124,
            140,
            "sticky",
            {
              kind: "sticky",
              text: "PASSPORT PHOTO\n(35 × 45 mm)\n\nAttach / Insert Photo",
              lang: "en",
            },
            { stickyColor: "blue", fontSize: 11.5 },
          ),
          rule(192, "#0F766E"),
          el(
            56,
            212,
            682,
            92,
            "text",
            {
              kind: "text",
              text: "CAREER OBJECTIVE\nResults-oriented professional with [5 years'] experience in [Sales, Operations & Team Management], seeking a challenging [Assistant Manager] role to drive measurable growth and operational excellence.",
              lang: "en",
            },
            { fontSize: 13, fontFamily: "sans" },
          ),
          el(
            56,
            312,
            682,
            176,
            "text",
            {
              kind: "text",
              text: "PERSONAL DETAILS\nFather's Name: [Md. Abdul Hasan]   |   Mother's Name: [Mrs. Rahima Begum]\nDate of Birth: [12 March 1996]   |   Nationality: Bangladeshi (by birth)   |   Marital Status: [Single / Married]\nNID No.: [1996 1234 567890]\nPresent Address: [House 42, Road 7, Block C, Mirpur, Dhaka-1216]\nPermanent Address: [Village, P.O., Upazila, District]",
              lang: "en",
            },
            { fontSize: 12.5, fontFamily: "sans" },
          ),
          el(
            56,
            496,
            682,
            200,
            "text",
            {
              kind: "text",
              text: "EDUCATIONAL QUALIFICATIONS\nMBA — Major in [Marketing] (CGPA 3.62 / 4.00) | [University of Dhaka] (2019–2021)\n• 1st Class — Thesis on [Rural Distribution & Channel Reach].\nBBA — Major in [Marketing] (CGPA 3.48 / 4.00) | [University of Dhaka] (2014–2018)\nHSC — [Science / Business] (GPA 5.00 / 5.00) | [Notre Dame College, Dhaka] (2014)\nSSC — [Science / Business] (GPA 5.00 / 5.00) | [Govt. Laboratory High School] (2012)",
              lang: "en",
            },
            { fontSize: 12.5, fontFamily: "sans" },
          ),
          el(
            56,
            704,
            682,
            250,
            "text",
            {
              kind: "text",
              text: "EMPLOYMENT HISTORY\nSenior Executive — [Sales & Distribution] | [Padma Consumer Brands Ltd., Dhaka] (Jan 2022–Present)\n• Managed a 42-outlet general-trade territory and grew secondary sales by 31% over two years.\n• Cut market return from 4.2% to 1.6% by reworking SKU-wise order planning and training 6 SRs.\n\nExecutive — [Sales] | [Shatabdi Distribution Ltd., Chattogram] (Jul 2019–Dec 2021)\n• Handled 5 distribution routes; achieved 104% of annual target and added 68 new retail outlets.",
              lang: "en",
            },
            { fontSize: 12.5, fontFamily: "sans" },
          ),
          el(
            56,
            962,
            682,
            118,
            "text",
            {
              kind: "text",
              text: "TRAINING & CERTIFICATIONS\n• Certificate in Professional Selling — Bangladesh Institute of Management (BIM), 2023\n• Advanced Excel for Business Reporting — BDJobs Training, 2022",
              lang: "en",
            },
            { fontSize: 12.5, fontFamily: "sans" },
          ),
        ];

      case "bdjobs_standard_cv":
        return [
          el(
            56,
            44,
            542,
            44,
            "text",
            { kind: "text", text: customTitle?.trim() || "[MD. TOUFIQ UR RAHMAN]", lang: "en" },
            { fontSize: 21, fontFamily: "sans", color: "#1E3A8A" },
          ),
          el(
            56,
            94,
            542,
            56,
            "text",
            {
              kind: "text",
              text: "Address: [House # 14, Road # 9, Nikunja # 2, Khilkhet, Dhaka-1229]\nMobile: [+88 019XX-XXXXXX]   |   Email: [you@gmail.com]",
              lang: "en",
            },
            { fontSize: 12, fontFamily: "sans", color: "#334155" },
          ),
          el(
            614,
            44,
            124,
            136,
            "sticky",
            {
              kind: "sticky",
              text: "PASSPORT PHOTO\n(35 × 45 mm)\n\nBDJobs Photo",
              lang: "en",
            },
            { stickyColor: "blue", fontSize: 11.5 },
          ),
          rule(188, "#1E3A8A"),
          el(
            56,
            208,
            682,
            108,
            "text",
            {
              kind: "text",
              text: "CAREER OBJECTIVE\nTo prove myself as a quick learner and dedicated professional ready to face challenges and contribute to organizational growth.\n\nSPECIAL QUALIFICATION\n[Completed CCNA / Full-Stack Web Training / Advanced MS Office & Database Management].",
              lang: "en",
            },
            { fontSize: 12.5, fontFamily: "sans" },
          ),
          el(
            56,
            324,
            682,
            120,
            "text",
            {
              kind: "text",
              text: "EMPLOYMENT HISTORY\nTotal Year of Experience: [2.5 Year(s) / Fresher]\n• [Junior Executive / Officer] — [Company Name] ([2024–Present]): [Handled daily operations, reporting, and client coordination].",
              lang: "en",
            },
            { fontSize: 12.5, fontFamily: "sans" },
          ),
          el(56, 452, 682, 224, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Exam Title", "Concentration / Major", "Institute", "Result", "Pas.Year", "Duration"],
              ["B.Sc. in CSE", "Computer Science & Eng.", "[AIUB / University]", "CGPA: 3.54 / 4", "2023", "4 years"],
              ["HSC", "Science", "[BAF Shaheen College]", "GPA: 4.80 / 5", "2019", "2 years"],
              ["SSC", "Science", "[Govt. High School]", "GPA: 5.00 / 5", "2017", "2 years"],
            ],
          }),
          el(56, 684, 682, 120, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Certification", "Institute", "Location", "From", "To"],
              ["[CCNA / AWS / Digital Marketing]", "[AIUB / BASIS]", "Dhaka", "Jan 2024", "Jun 2024"],
            ],
          }),
          el(
            56,
            812,
            682,
            156,
            "text",
            {
              kind: "text",
              text: "CAREER & APPLICATION INFORMATION\nLooking For: [Entry / Mid Level Job]   |   Available For: Full Time\nPreferred Job Category: [IT / Telecommunication / Operations / Administration]\nPreferred District: [Dhaka, Chattogram, Gazipur]   |   Expected Salary: [Negotiable]",
              lang: "en",
            },
            { fontSize: 12.5, fontFamily: "sans" },
          ),
          el(
            56,
            976,
            682,
            110,
            "text",
            {
              kind: "text",
              text: "SPECIALIZATION & LANGUAGES\nFields of Specialization: [Networking, Linux, SQL, MS Office (Word/Excel/PowerPoint), Web Tools]\nLanguages: Bangla (Fluent), English (Professional Working)",
              lang: "en",
            },
            { fontSize: 12.5, fontFamily: "sans" },
          ),
        ];

      case "bd_classic_formal_cv":
        return [
          el(
            56,
            44,
            542,
            44,
            "text",
            { kind: "text", text: customTitle?.trim() || "[MD. KOWSAR-UL-HABIB]", lang: "en" },
            { fontSize: 21, fontFamily: "sans", color: "#1E293B" },
          ),
          el(
            56,
            94,
            542,
            56,
            "text",
            {
              kind: "text",
              text: "Address: [Flat: 6-C, House No: 173/4, Arambagh, Dhaka-1000]\nMobile: [+880 1XXX-XXXXXX]   |   E-mail: [you@gmail.com]",
              lang: "en",
            },
            { fontSize: 12, fontFamily: "sans", color: "#334155" },
          ),
          el(
            614,
            44,
            124,
            136,
            "sticky",
            {
              kind: "sticky",
              text: "PASSPORT PHOTO\n(35 × 45 mm)\n\nFormal Photo",
              lang: "en",
            },
            { stickyColor: "yellow", fontSize: 11.5 },
          ),
          rule(188, "#1E293B"),
          el(
            56,
            208,
            682,
            116,
            "text",
            {
              kind: "text",
              text: "CAREER OBJECTIVE\nTo work in a challenging environment, apply professional skills effectively, and contribute to the simultaneous progression of the organization and myself.",
              lang: "en",
            },
            { fontSize: 13, fontFamily: "sans" },
          ),
          el(
            56,
            332,
            682,
            270,
            "text",
            {
              kind: "text",
              text: "WORKING EXPERIENCE\nOrganization: [American & Efird (Bangladesh) Limited]\nPosition: [Commercial Officer / Divisional Manager]   |   Location: [Banani, Dhaka]\nWorking Period: [November 2021 to Present]\nResponsibilities:\n• Follow up and collection of customer acceptance on Export Documents & Utilization Declarations.\n• Prepare monthly sales/operations forecasts, KPI reporting to management, and client coordination.\n• Maintain updated databases and resolve buyer/client operational escalations promptly.",
              lang: "en",
            },
            { fontSize: 12.5, fontFamily: "sans" },
          ),
          el(
            56,
            610,
            682,
            290,
            "text",
            {
              kind: "text",
              text: "EDUCATIONAL QUALIFICATION\nBachelor of Business Administration (BBA) — [United International University (UIU)]\n• CGPA: [3.45 / 4.00]   |   Passing Year: [2021]   |   Major: [Accounting]   |   Minor: [Finance]\n\nHigher Secondary Certificate (H.S.C) — [Dhaka City College, Dhaka Board]\n• Group: [Business Studies]   |   Result: [GPA 4.80 / 5.00]   |   Passing Year: [2017]\n\nSecondary School Certificate (S.S.C) — [Motijheel Model High School, Dhaka Board]\n• Group: [Business Studies]   |   Result: [GPA 5.00 / 5.00]   |   Passing Year: [2015]",
              lang: "en",
            },
            { fontSize: 12.5, fontFamily: "sans" },
          ),
          el(
            56,
            908,
            682,
            174,
            "text",
            {
              kind: "text",
              text: "COMPUTER LITERACY & SPECIAL QUALIFICATION\n• Microsoft Office: MS Word, MS Excel (Advanced Formulas & Pivot), PowerPoint, MS Access\n• Software & Tools: Windows/Linux, SPSS, Adobe Photoshop, Email & Cloud Collaboration\n• Core Strengths: Team leadership, analytical problem solving, and deadline-driven execution.",
              lang: "en",
            },
            { fontSize: 12.5, fontFamily: "sans" },
          ),
        ];

      case "bd_ats_tech_cv":
        return [
          heading("[FULL NAME] — [Software / Tech Engineer]", "en", "#0F172A"),
          rule(96, "#0F172A"),
          el(
            56,
            112,
            682,
            42,
            "text",
            {
              kind: "text",
              text: "Dhaka, Bangladesh  ·  [+880 1XXX-XXXXXX]  ·  [you@example.com]\nGitHub: [github.com/username]  ·  LinkedIn: [linkedin.com/in/username]  ·  Portfolio: [site.dev]",
              lang: "en",
            },
            { fontSize: 12.5, fontFamily: "sans" },
          ),
          el(
            56,
            160,
            682,
            132,
            "text",
            {
              kind: "text",
              text: "PROFESSIONAL SUMMARY & TECHNICAL SKILLS\nFull Stack Software Engineer with 3+ years of experience building scalable TypeScript, React/Next.js, and PostgreSQL systems.\n• Languages: TypeScript, JavaScript, Python, SQL\n• Frameworks & UI: React, Next.js, Node.js, Tailwind CSS, REST/GraphQL\n• Cloud & Data: PostgreSQL, Redis, Docker, Cloudflare Workers, AWS, CI/CD",
              lang: "en",
            },
            { fontSize: 13, fontFamily: "sans" },
          ),
          el(
            56,
            304,
            682,
            266,
            "text",
            {
              kind: "text",
              text: "WORK EXPERIENCE\nSenior Full Stack Engineer | [Company Name] (2024–Present)\n• Architected high-throughput Node.js & TypeScript services serving 50K+ daily active users with sub-80ms p95 API latency.\n• Led PostgreSQL indexing and caching optimizations, cutting database CPU load by 42%.\n\nSoftware Engineer | [Previous Company] (2022–2024)\n• Shipped 6 production React/Next.js portals, boosting Lighthouse performance scores by 35%.\n• Automated CI/CD test pipelines in GitHub Actions, reducing post-release regressions by 40%.",
              lang: "en",
            },
            { fontSize: 13, fontFamily: "sans" },
          ),
          el(
            56,
            582,
            682,
            210,
            "text",
            {
              kind: "text",
              text: "PROJECTS\n[AI Workflow Automation Platform] | TypeScript, Next.js, Redis\n• Built streaming multi-agent workflow engine handling 2K+ daily tasks with 99.9% uptime.\n\n[E-Commerce Micro-ERP] | Node.js, PostgreSQL, Payment Gateway\n• Engineered inventory, invoicing, and analytics processing $120K+ monthly GMV.",
              lang: "en",
            },
            { fontSize: 13, fontFamily: "sans" },
          ),
          el(
            56,
            804,
            682,
            174,
            "text",
            {
              kind: "text",
              text: "EDUCATION & CERTIFICATIONS\nB.Sc. in Computer Science & Engineering | [University of Dhaka] (2021–2025)\n• CGPA: [3.72 / 4.00] — Focus in Distributed Systems, Databases & Software Engineering.\n\nCertifications & Secondary\n• AWS Certified Cloud Practitioner (2025)  ·  HSC (Science) — GPA 5.00/5.00 (2020)",
              lang: "en",
            },
            { fontSize: 13, fontFamily: "sans" },
          ),
          el(
            56,
            990,
            682,
            72,
            "text",
            {
              kind: "text",
              text: "LANGUAGES & AVAILABILITY\nLanguages: Bangla (Native), English (Professional Working)  ·  Availability: Immediate / 2 Weeks Notice",
              lang: "en",
            },
            { fontSize: 12.5, fontFamily: "sans" },
          ),
        ];

      case "bd_biodata":
        return [
          heading("জীবনবৃত্তান্ত / OFFICIAL BIO-DATA — [সম্পূর্ণ নাম]", "bn", "#0F766E"),
          rule(94, "#0F766E"),
          el(56, 114, 682, 420, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["ব্যক্তিগত তথ্য / Particulars", "বিস্তারিত বিবরণ / Details"],
              ["পূর্ণ নাম (বাংলা ও ইংরেজি)", "[আপনার পূর্ণ নাম]   ([FULL NAME IN CAPS])"],
              ["পিতার নাম ও পেশা", "[পিতার নাম — পেশা]"],
              ["মাতার নাম ও পেশা", "[মাতার নাম — পেশা]"],
              ["জন্ম তারিখ ও বয়স", "[০১ জানুয়ারি ১৯৯৮]   |   বয়স: [২৮ বছর]"],
              ["জাতীয়তা, ধর্ম ও রক্তের গ্রুপ", "বাংলাদেশি (জন্মসূত্রে)  |  [ধর্ম]  |  [O+ / B+]  |  [অবিবাহিত]"],
              ["জাতীয় পরিচয়পত্র (NID) নম্বর", "[XXXXXXXXXX]   |   পাসপোর্ট (যদি থাকে): [—]"],
              ["মোবাইল ও ইমেইল", "[+880 1XXX-XXXXXX]   |   [you@example.com]"],
              ["বর্তমান ঠিকানা (Present)", "[বাসা নং, রোড নং, থানা, জেলা-পোস্ট কোড]"],
              ["স্থায়ী ঠিকানা (Permanent)", "[গ্রাম/মহল্লা, ডাকঘর, উপজেলা, জেলা]"],
            ],
          }),
          el(56, 548, 682, 236, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["পরীক্ষার নাম", "বোর্ড / বিশ্ববিদ্যালয়", "বিভাগ / বিষয়", "ফলাফল (GPA)", "পাশের সাল"],
              ["স্নাতকোত্তর / Masters", "[বিশ্ববিদ্যালয়]", "[বিষয়]", "[৩.৮০ / ৪.০০]", "[২০২৪]"],
              ["স্নাতক / Honours", "[বিশ্ববিদ্যালয়]", "[বিষয়]", "[৩.৬৫ / ৪.০০]", "[২০২৩]"],
              ["এইচ.এস.সি (HSC)", "[বোর্ড]", "[বিভাগ]", "[৫.০০ / ৫.০০]", "[২০১৮]"],
              ["এস.এস.সি (SSC)", "[বোর্ড]", "[বিভাগ]", "[৫.০০ / ৫.০০]", "[২০১৬]"],
            ],
          }),
          el(56, 798, 682, 130, "list", {
            kind: "list",
            variant: "bullet",
            items: [
              { text: "কম্পিউটার ও কারিগরি দক্ষতা: [MS Word, Excel, PowerPoint, বাংলা টাইপিং (বিজয়/অভ্র), ইন্টারনেট]" },
              { text: "কর্ম-অভিজ্ঞতা ও প্রশিক্ষণ: [প্রতিষ্ঠানের নাম, পদবি, সময়কাল ও প্রধান দায়িত্ব]" },
              { text: "ভাষাগত ও অতিরিক্ত যোগ্যতা: বাংলা (মাতৃভাষা), ইংরেজি (সাবলীল) · [বিতর্ক / স্কাউটিং / ড্রাইভিং লাইসেন্স]" },
            ],
          }),
          el(
            56,
            942,
            682,
            120,
            "text",
            {
              kind: "text",
              text: "অঙ্গীকারনামা: আমি এই মর্মে প্রত্যয়ন করছি যে, উপরে প্রদত্ত সকল তথ্য আমার জ্ঞান ও বিশ্বাস মতে সম্পূর্ণ সত্য ও সঠিক।\n\nতারিখ: [০৬/১২/২০২৬]                                                আবেদনকারীর স্বাক্ষর: _______________________",
              lang: "bn",
            },
            { fontSize: 13, fontFamily: "bn" },
          ),
        ];

      case "cover_letter_bd":
        return [
          heading("JOB APPLICATION & COVER LETTER — [Your Full Name]", "en", "#1E3A8A"),
          rule(94, "#1E3A8A"),
          el(
            56,
            114,
            682,
            68,
            "text",
            {
              kind: "text",
              text: "Phone: [+880 1XXX-XXXXXX]   |   Email: [you@example.com]   |   Address: [Dhaka, Bangladesh]\nPortfolio / LinkedIn: [linkedin.com/in/username]   |   Ref: [Optional Job Code]",
              lang: "en",
            },
            { fontSize: 12, fontFamily: "sans" },
          ),
          el(
            56,
            196,
            682,
            134,
            "text",
            {
              kind: "text",
              text: "Date: [06 December 2026]\n\nTo,\nThe Head of Human Resources / Hiring Manager\n[Company Name, Full Office Address, Dhaka]\n\nSubject: Application for the position of [Exact Position Title].",
              lang: "en",
            },
            { fontSize: 13, fontFamily: "sans" },
          ),
          el(
            56,
            344,
            682,
            390,
            "text",
            {
              kind: "text",
              text: "Dear Hiring Manager,\n\nI am writing to apply for the [Position Title] role at [Company Name], as advertised on [Bdjobs / LinkedIn / Company Career Page]. With [X years] of hands-on experience in [Core Field] and a degree in [Degree/Major] from [University], I am eager to contribute immediately to your team.\n\nAt [Previous Organization], I led [specific project/initiative] which achieved [measurable result, e.g., 30% faster delivery / ৳5L+ revenue growth]. My strength lies in combining strong analytical rigor with dependable execution in fast-paced Bangladeshi and global environments.\n\nI would appreciate the opportunity to discuss how my skills align with [Company Name]'s goals. Thank you very much for your time and consideration.",
              lang: "en",
            },
            { fontSize: 13, fontFamily: "sans" },
          ),
          el(56, 750, 682, 160, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "Enclosure 1: Updated Curriculum Vitae / Resume (Printed & Signed)", checked: true },
              { text: "Enclosure 2: Attested Copies of SSC, HSC & University Certificates", checked: false },
              { text: "Enclosure 3: National ID (NID) Photocopy & 2 Recent Passport Photos", checked: false },
            ],
          }),
          el(
            56,
            926,
            682,
            120,
            "text",
            {
              kind: "text",
              text: "Yours sincerely,\n\n___________________________\n[Your Full Name]\n[Phone · Email]",
              lang: "en",
            },
            { fontSize: 13, fontFamily: "sans" },
          ),
        ];

      case "bangla_application":
        return [
          heading("আনুষ্ঠানিক আবেদনপত্র — [প্রতিষ্ঠানের নাম]", "bn", "#0F766E"),
          rule(94, "#0F766E"),
          el(
            56,
            114,
            682,
            174,
            "text",
            {
              kind: "text",
              text: "তারিখ: [০৬ ডিসেম্বর ২০২৬]\n\nবরাবর,\n[অধ্যক্ষ / প্রধান শিক্ষক / ম্যানেজার / অফিসার ইনচার্জ],\n[প্রতিষ্ঠান / অফিস / ব্যাংকের পূর্ণ নাম ও ঠিকানা]।\n\nমাধ্যম: [যথাযথ কর্তৃপক্ষ — প্রয়োজন না হলে বাদ দিন]\nবিষয়: [আবেদনের সুনির্দিষ্ট বিষয়, যেমন— ৩ দিনের অগ্রিম ছুটির / প্রশংসাপত্র / টিসি প্রদানের জন্য আবেদন]।",
              lang: "bn",
            },
            { fontSize: 14, fontFamily: "bn" },
          ),
          el(
            56,
            304,
            682,
            390,
            "text",
            {
              kind: "text",
              text: "জনাব,\nযথাবিহীত সম্মানপূর্বক বিনীত নিবেদন এই যে, আমি [আপনার পূর্ণ নাম], [আপনার পরিচয় — যেমন আপনার প্রতিষ্ঠানের একাদশ শ্রেণির নিয়মিত শিক্ষার্থী, রোল-১২ / প্রশাসন বিভাগের জুনিয়র এক্সিকিউটিভ, আইডি-১০৪]। [আবেদনের সুনির্দিষ্ট ও বাস্তব কারণ বিস্তারিত লিখুন — যেমন অনিবার্য পারিবারিক জরুরি কাজ / অসুস্থতাজনিত চিকিৎসা / উচ্চশিক্ষায় ভর্তি সংক্রান্ত] কারণে আগামী [শুরুর তারিখ] হতে [শেষের তারিখ] পর্যন্ত [মোট দিন বা অনুরোধের ধরন] আমার একান্ত প্রয়োজন।\n\nউল্লেখ্য, অনুপস্থিতকালীন জরুরি দায়িত্ব/পড়াশোনা নিয়মিত সহপাঠী বা সহকর্মীর সাথে সমন্বয় করা থাকবে। অতএব, মহোদয়ের নিকট আকুল আবেদন এই যে, আমার পরিস্থিতি সদয় বিবেচনা করে উল্লিখিত [ছুটি / প্রত্যয়নপত্র / অনুমতি] মঞ্জুর করলে আপনার নিকট চিরকৃতজ্ঞ থাকব।",
              lang: "bn",
            },
            { fontSize: 14, fontFamily: "bn" },
          ),
          el(56, 710, 332, 210, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "সংযুক্তি ১: আইডি কার্ড / জাতীয় পরিচয়পত্রের ফটোকপি", checked: true },
              { text: "সংযুক্তি ২: প্রাসঙ্গিক প্রমাণপত্র / ডাক্তারি প্রেসক্রিপশন / রশিদ", checked: false },
              { text: "সংযুক্তি ৩: অভিভাবক বা বিভাগীয় প্রধানের সুপারিশ (প্রযোজ্য ক্ষেত্রে)", checked: false },
            ],
          }),
          el(
            406,
            710,
            332,
            210,
            "text",
            {
              kind: "text",
              text: "বিনীত নিবেদক,\n\n_______________________\nনাম: [আপনার পূর্ণ নাম]\nপদবি / শ্রেণি ও শাখা: [পদবি / শ্রেণি]\nআইডি / রোল নং: [নম্বর]\nমোবাইল: [+880 1XXX-XXXXXX]",
              lang: "bn",
            },
            { fontSize: 13, fontFamily: "bn" },
          ),
          rule(936, "#CBD5E1"),
          el(
            56,
            956,
            682,
            100,
            "text",
            {
              kind: "text",
              text: "সুপারিশ / কর্তৃপক্ষের মন্তব্য (Office Use Only):   [ ] অনুমোদিত   [ ] অননুমোদিত\nমন্তব্য: _______________________________________          স্বাক্ষর ও তারিখ: _______________________",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
        ];

      case "english_application":
        return [
          heading("OFFICIAL REQUEST / LEAVE APPLICATION", "en", "#1B1712"),
          rule(94, "#1B1712"),
          el(
            56,
            114,
            682,
            138,
            "text",
            {
              kind: "text",
              text: "Date: [06 December 2026]   |   Ref: [Optional Employee/Student ID]\n\nTo: [Head of HR / Department Manager / Principal], [Organization Name, Dhaka]\nThrough: [Immediate Supervisor / Class Coordinator]\nSubject: Formal application for [Casual Leave / Sick Leave / Official Verification].",
              lang: "en",
            },
            { fontSize: 13, fontFamily: "sans" },
          ),
          el(
            56,
            268,
            682,
            246,
            "text",
            {
              kind: "text",
              text: "Respected Sir / Madam,\n\nWith due respect, I would like to request [type of leave or official approval — e.g., 3 days of Casual Leave from 08 Dec to 10 Dec 2026] on account of [brief formal reason].\n\nI have completed all priority tasks due prior to my absence and briefed [Colleague Name] as backup contact so operations remain uninterrupted. Kindly grant my request and oblige.",
              lang: "en",
            },
            { fontSize: 13, fontFamily: "sans" },
          ),
          el(56, 530, 682, 196, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Request Type", "Period / Dates", "Total Days", "Backup / Coverage", "Rejoining Date"],
              ["[Casual Leave]", "[08–10 Dec 2026]", "[3 Days]", "[Colleague · Phone]", "[11 Dec 2026]"],
              ["[Handover Docs]", "[Updated on Drive]", "-", "[All Tasks Assigned]", "Verified"],
            ],
          }),
          el(
            56,
            744,
            332,
            210,
            "text",
            {
              kind: "text",
              text: "Submitted By:\n\n_______________________\n[Your Full Name]\nDesignation / Dept: [Role · Dept]\nEmployee / Roll ID: [EMP-104]\nPhone: [+880 1XXX-XXXXXX]",
              lang: "en",
            },
            { fontSize: 13, fontFamily: "sans" },
          ),
          el(
            406,
            744,
            332,
            210,
            "text",
            {
              kind: "text",
              text: "HR / AUTHORITY APPROVAL:\n• Status:  [ ] Approved   [ ] Not Approved\n• Leave Balance Checked By: ___________\n• Remarks: __________________________\n\nAuthorized Sign & Seal: ________________",
              lang: "en",
            },
            { fontSize: 12, fontFamily: "sans" },
          ),
        ];

      case "noc_experience_cert":
        return [
          heading("[COMPANY / ORGANIZATION FULL NAME]", "en", "#0F766E"),
          el(
            56,
            96,
            682,
            52,
            "text",
            {
              kind: "text",
              text: "[Registered Office Address, Dhaka, Bangladesh]   |   Web: [www.company.com]   |   Email: [hr@company.com]   |   Phone: [+880 2-XXXXXXX]",
              lang: "en",
            },
            { fontSize: 11, fontFamily: "sans" },
          ),
          rule(156, "#0F766E"),
          el(
            56,
            178,
            682,
            40,
            "text",
            {
              kind: "text",
              text: "Ref No: [ORG/HR/NOC/2026/084]                                                                       Date: [06 December 2026]",
              lang: "en",
            },
            { fontSize: 12, fontFamily: "sans" },
          ),
          el(
            56,
            232,
            682,
            360,
            "text",
            {
              kind: "text",
              text: "TO WHOM IT MAY CONCERN — EXPERIENCE CERTIFICATE & NO OBJECTION (NOC)\n\nThis is to certify that Mr./Ms. [Employee Full Name], Son/Daughter of [Father's Name], holding National ID No. [NID Number], has been working / worked with [Organization Name] as a full-time [Designation] in the [Department] department from [Joining Date] to [End Date / Present].\n\nDuring this period, they demonstrated strong professional integrity, reliability, and technical competence while fulfilling all assigned duties. Furthermore, [Organization Name] has NO OBJECTION to their application for [Higher Studies / Passport Renewal / Foreign Visa / Further Career Opportunity].\n\nWe wish them continued success and prosperity in all future endeavors.",
              lang: "bn",
            },
            { fontSize: 13, fontFamily: "bn" },
          ),
          el(56, 608, 682, 224, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Verification Record", "Official HR Entry"],
              ["Employee Full Name & ID", "[Full Name]   |   Employee ID: [EMP-104]"],
              ["NID / Passport Number", "[NID: XXXXXXXXXX]"],
              ["Designation & Department", "[Senior Software Engineer — Product]"],
              ["Service Tenure & Purpose", "[01 Jan 2023 – Present]   |   [Experience & Visa NOC]"],
            ],
          }),
          el(
            56,
            856,
            682,
            170,
            "text",
            {
              kind: "text",
              text: "Issued & Verified By:\n\n\n_____________________________                                        _____________________________\n[Authorized Signatory Name]                                              [Official Company Seal / Stamp]\n[Head of HR / Managing Director]\n[Organization Name]",
              lang: "en",
            },
            { fontSize: 13, fontFamily: "sans" },
          ),
        ];

      case "cash_memo_voucher":
        return [
          heading("ক্যাশ মেমো / পেমেন্ট ভাউচার — [প্রতিষ্ঠানের নাম]", "bn", "#0F766E"),
          el(
            56,
            96,
            682,
            46,
            "text",
            {
              kind: "text",
              text: "ঠিকানা: [দোকান/অফিসের ঠিকানা, ঢাকা]   |   হটলাইন: [+880 1XXX-XXXXXX]   |   ইমেইল/পেইজ: [info@shop.com]",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
          rule(150, "#0F766E"),
          el(
            56,
            172,
            332,
            116,
            "text",
            {
              kind: "text",
              text: "গ্রাহক / প্রাপক (BILL TO / PAYEE):\n• নাম/প্রতিষ্ঠান: [ক্রেতা বা প্রাপকের নাম]\n• মোবাইল: [+880 1XXX-XXXXXX]\n• ঠিকানা: [ডেলিভারি / অফিস ঠিকানা]",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
          el(
            406,
            172,
            332,
            116,
            "text",
            {
              kind: "text",
              text: "মেমো / ভাউচার তথ্য (VOUCHER META):\n• মেমো নং: #CM-[২০২৬-০০১]   |   তারিখ: [০৬/১২/২০২৬]\n• পেমেন্ট মাধ্যম: [Cash / bKash / Nagad / Bank]\n• TrxID / চেক নং: [প্রযোজ্য হলে লিখুন]",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
          el(56, 304, 682, 420, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["নং", "পণ্য বা সেবার বিস্তারিত বিবরণ", "পরিমাণ", "একক দর (৳)", "মোট টাকা (৳)"],
              ["০১", "[প্রথম পণ্য / সেবার নাম ও মডেল]", "২ পিস", "৳১,৫০০", "৳৩,০০০"],
              ["০২", "[দ্বিতীয় পণ্য / সার্ভিস]", "১ পিস", "৳২,০০০", "৳২,০০০"],
              ["০৩", "[কুরিয়ার / ডেলিভারি / সার্ভিস চার্জ]", "১", "৳১৫০", "৳১৫০"],
              ["০৪", "[অতিরিক্ত আইটেম (প্রয়োজনে)]", "-", "৳০", "৳০"],
              ["", "সর্বমোট মূল্য (Subtotal)", "", "", "৳৫,১৫০"],
              ["", "বিশেষ ছাড় / ডিসকাউন্ট (-)", "", "", "৳১৫০"],
              ["", "নগদ / অগ্রিম জমা (-)", "", "", "৳২,০০০"],
              ["", "বাকি / নিট প্রদেয় (BALANCE DUE ৳)", "", "", "৳৩,০০০"],
            ],
          }),
          el(
            56,
            740,
            682,
            90,
            "text",
            {
              kind: "text",
              text: "কথায় (In Words): [পাঁচ হাজার টাকা মাত্র (জমা: ২,০০০ টাকা, বাকি: ৩,০০০ টাকা)।]\nবিশেষ দ্রষ্টব্য / ওয়ারেন্টি শর্ত: [বিক্রিত পণ্য ৭ দিনের মধ্যে মূল রশিদসহ পরিবর্তনযোগ্য। ক্যাশ ভাউচার হিসাব রক্ষণের জন্য সংরক্ষণ করুন।]",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
          rule(846, "#CBD5E1"),
          el(
            56,
            868,
            216,
            130,
            "text",
            {
              kind: "text",
              text: "গ্রাহক / প্রাপকের স্বাক্ষর\n\n\n____________________\nতারিখ:",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
          el(
            289,
            868,
            216,
            130,
            "text",
            {
              kind: "text",
              text: "প্রস্তুতকারক / ক্যাশিয়ার\n\n\n____________________\nতারিখ:",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
          el(
            522,
            868,
            216,
            130,
            "text",
            {
              kind: "text",
              text: "অনুমোদিত স্বাক্ষর ও সিল\n\n\n____________________\n[প্রতিষ্ঠানের নাম]",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
        ];

      case "rent_service_agreement":
        return [
          heading("বাড়িভাড়া / সার্ভিস চুক্তিপত্র (LEGAL AGREEMENT)", "bn", "#92400E"),
          rule(94, "#92400E"),
          el(
            56,
            114,
            332,
            150,
            "text",
            {
              kind: "text",
              text: "১ম পক্ষ (মালিক / সার্ভিস দাতা):\n• পূর্ণ নাম: [নাম]\n• পিতা/স্বামী: [নাম]\n• জাতীয় পরিচয়পত্র (NID): [নম্বর]\n• মোবাইল: [+880 1XXX-XXXXXX]\n• ঠিকানা: [পূর্ণ ঠিকানা]",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
          el(
            406,
            114,
            332,
            150,
            "text",
            {
              kind: "text",
              text: "২য় পক্ষ (ভাড়াটিয়া / ক্লায়েন্ট):\n• পূর্ণ নাম: [নাম]\n• পিতা/স্বামী: [নাম]\n• জাতীয় পরিচয়পত্র (NID): [নম্বর]\n• মোবাইল: [+880 1XXX-XXXXXX]\n• স্থায়ী ঠিকানা: [গ্রাম, ডাকঘর, থানা, জেলা]",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
          el(56, 280, 682, 236, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["চুক্তির প্রধান বিষয় (Key Clause)", "নির্ধারিত শর্ত ও টাকার অংক (৳)"],
              ["তফসিল / ফ্ল্যাট বা সার্ভিসের বিবরণ", "[হোল্ডিং নং, ফ্লোর/ফ্ল্যাট নং, রোড, এলাকা বা সার্ভিস স্কোপ]"],
              ["মাসিক ভাড়া / সার্ভিস ফি", "[৳১৮,০০০ — প্রতি ইংরেজি মাসের ৫-৭ তারিখের মধ্যে পরিশোধযোগ্য]"],
              ["জামানত / সিকিউরিটি ডিপোজিট", "[৳৩৬,০০০ (অগ্রিম ২ মাস; চুক্তি শেষে বকেয়া বাদে ফেরতযোগ্য)]"],
              ["কার্যকর তারিখ, মেয়াদ ও বৃদ্ধি", "[০১ জানুয়ারি ২০২৭ থেকে ২ বছর; ২ বছর পর ১০% সমন্বয়যোগ্য]"],
              ["ইউটিলিটি ও সার্ভিস চার্জ", "[বিদ্যুৎ, গ্যাস, পানি, ইন্টারনেট ও গার্ড বিল ২য় পক্ষ বহন করবেন]"],
            ],
          }),
          el(56, 532, 682, 290, "list", {
            kind: "list",
            variant: "ordered",
            items: [
              { text: "২য় পক্ষ প্রতি মাসের নির্ধারিত তারিখের মধ্যে ভাড়া বা ফি ব্যাংক/নগদ/bKash-এ পরিশোধ করে রশিদ নেবেন।" },
              { text: "১ম পক্ষের লিখিত অনুমতি ব্যতীত তফসিলভুক্ত ফ্ল্যাট বা স্থান অন্য কাউকে সাবলেট বা হস্তান্তর করা যাবে না।" },
              { text: "সম্পত্তি কোনো বেআইনি, অসামাজিক বা চুক্তিবহির্ভূত কাজে ব্যবহার করা সম্পূর্ণ নিষিদ্ধ।" },
              { text: "উভয় পক্ষের কেউ চুক্তি বাতিল করতে চাইলে অন্তত ২ (দুই) মাস পূর্বে লিখিত নোটিশ প্রদান করবেন।" },
              { text: "চুক্তির মেয়াদ শেষে বাসা/অফিস অক্ষত অবস্থায় বুঝিয়ে দিলে ১ম পক্ষ সম্পূর্ণ জামানত ফেরত দেবেন।" },
              { text: "উভয় পক্ষ সুস্থ মস্তিষ্কে সাক্ষীগণের উপস্থিতিতে এই চুক্তির সকল শর্ত পাঠ ও অনুমোদন করে স্বাক্ষর করিলেন।" },
            ],
          }),
          rule(838, "#CBD5E1"),
          el(
            56,
            860,
            332,
            170,
            "text",
            {
              kind: "text",
              text: "১ম পক্ষের স্বাক্ষর ও তারিখ:\n_________________________\n\nসাক্ষী ১ (নাম, NID ও ফোন):\n_________________________",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
          el(
            406,
            860,
            332,
            170,
            "text",
            {
              kind: "text",
              text: "২য় পক্ষের স্বাক্ষর ও তারিখ:\n_________________________\n\nসাক্ষী ২ (নাম, NID ও ফোন):\n_________________________",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
        ];

      case "office_notice_circular":
        return [
          heading("[প্রতিষ্ঠান / অফিসের নাম] — আনুষ্ঠানিক নোটিশ", "bn", "#B91C1C"),
          rule(94, "#B91C1C"),
          el(
            56,
            114,
            682,
            66,
            "text",
            {
              kind: "text",
              text: "স্মারক / Memo Ref: [ORG/ADMIN/2026/128]   |   প্রকাশের তারিখ: [০৬ ডিসেম্বর ২০২৬]   |   কার্যকর: [০৭ ডিসেম্বর ২০২৬]",
              lang: "bn",
            },
            { fontSize: 13, fontFamily: "bn" },
          ),
          el(
            56,
            194,
            682,
            246,
            "text",
            {
              kind: "text",
              text: "বিষয়: [নোটিশের মূল বিষয় — যেমন: অফিস সময়সূচি সমন্বয় / বার্ষিক ছুটি / নিরাপত্তা প্রোটোকল প্রসঙ্গে]।\n\nএতদ্বারা অত্র প্রতিষ্ঠানের সকল কর্মকর্তা, কর্মচারী ও সংশ্লিষ্ট বিভাগসমূহের অবগতির জন্য জানানো যাচ্ছে যে, ব্যবস্থাপনা কর্তৃপক্ষের সিদ্ধান্ত অনুযায়ী আগামী [তারিখ] হতে নিম্নবর্ণিত নির্দেশনাবলি কার্যকর করা হবে।\n\nঅত্র বিজ্ঞপ্তি যথাযথভাবে প্রতিপালনের জন্য সকলকে বিশেষভাবে নির্দেশনা প্রদান করা হলো।",
              lang: "bn",
            },
            { fontSize: 14, fontFamily: "bn" },
          ),
          el(56, 456, 682, 196, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["ক্রম", "নির্দেশনা / কার্যক্রম (Directive)", "প্রযোজ্য বিভাগ", "সময়সীমা"],
              ["১", "[সকাল ৯:৩০ মিনিটের মধ্যে বায়োমেট্রিক উপস্থিতি]", "সকল বিভাগ", "প্রতিদিন"],
              ["২", "[অফিস চলাকালীন আইডি কার্ড পরিধান বাধ্যতামূলক]", "সকল কর্মী", "তাৎক্ষণিক"],
              ["৩", "[দৈনিক কাজের রিপোর্ট বিকাল ৫:৩০-এ জমা দেওয়া]", "অপারেশনস ও সেলস", "প্রতি কর্মদিবস"],
            ],
          }),
          el(56, 668, 682, 140, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "নোটিশ বোর্ডে টানানো ও ডিজিটাল গ্রুপে শেয়ার নিশ্চিত করা হয়েছে", checked: true },
              { text: "জরুরি প্রয়োজনে যোগাযোগ: [এইচআর / অ্যাডমিন ডেস্ক · +880 1XXX-XXXXXX]", checked: false },
            ],
          }),
          rule(824, "#CBD5E1"),
          el(
            56,
            848,
            332,
            180,
            "text",
            {
              kind: "text",
              text: "অনুলিপি (সদয় অবগতি ও ব্যবস্থা গ্রহণের জন্য):\n• ১. ব্যবস্থাপনা পরিচালক মহোদয়ের দপ্তর\n• ২. সকল বিভাগীয় প্রধান / টিম লিড\n• ৩. মানবসম্পদ ও হিসাব বিভাগ\n• ৪. অফিস নোটিশ বোর্ড ও সংরক্ষণ নথি",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
          el(
            406,
            848,
            332,
            180,
            "text",
            {
              kind: "text",
              text: "কর্তৃপক্ষের আদেশক্রমে,\n\n\n_______________________\n[স্বাক্ষরকারীর নাম]\n[প্রশাসনিক কর্মকর্তা / এইচআর প্রধান]\n[প্রতিষ্ঠানের নাম ও সিল]",
              lang: "bn",
            },
            { fontSize: 13, fontFamily: "bn" },
          ),
        ];

      case "daily_attendance_handover":
        return [
          heading("দৈনিক স্টাফ হাজিরা ও শিফট হ্যান্ডওভার — [তারিখ]", "bn", "#0F766E"),
          rule(94, "#0F766E"),
          el(
            56,
            114,
            682,
            66,
            "text",
            {
              kind: "text",
              text: "তারিখ (Date): [০৬/১২/২০২৬]   |   শাখা / শিফট: [Main Branch · Full Day]   |   শিফট ইনচার্জ: [সুপারভাইজার নাম]",
              lang: "bn",
            },
            { fontSize: 13, fontFamily: "bn" },
          ),
          el(56, 196, 682, 420, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["নং", "কর্মীর নাম", "পদবি", "আগমন", "প্রস্থান", "আজকের কাজ ও স্ট্যাটাস", "স্বাক্ষর"],
              ["১", "[রফিকুল ইসলাম]", "Sales", "০৯:০০", "০৬:০০", "[১২ ক্লায়েন্ট কল ও ৩ অর্ডার]", ""],
              ["২", "[তানজিলা আক্তার]", "Accounts", "০৯:১০", "০৬:০০", "[ক্যাশ ও bKash হিসাব মিলানো]", ""],
              ["৩", "[মেহেদী হাসান]", "Support", "০৯:৩০", "০৬:৩০", "[টিকিট #৪১–৫২ সমাধান]", ""],
              ["৪", "[নুসরাত জাহান]", "Ops", "১০:০০", "০৭:০০", "[ইনভেন্টরি ও প্যাকেজিং]", ""],
              ["৫", "[কামরুল হাসান]", "Delivery", "১০:০০", "০৭:০০", "[ঢাকা জোন ডেলিভারি সম্পন্ন]", ""],
              ["৬", "[অতিরিক্ত স্টাফ]", "—", "—", "—", "[অনুপস্থিত / ছুটিতে]", ""],
            ],
          }),
          el(56, 632, 410, 230, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "পরবর্তী শিফটের প্রধান কাজ ১: [অসমাপ্ত কাজ বা ডেলিভারি]", checked: false },
              { text: "ক্লায়েন্ট ফলো-আপ: [গ্রাহকের নাম ও ফোন নম্বর]", checked: false },
              { text: "স্টক / অফিস সাপ্লাই প্রয়োজন: [যে পণ্য শেষ হয়েছে]", checked: false },
              { text: "সিকিউরিটি চেক: [তালা, বিদ্যুৎ ও সার্ভার/POS বন্ধ নিশ্চিত]", checked: false },
            ],
          }),
          el(
            484,
            632,
            254,
            230,
            "sticky",
            {
              kind: "sticky",
              text: "দৈনিক ক্যাশ হিসাব (CLOSING):\n• প্রারম্ভিক ক্যাশ: [৳২,০০০]\n• মোট নগদ বিক্রি: [৳১৮,৫০০]\n• bKash/Bank বিক্রি: [৳১২,০০০]\n• দৈনিক খরচ (-): [৳১,২০০]\n• হাতে জমা ক্যাশ: [৳১৯,৩০০]",
              lang: "bn",
            },
            { stickyColor: "yellow", fontSize: 12 },
          ),
          el(
            56,
            878,
            682,
            110,
            "text",
            {
              kind: "text",
              text: "হ্যান্ডওভার বুঝে নেওয়ার মন্তব্য: [নগদ টাকা ও লকার চাবি বুঝে পেলাম]\n\nবিদায়ী ইনচার্জ স্বাক্ষর: _____________________          পরবর্তী ইনচার্জ / ম্যানেজার স্বাক্ষর: _____________________",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
        ];

      case "purchase_order_bd":
        return [
          heading("PURCHASE ORDER / ক্রয়াদেশ — #[PO-2026-042]", "bn", "#1E40AF"),
          rule(94, "#1E40AF"),
          el(
            56,
            114,
            332,
            136,
            "text",
            {
              kind: "text",
              text: "VENDOR / SUPPLIER (সরবরাহকারী):\n• প্রতিষ্ঠান: [Supplier / Distributor Name]\n• যোগাযোগকারী: [Name · Phone]\n• ঠিকানা: [Shop/Warehouse Address]\n• TIN / BIN: [Optional]",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
          el(
            406,
            114,
            332,
            136,
            "text",
            {
              kind: "text",
              text: "SHIP TO & PO DETAILS (ডেলিভারি তথ্য):\n• ক্রেতা: [Your Organization Name]\n• PO তারিখ: [06 Dec 2026]   |   ডেলিভারি শেষ: [10 Dec 2026]\n• ডেলিভারি স্থান: [Office / Store Address]\n• পেমেন্ট শর্ত: [৫০% ডেলিভারি, ৫০% ৭ দিনে]",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
          el(56, 266, 682, 370, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Sl", "Item / Product Specification", "Unit", "Qty", "Unit Rate (৳)", "Line Total (৳)"],
              ["01", "[A4 Paper 80 GSM (Box of 5 Reams)]", "Box", "10", "৳২,৫০০", "৳২৫,০০০"],
              ["02", "[Printer Toner Cartridge]", "Pcs", "4", "৳১,৮০০", "৳৭,২০০"],
              ["03", "[Packaging Box & Tape Bundle]", "Lot", "1", "৳৪,৮০০", "৳৪,৮০০"],
              ["", "Subtotal", "", "", "", "৳৩৭,০০০"],
              ["", "VAT / Transport Charge (+)", "", "", "", "৳৫০০"],
              ["", "TOTAL PO VALUE (BDT ৳)", "", "", "", "৳৩৭,৫০০"],
            ],
          }),
          el(56, 652, 682, 160, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "সকল পণ্যে PO নম্বর #PO-2026-042 ও চালান কপি সংযুক্ত থাকতে হবে", checked: false },
              { text: "নষ্ট বা মানহীন পণ্য তাৎক্ষণিক ফেরত ও পরিবর্তনযোগ্য", checked: false },
              { text: "ডেলিভারির পূর্বে স্টোর ইনচার্জের সাথে ফোন কনফার্মেশন করতে হবে", checked: false },
            ],
          }),
          rule(828, "#CBD5E1"),
          el(
            56,
            852,
            216,
            140,
            "text",
            {
              kind: "text",
              text: "প্রস্তুতকারক (Prepared By)\n\n\n____________________\nতারিখ:",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
          el(
            289,
            852,
            216,
            140,
            "text",
            {
              kind: "text",
              text: "যাচাইকারী (Accounts/Audit)\n\n\n____________________\nতারিখ:",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
          el(
            522,
            852,
            216,
            140,
            "text",
            {
              kind: "text",
              text: "অনুমোদনকারী (Approved By)\n\n\n____________________\nসিল ও স্বাক্ষর",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
        ];

      case "employee_appointment_offer":
        return [
          heading("[COMPANY NAME] — APPOINTMENT & OFFER LETTER", "en", "#0F766E"),
          rule(94, "#0F766E"),
          el(
            56,
            114,
            682,
            124,
            "text",
            {
              kind: "text",
              text: "Ref: [HR/OFFER/2026/029]                                                                      Date: [06 December 2026]\n\nTo: [Candidate Full Name]   |   NID: [XXXXXXXXXX]   |   Phone: [+880 1XXX-XXXXXX]\nSubject: Offer of Appointment for the position of [Executive / Software Engineer].",
              lang: "en",
            },
            { fontSize: 13, fontFamily: "sans" },
          ),
          el(
            56,
            254,
            682,
            180,
            "text",
            {
              kind: "text",
              text: "Dear [Candidate Name],\n\nWe are pleased to offer you the position of [Job Title] in our [Department] department, reporting to [Manager Designation], effective from [Joining Date]. Your initial probation period will be [3 / 6 months], subject to satisfactory performance.\n\nYour monthly gross compensation breakdown is structured as follows:",
              lang: "en",
            },
            { fontSize: 13, fontFamily: "sans" },
          ),
          el(56, 450, 682, 240, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Salary Component (বেতন কাঠামো)", "Monthly Amount (BDT ৳)", "Notes"],
              ["Basic Salary (মূল বেতন — ৫০%)", "[৳২৫,০০০]", "Taxable as per NBR rules"],
              ["House Rent Allowance (বাসা ভাড়া — ৩০%)", "[৳১৫,০০০]", "Standard monthly allowance"],
              ["Medical & Conveyance (চিকিৎসা ও যাতায়াত — ২০%)", "[৳১০,০০০]", "Includes mobile support"],
              ["GROSS MONTHLY SALARY (মোট বেতন)", "[৳৫০,০০০]", "Paid via Bank / Payroll by 5th"],
            ],
          }),
          el(56, 706, 682, 160, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "Office Hours: Sun–Thu (9:30 AM – 6:00 PM) at [Dhaka Office]", checked: false },
              { text: "Annual & Festival Benefits: 2 Festival Bonuses after probation confirmation", checked: false },
              { text: "Joining Documents Required: Signed Offer, NID, Photos & Last Release Letter", checked: false },
            ],
          }),
          el(
            56,
            884,
            332,
            150,
            "text",
            {
              kind: "text",
              text: "For [Company Name]:\n\n_________________________\n[HR Head / Managing Director]\n[Seal & Date]",
              lang: "en",
            },
            { fontSize: 12, fontFamily: "sans" },
          ),
          el(
            406,
            884,
            332,
            150,
            "text",
            {
              kind: "text",
              text: "Candidate Acceptance:\nI accept the terms and will join on [Joining Date].\n\n_________________________\n[Candidate Signature & Date]",
              lang: "en",
            },
            { fontSize: 12, fontFamily: "sans" },
          ),
        ];

      case "police_bank_application":
        return [
          heading("ব্যাংক / এনআইডি / সরকারি সেবা আবেদনপত্র", "bn", "#1E3A8A"),
          rule(94, "#1E3A8A"),
          el(
            56,
            114,
            682,
            140,
            "text",
            {
              kind: "text",
              text: "তারিখ: [০৬ ডিসেম্বর ২০২৬]\n\nবরাবর,\n[ব্রাঞ্চ ম্যানেজার / উপজেলা নির্বাচন অফিসার / অফিসার ইনচার্জ],\n[ব্যাংক / থানা / সেবা প্রতিষ্ঠানের নাম ও শাখা], [জেলা]।\n\nবিষয়: [ব্যাংক স্টেটমেন্ট / ডেবিট কার্ড রি-ইস্যু / NID সংশোধন / সাধারণ ডায়েরি (GD) সংক্রান্ত আবেদন]।",
              lang: "bn",
            },
            { fontSize: 13, fontFamily: "bn" },
          ),
          el(56, 268, 682, 196, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["আবেদনকারীর তথ্য / Reference Field", "সঠিক তথ্য / Entry"],
              ["গ্রাহক / নাগরিকের পূর্ণ নাম", "[বাংলা ও ইংরেজিতে পূর্ণ নাম]"],
              ["হিসাব নং / NID / আবেদন আইডি", "[Account No / NID: XXXXXXXXXX]"],
              ["পিতা / মাতার নাম", "[পিতার নাম]   |   [মাতার নাম]"],
              ["নিবন্ধিত মোবাইল ও ঠিকানা", "[+880 1XXX-XXXXXX]   |   [বর্তমান ঠিকানা]"],
            ],
          }),
          el(
            56,
            480,
            682,
            260,
            "text",
            {
              kind: "text",
              text: "মহোদয়,\nযথাবিহীত সম্মানপূর্বক বিনীত নিবেদন এই যে, আমি আপনার [ব্যাংক শাখার একজন নিয়মিত হিসাবধারী / এলাকার স্থায়ী নাগরিক]। [এখানে সমস্যার বা প্রয়োজনের স্পষ্ট বিবরণ লিখুন — যেমন: আমার ডেবিট কার্ডটি নষ্ট/হারিয়ে যাওয়ায় নতুন কার্ড ইস্যু / গত ৬ মাসের ব্যাংক স্টেটমেন্ট / জরুরি কাগজ হারানো সংক্রান্ত সাধারণ ডায়েরি] নথিভুক্ত করা একান্ত প্রয়োজন।\n\nঅতএব, মহোদয়ের নিকট বিনীত অনুরোধ, উপরে বর্ণিত তথ্য ও সংযুক্ত কাগজপত্র যাচাইপূর্বক প্রয়োজনীয় ব্যবস্থা গ্রহণ করলে আমি চিরকৃতজ্ঞ থাকব।",
              lang: "bn",
            },
            { fontSize: 13, fontFamily: "bn" },
          ),
          el(56, 756, 332, 190, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "জাতীয় পরিচয়পত্র (NID)-এর সত্যায়িত কপি", checked: true },
              { text: "সচল মোবাইল নম্বর ও ২ কপি পাসপোর্ট ছবি", checked: false },
              { text: "পূর্বের কার্ড / ডকুমেন্ট / চেক পাতার রেফারেন্স", checked: false },
            ],
          }),
          el(
            406,
            756,
            332,
            190,
            "text",
            {
              kind: "text",
              text: "বিনীত নিবেদক,\n\n\n_______________________\nনাম: [সম্পূর্ণ নাম]\nহিসাব / NID: [নম্বর]\nমোবাইল: [+880 1XXX-XXXXXX]",
              lang: "bn",
            },
            { fontSize: 13, fontFamily: "bn" },
          ),
        ];

      case "marriage_family_biodata":
        return [
          heading("পারিবারিক ও বিবাহ বায়োডাটা — [পূর্ণ নাম]", "bn", "#7C3AED"),
          rule(94, "#7C3AED"),
          el(56, 114, 682, 340, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["ব্যক্তিগত ও ধর্মীয় তথ্য", "বিস্তারিত বিবরণ"],
              ["পূর্ণ নাম ও জন্ম তারিখ", "[পূর্ণ নাম]   |   [জন্ম: ০১ জানুয়ারি ১৯৯৮ (২৮ বছর)]"],
              ["উচ্চতা, গায়ের রং ও রক্তের গ্রুপ", "[৫ ফুট ৮ ইঞ্চি]   |   [উজ্জ্বল শ্যামলা]   |   [B+ / O+]"],
              ["ধর্ম ও জীবনযাপন", "[ইসলাম — নিয়মিত নামাজ ও ইসলামিক মূল্যবোধ অনুসরণকারী]"],
              ["শিক্ষাগত যোগ্যতা", "[BSc in CSE — BUET / DU (2022) · HSC/SSC: GPA 5.00]"],
              ["পেশা ও কর্মস্থল", "[সিনিয়র সফটওয়্যার ইঞ্জিনিয়ার, ঢাকা]   |   মাসিক আয়: [৳XX,০০০+]"],
              ["বর্তমান ও স্থায়ী ঠিকানা", "বর্তমান: [উত্তরা, ঢাকা]   |   স্থায়ী: [জেলা ও উপজেলা]"],
            ],
          }),
          el(56, 470, 682, 260, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["পারিবারিক পরিচিতি (Family)", "বিবরণ"],
              ["পিতার নাম ও পেশা", "[পিতার নাম] — [অবসরপ্রাপ্ত সরকারি কর্মকর্তা / ব্যবসায়ী]"],
              ["মাতার নাম ও পেশা", "[মাতার নাম] — [গৃহিণী / শিক্ষিকা]"],
              ["ভাই ও বোন", "[১ ভাই (বিবাহিত/অধ্যয়নরত), ১ বোন (বিবাহিতা — স্বামীর পেশা)]"],
              ["দাদা / নানা ও চাচা-মামার পরিচয়", "[সম্ভ্রান্ত পরিবার — চাচা/মামাদের সংক্ষিপ্ত পরিচিতি]"],
            ],
          }),
          el(
            56,
            746,
            682,
            160,
            "text",
            {
              kind: "text",
              text: "পছন্দ ও প্রত্যাশা (Partner Expectations):\n• বয়স ও উচ্চতা: [২১–২৫ বছর, ৫'২\"–৫'৬\"]   |   শিক্ষা: [স্নাতক/স্নাতকোত্তর]   |   বৈবাহিক অবস্থা: অবিবাহিত\n• চারিত্রিক ও পারিবারিক গুণাবলি: [ভদ্র, ধার্মিক, পরিবার-মনস্ক ও শিক্ষিত পরিবারের সন্তান প্রত্যাশিত]",
              lang: "bn",
            },
            { fontSize: 13, fontFamily: "bn" },
          ),
          rule(920, "#CBD5E1"),
          el(
            56,
            940,
            682,
            110,
            "text",
            {
              kind: "text",
              text: "অভিভাবকের যোগাযোগ (Guardian Contact):\n• নাম ও সম্পর্ক: [পিতা / বড় ভাইয়ের নাম]   |   মোবাইল / WhatsApp: [+880 1XXX-XXXXXX]   |   ইমেইল: [family@example.com]",
              lang: "bn",
            },
            { fontSize: 13, fontFamily: "bn" },
          ),
        ];

      case "salary_payslip_bd":
        return [
          heading("[COMPANY NAME] — MONTHLY SALARY PAYSLIP", "en", "#0F766E"),
          rule(94, "#0F766E"),
          el(
            56,
            114,
            682,
            98,
            "text",
            {
              kind: "text",
              text: "Pay Period: [November / December 2026]   |   Pay Date: [05 Dec 2026]   |   Payment Mode: [Bank A/C / bKash Payroll]\nEmployee Name: [Full Name]   |   ID: [EMP-104]   |   Designation & Dept: [Executive · Operations]   |   TIN/Bank: [XXXXXXXX]",
              lang: "en",
            },
            { fontSize: 12, fontFamily: "sans" },
          ),
          el(56, 228, 332, 330, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Earnings (আয় সমূহ)", "Amount (৳)"],
              ["Basic Salary (মূল বেতন)", "[৳২৫,০০০]"],
              ["House Rent Allowance (বাসা ভাড়া)", "[৳১২,৫০০]"],
              ["Medical Allowance (চিকিৎসা)", "[৳৩,০০০]"],
              ["Conveyance & Food Support", "[৳৪,৫০০]"],
              ["Overtime / Festival Bonus", "[৳০]"],
              ["GROSS EARNINGS (মোট আয়)", "[৳৪৫,০০০]"],
            ],
          }),
          el(406, 228, 332, 330, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Deductions (কর্তন সমূহ)", "Amount (৳)"],
              ["Salary Advance / Loan Recovery", "[৳০]"],
              ["Income Tax (AIT / TDS)", "[৳৫০০]"],
              ["Provident Fund / Welfare", "[৳১,০০০]"],
              ["Unpaid Leave / Late Adjustment", "[৳০]"],
              ["Other Deductions", "[৳০]"],
              ["TOTAL DEDUCTIONS (মোট কর্তন)", "[৳১,৫০০]"],
            ],
          }),
          el(
            56,
            574,
            682,
            120,
            "text",
            {
              kind: "text",
              text: "NET PAYABLE SALARY (নিট প্রদেয় বেতন):  [৳৪৩,৫০০ BDT]\nIN WORDS (কথায়): [Forty-Three Thousand Five Hundred Taka Only.]\nBANK / TRANSACTION REF: [Bank Transfer / bKash Ref # ————————]",
              lang: "bn",
            },
            { fontSize: 13, fontFamily: "bn" },
          ),
          el(56, 710, 682, 130, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "Attendance, overtime & leave balance verified with HR log", checked: true },
              { text: "Net salary disbursed to employee registered bank/payroll account", checked: false },
            ],
          }),
          rule(856, "#CBD5E1"),
          el(
            56,
            880,
            332,
            140,
            "text",
            {
              kind: "text",
              text: "Employee Signature:\n\n_________________________\nDate:",
              lang: "en",
            },
            { fontSize: 12, fontFamily: "sans" },
          ),
          el(
            406,
            880,
            332,
            140,
            "text",
            {
              kind: "text",
              text: "HR / Finance Authorized Sign & Seal:\n\n_________________________\n[Organization Name]",
              lang: "en",
            },
            { fontSize: 12, fontFamily: "sans" },
          ),
        ];

      case "daily_expense_voucher":
        return [
          heading("যাতায়াত ও কনভেয়েন্স বিল (CONVEYANCE / TA-DA BILL)", "bn", "#1E40AF"),
          rule(94, "#1E40AF"),
          el(
            56,
            114,
            682,
            86,
            "text",
            {
              kind: "text",
              text: "কর্মীর নাম: [আপনার পূর্ণ নাম]   |   পদবি ও বিভাগ: [পদবি · বিভাগ]   |   আইডি: [EMP-104]\nবিল নম্বর: #CONV-[২০২৬-০১২]   |   সময়কাল: [০১–০৬ ডিসেম্বর ২০২৬]   |   পেমেন্ট মাধ্যম: [Cash / bKash]",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
          el(56, 216, 682, 460, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["তারিখ", "যাত্রা পথ (From → To)", "যানবাহন / মাধ্যম", "অফিসিয়াল কাজের উদ্দেশ্য", "টাকা (৳)"],
              ["[০১/১২]", "[অফিস → মতিঝিল → অফিস]", "মেট্রো / রিকশা", "[ব্যাংক ডকুমেন্ট ও চেক জমা]", "৳১৬০"],
              ["[০২/১২]", "[ধানমন্ডি → গুলশান-২]", "সিএনজি / বাস", "[ক্লায়েন্ট মিটিং ও প্রপোজাল]", "৳৩৫০"],
              ["[০৩/১২]", "[কারওয়ান বাজার → উত্তরা]", "মেট্রো / বাস", "[সরবরাহকারী যাচাই ও ডেলিভারি]", "৳২২০"],
              ["[০৪/১২]", "[অফিস → আদালত / থানা]", "উবার / সিএনজি", "[লিগ্যাল নোটারি ও কাগজ সত্যায়ন]", "৳৪০০"],
              ["[০৫/১২]", "[অফিস → নীলক্ষেত / সাপ্লায়ার]", "রিকশা / বাস", "[প্রিন্টিং ও অফিস স্টেশনারি ক্রয়]", "৳১২০"],
              ["[০৬/১২]", "[অতিরিক্ত যাতায়াত (যদি থাকে)]", "-", "[নোট লিখুন]", "৳০"],
              ["", "", "", "মোট দাবি (TOTAL CLAIMED BDT ৳)", "৳১,২৫০"],
            ],
          }),
          el(
            56,
            692,
            682,
            100,
            "text",
            {
              kind: "text",
              text: "কথায় (In Words): [এক হাজার দুই শত পঞ্চাশ টাকা মাত্র।]\nঅগ্রিম নেওয়া থাকলে বাদ (Less Advance): [৳০]   |   নিট প্রাপ্য / ফেরতযোগ্য: [৳১,২৫০]\nনোট: [প্রযোজ্য ক্ষেত্রে টিকিট বা মেমো কপি সংযুক্ত করা হয়েছে।]",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
          rule(810, "#CBD5E1"),
          el(
            56,
            834,
            216,
            140,
            "text",
            {
              kind: "text",
              text: "আবেদনকারীর স্বাক্ষর\n(Claimant)\n\n____________________\nতারিখ:",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
          el(
            289,
            834,
            216,
            140,
            "text",
            {
              kind: "text",
              text: "যাচাইকারী স্বাক্ষর\n(Department Head)\n\n____________________\nতারিখ:",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
          el(
            522,
            834,
            216,
            140,
            "text",
            {
              kind: "text",
              text: "হিসাব ও অনুমোদন\n(Accounts / Passed)\n\n____________________\nতারিখ ও সিল",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
        ];

      case "quotation_tender_bd":
        return [
          heading("PRICE QUOTATION / দরপত্র প্রস্তাব — #[QT-2026-019]", "bn", "#0F766E"),
          rule(94, "#0F766E"),
          el(
            56,
            114,
            332,
            136,
            "text",
            {
              kind: "text",
              text: "TO / RECIPIENT:\nThe Procurement / Admin Manager\n[Client Company / Institution Name]\n[Dhaka, Bangladesh]\nRef / RFQ No: [RFQ-2026-08]",
              lang: "en",
            },
            { fontSize: 12, fontFamily: "sans" },
          ),
          el(
            406,
            114,
            332,
            136,
            "text",
            {
              kind: "text",
              text: "QUOTED BY (সরবরাহকারী):\n[Your Company / Agency Name]\nDate: [06 Dec 2026]   |   Valid Until: [20 Dec 2026]\nDelivery Lead Time: [5–7 Working Days]\nPhone: [+880 1XXX-XXXXXX]   |   TIN/BIN: [Optional]",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
          el(56, 266, 682, 370, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["Sl", "Item / Specification & Brand", "Unit", "Qty", "Unit Price (৳)", "Total Price (৳)"],
              ["01", "[প্রথম পণ্য বা সার্ভিসের সম্পূর্ণ স্পেসিফিকেশন]", "Pcs", "5", "৳৮,০০০", "৳৪০,০০০"],
              ["02", "[দ্বিতীয় আইটেম / ইনস্টলেশন ও সেটআপ]", "Job", "1", "৳৫,০০০", "৳৫,০০০"],
              ["03", "[ডেলিভারি, কেবল ও আনুষঙ্গিক চার্জ]", "Lot", "1", "৳২,০০০", "৳২,০০০"],
              ["", "Subtotal (Excl. VAT)", "", "", "", "৳৪৭,০০০"],
              ["", "VAT / AIT (As Applicable — 0% / Included)", "", "", "", "৳০"],
              ["", "GRAND QUOTED TOTAL (BDT ৳)", "", "", "", "৳৪৭,০০০"],
            ],
          }),
          el(56, 652, 682, 180, "list", {
            kind: "list",
            variant: "ordered",
            items: [
              { text: "Validity: এই প্রাইস কোটেশন ইস্যুর তারিখ থেকে ১৫ দিন পর্যন্ত কার্যকর থাকবে।" },
              { text: "Warranty & Support: [১ বছরের অফিসিয়াল ওয়ারেন্টি ও ফ্রি টেকনিক্যাল সাপোর্ট প্রযোজ্য]।" },
              { text: "Payment Terms: [৫০% ওয়ার্ক অর্ডারের সাথে এবং বাকি ৫০% ডেলিভারি ও ইনস্পেকশনের পর]।" },
            ],
          }),
          rule(848, "#CBD5E1"),
          el(
            56,
            872,
            682,
            130,
            "text",
            {
              kind: "text",
              text: "IN WORDS: [Forty-Seven Thousand Taka Only (৳47,000).]\n\nClient PO Confirmation Sign: _____________________          Supplier Authorized Sign & Seal: _____________________",
              lang: "bn",
            },
            { fontSize: 12, fontFamily: "bn" },
          ),
        ];

      case "tuition_batch_sheet":
        return [
          heading("ব্যাচ হাজিরা, মাসিক ফি ও মডেল টেস্ট রেজাল্ট — [মাস]", "bn", "#2563EB"),
          rule(94, "#2563EB"),
          el(
            56,
            114,
            682,
            66,
            "text",
            {
              kind: "text",
              text: "ব্যাচ ও বিষয়: [HSC Physics — ব্যাচ A]   |   সময়সূচি: [শনি-সোম-বুধ বিকাল ৪টা]   |   মাসিক ফি: [৳১,৫০০]",
              lang: "bn",
            },
            { fontSize: 13, fontFamily: "bn" },
          ),
          el(56, 196, 682, 470, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["রোল", "ছাত্র/ছাত্রীর নাম", "অভিভাবকের মোবাইল", "মাসিক ফি (৳)", "পরিশোধ স্ট্যাটাস", "টেস্ট নম্বর", "মন্তব্য"],
              ["০১", "[আরিফুল ইসলাম]", "[017XX-XXXXXX]", "৳১,৫০০", "Paid ✓", "৪৪ / ৫০", "খুব ভালো"],
              ["০২", "[তাসনিম তাবাসসুম]", "[018XX-XXXXXX]", "৳১,৫০০", "Paid ✓", "৪৭ / ৫০", "টপার"],
              ["০৩", "[সাফওয়ান আহমেদ]", "[019XX-XXXXXX]", "৳১,৫০০", "Due (বাকি)", "৩৬ / ৫০", "মনোযোগ দরকার"],
              ["০৪", "[মাহিয়া রহমান]", "[016XX-XXXXXX]", "৳১,৫০০", "Paid ✓", "৪১ / ৫০", "ভালো অগ্রগতি"],
              ["০৫", "[নাফিস ইকবাল]", "[015XX-XXXXXX]", "৳১,৫০০", "Due (বাকি)", "৩২ / ৫০", "অনুপস্থিত ২ দিন"],
              ["০৬", "[সুমাইয়া জান্নাত]", "[017XX-XXXXXX]", "৳১,৫০০", "Paid ✓", "৪৫ / ৫০", "নিয়মিত"],
              ["০৭", "[নাহিদ হাসান]", "[018XX-XXXXXX]", "৳১,৫০০", "Paid ✓", "৩৯ / ৫০", "ভালো"],
              ["০৮", "[—]", "[—]", "—", "—", "—", "—"],
            ],
          }),
          el(56, 682, 360, 210, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "মডেল টেস্টের উত্তরপত্র অভিভাবককে SMS/WhatsApp করা হয়েছে", checked: false },
              { text: "বকেয়া থাকা শিক্ষার্থীদের অভিভাবককে রিমাইন্ডার দেওয়া হয়েছে", checked: false },
              { text: "পরবর্তী সাপ্তাহিক পরীক্ষার প্রশ্ন ও শিট প্রিন্ট রেডি", checked: false },
            ],
          }),
          el(
            434,
            682,
            304,
            210,
            "sticky",
            {
              kind: "sticky",
              text: "BATCH SUMMARY (মাসিক হিসাব):\n• মোট শিক্ষার্থী: [৭ জন]\n• আদায়কৃত ফি (Paid): [৳৭,৫০০]\n• বকেয়া ফি (Due): [৳৩,০০০]\n• ব্যাচের গড় নম্বর: [৪০.৫ / ৫০]",
              lang: "bn",
            },
            { stickyColor: "green", fontSize: 13 },
          ),
        ];

      case "budget_tracker":
      default:
        return [
          heading("মাসিক আয়-ব্যয় ও সেভিংস লেজার — [মাস ও সাল]", "bn", "#0F766E"),
          rule(94, "#0F766E"),
          el(
            56,
            116,
            216,
            132,
            "sticky",
            {
              kind: "sticky",
              text: "TOTAL INCOME (মোট আয়)\n• বেতন / ব্যবসা: [৳৪৫,০০০]\n• ফ্রিল্যান্স / বোনাস: [৳১০,০০০]\n• মোট আয়: [৳৫৫,০০০]",
              lang: "bn",
            },
            { stickyColor: "green", fontSize: 12 },
          ),
          el(
            289,
            116,
            216,
            132,
            "sticky",
            {
              kind: "sticky",
              text: "FIXED EXPENSES (স্থায়ী ব্যয়)\n• বাসা ভাড়া ও সার্ভিস: [৳১৫,০০০]\n• গ্যাস/বিদ্যুৎ/নেট: [৳৪,০০০]\n• বাজার ও যাতায়াত: [৳১৬,০০০]",
              lang: "bn",
            },
            { stickyColor: "blue", fontSize: 12 },
          ),
          el(
            522,
            116,
            216,
            132,
            "sticky",
            {
              kind: "sticky",
              text: "SAVINGS / DPS (সঞ্চয়)\n• মাসিক DPS / ব্যাংক: [৳১০,০০০]\n• ইমার্জেন্সি ফান্ড: [৳৫,০০০]\n• সঞ্চয় হার: [২৭%]",
              lang: "bn",
            },
            { stickyColor: "yellow", fontSize: 12 },
          ),
          el(56, 264, 682, 410, "table", {
            kind: "table",
            hasHeader: true,
            rows: [
              ["তারিখ", "খাত (Category)", "বিবরণ (Description)", "পরিমাণ (৳)", "মাধ্যম"],
              ["[০১/১২]", "বাসা ভাড়া ও বিল", "[মাসিক ভাড়া, গ্যাস, পানি, WASA]", "৳১৫,৫০০", "Bank"],
              ["[০৩/১২]", "বাজার ও গ্রোসারি", "[চাল, তেল, মাছ-মাংস ও নিত্যপণ্য]", "৳৭,৮০০", "Cash"],
              ["[০৫/১২]", "বিদ্যুৎ ও ইন্টারনেট", "[DESCO/DPDC + ব্রডব্যান্ড + মোবাইল]", "৳৩,২০০", "bKash"],
              ["[১০/১২]", "যাতায়াত ও কনভেয়েন্স", "[মেট্রোরেল, বাস ও রিকশা ভাড়া]", "৳৩,৫০০", "Cash"],
              ["[১২/১২]", "চিকিৎসা ও শিক্ষা", "[ওষুধ / টিউশন / বই ও সফটওয়্যার]", "৳২,৫০০", "Nagad"],
              ["[১৫/১২]", "সঞ্চয় / DPS জমা", "[ভবিষ্যৎ তহবিল স্থানান্তর]", "৳১০,০০০", "Bank"],
              ["", "TOTAL OUTFLOW", "", "৳৪২,৫০০", ""],
            ],
          }),
          el(56, 690, 332, 210, "list", {
            kind: "list",
            variant: "checklist",
            items: [
              { text: "বেতন পাওয়ার পরপরই DPS ও সঞ্চয়ের টাকা আলাদা করা হয়েছে", checked: true },
              { text: "বাসা ভাড়া, বিদ্যুৎ ও গ্যাস/ইন্টারনেট বিল পরিশোধ সম্পন্ন", checked: false },
              { text: "মাসের বাজেটের অতিরিক্ত অপ্রয়োজনীয় খরচ এড়ানো হয়েছে", checked: false },
            ],
          }),
          el(
            406,
            690,
            332,
            210,
            "sticky",
            {
              kind: "sticky",
              text: "MONTH-END AUDIT (মাস শেষে হিসাব):\n• মোট আয়: [৳৫৫,০০০]  |  মোট ব্যয়+DPS: [৳৪২,৫০০]\n• হাতে উদ্বৃত্ত (Cash Balance): [৳১২,৫০০]\n• আগামী মাসে কমাতে চাই: [বাইরের খাবার / ইমপালস কেনাকাটা]",
              lang: "bn",
            },
            { stickyColor: "orange", fontSize: 12 },
          ),
        ];
    }
  })();

  return applySlotValues(raw, slotValues, layoutId);
}

import type { CanvasElement } from "@/store/use-notebook-doc";

export function buildPageSummary(elements: CanvasElement[]): string {
  if (elements.length === 0) return "The current page is empty.";

  const lines: string[] = [];
  for (const el of elements) {
    const tag = `(id:${el.id})`;
    if (el.content.kind === "text" || el.content.kind === "sticky") {
      if (el.content.text.trim()) {
        lines.push(`[${el.type}] ${tag} ${el.content.text.slice(0, 260)}`);
      }
    } else if (el.content.kind === "code") {
      lines.push(`[code:${el.content.language}] ${tag} ${el.content.code.slice(0, 180)}`);
    } else if (el.content.kind === "equation") {
      lines.push(`[equation] ${tag} ${el.content.latex}`);
    } else if (el.content.kind === "list") {
      lines.push(
        `[list:${el.content.variant}] ${tag} ${el.content.items.map((i) => i.text).join("; ").slice(0, 220)}`,
      );
    } else if (el.content.kind === "table") {
      lines.push(`[table] ${tag} ${el.content.rows.map((r) => r.join(" | ")).join(" / ").slice(0, 220)}`);
    } else if (el.content.kind === "diagram") {
      lines.push(
        `[diagram:${el.content.title ?? "Flow"}] ${tag} ${el.content.nodes.map((n) => n.label).join(" -> ")}`,
      );
    } else if (el.content.kind === "stroke") {
      lines.push("[handwritten stroke]");
    } else if (el.content.kind === "image") {
      lines.push(`[image: ${el.content.alt ?? "image"}]`);
    } else if (el.content.kind === "link") {
      lines.push(`[link: ${el.content.title ?? el.content.url}]`);
    }
  }

  return lines.slice(0, 30).join("\n");
}

export interface SuggestionChip {
  label: string;
  prompt: string;
  badge?: string;
  layoutId?: string;
}

export interface ContextualSuggestionOptions {
  notebookTitle?: string;
  mode?: "chat" | "write" | "browser";
  hasDocuments?: boolean;
}

function extractTopicCorpus(elements: CanvasElement[], notebookTitle?: string): string {
  const parts: string[] = [];
  if (notebookTitle) parts.push(notebookTitle);
  for (const el of elements.slice(0, 18)) {
    if (el.content.kind === "text" || el.content.kind === "sticky") {
      parts.push(el.content.text);
    } else if (el.content.kind === "code") {
      parts.push(el.content.language, el.content.code.slice(0, 140));
    } else if (el.content.kind === "equation") {
      parts.push(el.content.latex);
    } else if (el.content.kind === "list") {
      parts.push(el.content.items.map((item) => item.text).join(" "));
    } else if (el.content.kind === "table") {
      parts.push(el.content.rows.flat().join(" "));
    } else if (el.content.kind === "diagram") {
      parts.push(el.content.title ?? "", el.content.nodes.map((n) => n.label).join(" "));
    }
  }
  return parts.join(" ").toLowerCase();
}

function extractFocusSubject(elements: CanvasElement[], notebookTitle?: string): string {
  for (const el of elements) {
    if (el.content.kind === "text" && el.content.text.trim().length > 2) {
      const firstLine = el.content.text.trim().split("\n")[0]?.slice(0, 48);
      if (firstLine) return firstLine;
    }
  }
  const cleanTitle = notebookTitle?.trim();
  if (cleanTitle && cleanTitle.toLowerCase() !== "untitled") {
    return cleanTitle.slice(0, 48);
  }
  return "";
}

/**
 * Default layout-template-based prompts so users can generate or insert
 * structured templates with one click even on an empty page.
 */
export function getLayoutTemplateSuggestions(): SuggestionChip[] {
  return [
    {
      label: "Modern BD CV",
      badge: "Career",
      layoutId: "bd_modern_cv",
      prompt:
        "bd_modern_cv টেমপ্লেট ব্যবহার করে আমার প্রোফাইল তথ্য অনুযায়ী প্রিন্ট-রেডি প্রফেশনাল সিভি / রেজুমে তৈরি করে দাও",
    },
    {
      label: "Bangla Application",
      badge: "আবেদন",
      layoutId: "bangla_application",
      prompt:
        "bangla_application টেমপ্লেট ব্যবহার করে প্রচলিত বাংলা ফরম্যাটে একটি পূর্ণাঙ্গ আনুষ্ঠানিক আবেদনপত্র (বরাবর, বিষয়, মূল অংশ ও বিনীত) লিখে দাও",
    },
    {
      label: "BD Bio-Data",
      badge: "Bio-Data",
      layoutId: "bd_biodata",
      prompt:
        "bd_biodata টেমপ্লেট ব্যবহার করে ব্যক্তিগত ও শিক্ষাগত যোগ্যতার ছকসহ পূর্ণাঙ্গ বাংলাদেশি বায়োডাটা পূরণ করে দাও",
    },
    {
      label: "Cash Memo (৳)",
      badge: "Office",
      layoutId: "cash_memo_voucher",
      prompt:
        "cash_memo_voucher টেমপ্লেট ব্যবহার করে টাকা (৳) ও কথায় হিসাবসহ প্রিন্ট-রেডি ক্যাশ মেমো / পেমেন্ট ভাউচার তৈরি করে দাও",
    },
    {
      label: "Purchase Order",
      badge: "PO (৳)",
      layoutId: "purchase_order_bd",
      prompt:
        "purchase_order_bd টেমপ্লেট ব্যবহার করে পণ্যের তালিকা, মূল্য (৳), ডেলিভারি শর্ত ও অনুমোদন স্বাক্ষরসহ ক্রয়াদেশ (PO) তৈরি করে দাও",
    },
    {
      label: "Job Offer Letter",
      badge: "HR",
      layoutId: "employee_appointment_offer",
      prompt:
        "employee_appointment_offer টেমপ্লেট ব্যবহার করে Basic/House Rent/Medical বেতন ছকসহ একটি চাকরির নিয়োগপত্র সাজিয়ে দাও",
    },
    {
      label: "Bank / NID App",
      badge: "আবেদন",
      layoutId: "police_bank_application",
      prompt:
        "police_bank_application টেমপ্লেট ব্যবহার করে ব্যাংক স্টেটমেন্ট, কার্ড বা NID সংশোধনের একটি পূর্ণাঙ্গ আবেদনপত্র লিখে দাও",
    },
    {
      label: "Rent Agreement",
      badge: "চুক্তি",
      layoutId: "rent_service_agreement",
      prompt:
        "rent_service_agreement টেমপ্লেট ব্যবহার করে ১ম ও ২য় পক্ষের NID, ভাড়া/জামানত (৳) ও শর্তাবলিসহ বাড়িভাড়া/সার্ভিস চুক্তিপত্র তৈরি করে দাও",
    },
    {
      label: "Salary Payslip (৳)",
      badge: "Payslip",
      layoutId: "salary_payslip_bd",
      prompt:
        "salary_payslip_bd টেমপ্লেট ব্যবহার করে আয়-কর্তন ছক, নিট বেতন (৳) ও কথায় হিসাবসহ কর্মীর মাসিক বেতন স্লিপ সাজিয়ে দাও",
    },
    {
      label: "Conveyance Bill (৳)",
      badge: "TA/DA",
      layoutId: "daily_expense_voucher",
      prompt:
        "daily_expense_voucher টেমপ্লেট ব্যবহার করে যাতায়াত পথ, তারিখ, মোট টাকা (৳) ও অনুমোদন স্বাক্ষরসহ কনভেয়েন্স বিল তৈরি করো",
    },
    {
      label: "Price Quotation",
      badge: "Quote",
      layoutId: "quotation_tender_bd",
      prompt:
        "quotation_tender_bd টেমপ্লেট ব্যবহার করে পণ্যের মূল্য (৳), ভ্যাট ও শর্তাবলিসহ প্রফেশনাল কর্পোরেট প্রাইস কোটেশন লিখে দাও",
    },
    {
      label: "Batch Fee & Test",
      badge: "Teacher",
      layoutId: "tuition_batch_sheet",
      prompt:
        "tuition_batch_sheet টেমপ্লেটে শিক্ষার্থীদের মাসিক ফি (৳), বকেয়া ও মডেল টেস্ট নম্বর ছক তৈরি করে দাও",
    },
    {
      label: "Office Notice",
      badge: "নোটিশ",
      layoutId: "office_notice_circular",
      prompt:
        "office_notice_circular টেমপ্লেট ব্যবহার করে স্মারক নং, বিষয় ও করণীয় চেকলিস্টসহ একটি আনুষ্ঠানিক অফিস নোটিশ সাজিয়ে দাও",
    },
    {
      label: "Marriage Bio-Data",
      badge: "পারিবারিক",
      layoutId: "marriage_family_biodata",
      prompt:
        "marriage_family_biodata টেমপ্লেট ব্যবহার করে ব্যক্তিগত, শিক্ষা, পেশা ও পারিবারিক তথ্যের ছকসহ সুন্দর বিবাহ বায়োডাটা সাজিয়ে দাও",
    },
    {
      label: "Leave / Cover Letter",
      badge: "Letter",
      layoutId: "english_application",
      prompt:
        "english_application টেমপ্লেট ব্যবহার করে একটি পেশাদার অফিস ছুটির আবেদন ও হ্যান্ডওভার টেবিল সাজিয়ে দাও",
    },
    {
      label: "Ads & Marketing",
      badge: "Business",
      layoutId: "campaign_planner",
      prompt:
        "campaign_planner টেমপ্লেট ব্যবহার করে আমাদের পণ্যের জন্য একটি পূর্ণাঙ্গ Facebook Ads Campaign ও Landing Page প্ল্যান পূরণ করে দাও",
    },
    {
      label: "Client Proposal",
      badge: "Business",
      layoutId: "project_brief",
      prompt:
        "project_brief টেমপ্লেট ব্যবহার করে ক্লায়েন্ট প্রজেক্ট প্রপোজাল, ডেলিভারেবলস, মাইলফলক ও বাজেট সাজিয়ে দাও",
    },
    {
      label: "Invoice / Quote",
      badge: "Billing",
      layoutId: "invoice_quote",
      prompt:
        "invoice_quote টেমপ্লেট ব্যবহার করে একটি পেশাদার সার্ভিস ইনভয়েস / প্রাইস কোটেশন (bKash ও ব্যাংক তথ্যসহ) পূরণ করো",
    },
    {
      label: "Cornell Notes",
      badge: "Study",
      layoutId: "cornell_notes",
      prompt:
        "cornell_notes টেমপ্লেট ব্যবহার করে এই টপিকের ওপর Cues, Main Notes ও Summary পূরণ করে দাও",
    },
    {
      label: "CQ & MCQ Exam",
      badge: "Exam",
      layoutId: "cq_mcq_sheet",
      prompt:
        "cq_mcq_sheet টেমপ্লেটে উদ্দীপক, ক-ঘ সৃজনশীল প্রশ্ন ও ৪টি MCQ সমাধানসহ সাজিয়ে দাও",
    },
    {
      label: "Lesson Plan",
      badge: "Teacher",
      layoutId: "lesson_plan",
      prompt:
        "lesson_plan টেমপ্লেট ব্যবহার করে ৪৫ মিনিটের একটি পূর্ণাঙ্গ পাঠ পরিকল্পনা ও হোমওয়ার্ক সাজিয়ে দাও",
    },
    {
      label: "Weekly Planner",
      badge: "Plan",
      layoutId: "weekly_planner",
      prompt:
        "weekly_planner টেমপ্লেট ব্যবহার করে রবি-শনি ৭ দিনের ফোকাস শিডিউল ও টপ প্রায়োরিটি সাজিয়ে দাও",
    },
    {
      label: "Monthly Budget",
      badge: "Money",
      layoutId: "budget_tracker",
      prompt:
        "budget_tracker টেমপ্লেট ব্যবহার করে মাসিক আয়-ব্যয়, বিল ও সেভিংস টার্গেট হিসাব করে সাজাও",
    },
    {
      label: "Kanban Board",
      badge: "Sprint",
      layoutId: "kanban_board",
      prompt:
        "kanban_board টেমপ্লেটে To Do, In Progress ও Done কলামসহ একটি প্রজেক্ট স্প্রিন্ট বোর্ড পূরণ করো",
    },
    {
      label: "Formula Sheet",
      badge: "Math",
      layoutId: "formula_sheet",
      prompt:
        "formula_sheet টেমপ্লেটে সমীকরণ, রাশির একক ও ১টি সমাধান করা উদাহরণ সাজিয়ে দাও",
    },
    {
      label: "Mind Map",
      badge: "Map",
      layoutId: "mind_map",
      prompt:
        "mind_map টেমপ্লেট ব্যবহার করে মূল ধারণা ও ৪টি শাখাসহ Concept Mind Map পূরণ করে দাও",
    },
    {
      label: "Bug / API Spec",
      badge: "Dev",
      layoutId: "api_spec",
      prompt:
        "api_spec টেমপ্লেট ব্যবহার করে Endpoint প্যারামিটার, JSON Request/Response ও Error কোড সাজিয়ে দাও",
    },
  ];
}

export function getContextualSuggestions(
  elements: CanvasElement[],
  options: ContextualSuggestionOptions = {},
): SuggestionChip[] {
  const { notebookTitle, mode = "write", hasDocuments = false } = options;
  const corpus = extractTopicCorpus(elements, notebookTitle);
  const subject = extractFocusSubject(elements, notebookTitle);
  const topicRef = subject ? `“${subject}”` : "এই টপিকের";

  const hasCode =
    elements.some((e) => e.type === "code") ||
    /\b(code|api|bug|react|next|ts|js|python|sql|function|server)\b/.test(corpus);
  const hasEquation =
    elements.some((e) => e.type === "equation") ||
    /(physics|math|chem|গণিত|পদার্থ|রসায়ন|সূত্র|সমীকরণ|বল|বেগ|ত্বরণ|formula|equation)/.test(
      corpus,
    );
  const isTeacherContext =
    /(lesson|rubric|homework|assignment|class|teacher|শিক্ষক|পাঠ|শ্রেণি|অ্যাসাইনমেন্ট)/.test(
      corpus,
    );
  const isBusinessContext =
    /(ads|facebook|campaign|marketing|client|proposal|invoice|quote|budget|sales|landing|business|মার্কেটিং|বিজ্ঞাপন|ক্লায়েন্ট|বাজেট|ইনভয়েস)/.test(
      corpus,
    );
  const isPlanningContext =
    /(plan|sprint|kanban|weekly|routine|goal|okr|meeting|প্রজেক্ট|রুটিন|পরিকল্পনা)/.test(
      corpus,
    );
  const isCareerOrAppContext =
    /(cv|resume|biodata|bio-data|cover letter|application|leave|noc|experience|offer|appointment|marriage|bank|nid|আবেদন|ছুটি|জীবনবৃত্তান্ত|বায়োডাটা|বিবাহ|বরাবর|অধ্যক্ষ|সনদ|এনওসি|নিয়োগ|ব্যাংক)/.test(
      corpus,
    );
  const isOfficeContext =
    /(cash memo|voucher|payslip|salary|conveyance|ta\/da|quotation|tender|purchase order|po\b|rent|agreement|notice|circular|attendance|handover|সিল|মেমো|ভাউচার|বেতন|যাতায়াত|কনভেয়েন্স|দরপত্র|ক্রয়াদেশ|চুক্তি|নোটিশ|হাজিরা|শিফট)/.test(
      corpus,
    );
  const hasPlaceholders = /\[[^\]\n]{2,40}\]/.test(corpus);
  const hasText = elements.some(
    (e) =>
      (e.content.kind === "text" || e.content.kind === "sticky") &&
      e.content.text.trim().length > 0,
  );

  const chips: SuggestionChip[] = [];

  if (hasPlaceholders) {
    chips.push({
      label: "Fill [Placeholders]",
      badge: "AI Fill",
      prompt:
        "এই পেজের টেমপ্লেটে থাকা [...] অংশগুলো আমার প্রোফাইল ও প্রাসঙ্গিক প্রফেশনাল তথ্য দিয়ে update_element ব্যবহার করে সাথে সাথে পূরণ করে দাও (আসল লেআউট অপরিবর্তিত রাখো)",
    });
  }

  if (isCareerOrAppContext) {
    chips.push({
      label: "Bangla Formal App",
      badge: "আবেদন",
      prompt: `${topicRef} ওপর bangla_application টেমপ্লেট ব্যবহার করে পূর্ণাঙ্গ বাংলা আবেদনপত্র লিখে দাও`,
    });
    chips.push({
      label: "Update / Polish CV",
      badge: "Career",
      prompt:
        "বর্তমান CV/বায়োডাটা প্রফেশনাল ভাষায় আরও শক্তিশালী করে update_element দিয়ে আপডেট করো",
    });
  }

  if (isOfficeContext) {
    chips.push({
      label: "Fill Cash Memo (৳)",
      badge: "Office",
      prompt: "cash_memo_voucher টেমপ্লেটে সঠিক আইটেম ও মোট টাকা (৳) হিসাব করে পূরণ করে দাও",
    });
    chips.push({
      label: "Office Circular",
      badge: "নোটিশ",
      prompt: "office_notice_circular টেমপ্লেটে আনুষ্ঠানিক অফিস নোটিশ সাজিয়ে দাও",
    });
  }

  if (hasDocuments) {
    chips.push({
      label: "PDF → Cornell Notes",
      badge: "PDF",
      prompt: "সংযুক্ত PDF থেকে মূল পয়েন্ট ও পেজ নম্বরসহ cornell_notes টেমপ্লেট পূরণ করে দাও",
    });
    chips.push({
      label: "PDF → CQ/MCQ Sheet",
      badge: "PDF",
      prompt: "সংযুক্ত PDF থেকে পেজ নম্বরসহ cq_mcq_sheet টেমপ্লেট পূরণ করে দাও",
    });
  }

  if (mode === "browser") {
    chips.push({
      label: "Research + Fill Notes",
      badge: "Web",
      prompt: subject
        ? `${subject} সম্পর্কে নির্ভরযোগ্য তথ্য ওয়েব থেকে রিসার্চ করে পরিষ্কার টেমপ্লেট ও টেবিলসহ পেজে সাজিয়ে দাও`
        : "এই বিষয়ের ওপর নির্ভরযোগ্য তথ্য ওয়েব থেকে খুঁজে পরিষ্কার টেবিল ও নোট আকারে পেজে লেখো",
    });
  }

  if (isBusinessContext) {
    chips.push({
      label: "Fill Ads Campaign",
      badge: "Ads",
      prompt: `${topicRef} জন্য campaign_planner টেমপ্লেটে অডিয়েন্স, অ্যাড কপি, বাজেট ও ল্যান্ডিং চেকলিস্ট পূরণ করো`,
    });
    chips.push({
      label: "Client Proposal",
      badge: "Brief",
      prompt: `${topicRef} ওপর project_brief টেমপ্লেট ব্যবহার করে ক্লায়েন্ট প্রপোজাল ও টাইমলাইন তৈরি করো`,
    });
  }

  if (hasText || elements.length > 0) {
    chips.push({
      label: "Summarize → Cornell",
      badge: "AI",
      prompt: `${topicRef} নোটগুলো সংক্ষেপে cornell_notes টেমপ্লেটে সাজিয়ে দাও`,
    });
    chips.push({
      label: "Make CQ/MCQ",
      badge: "Exam",
      prompt: `${topicRef} ওপর ভিত্তি করে cq_mcq_sheet টেমপ্লেটে ৪টি MCQ ও সৃজনশীল প্রশ্ন পূরণ করো`,
    });
  }

  if (hasEquation) {
    chips.push({
      label: "Formula Sheet",
      badge: "Math",
      prompt: `${topicRef} প্রয়োজনীয় সূত্র ও গাণিতিক উদাহরণসহ formula_sheet টেমপ্লেট তৈরি করো`,
    });
    chips.push({
      label: "Solve Step-by-Step",
      badge: "Math",
      prompt: `${topicRef} গাণিতিক সমস্যা ও সমীকরণ ধাপে ধাপে বাংলায় সমাধান করে দাও`,
    });
  }

  if (hasCode || isPlanningContext) {
    chips.push({
      label: "System Design A–Z",
      badge: "System A-Z",
      layoutId: "system_architecture_blueprint",
      prompt: `${topicRef} জন্য system_architecture_blueprint টেমপ্লেটে ডায়াগ্রাম, ডেটা মডেল, ফিচার ও AI স্টার্টার স্পেক সাজিয়ে দাও`,
    });
  }

  if (hasCode) {
    chips.push({
      label: "Bug Root-Cause",
      badge: "Debug",
      prompt: `${topicRef} জন্য bug_report টেমপ্লেটে কারণ ও সমাধানের ধাপ সাজিয়ে দাও`,
    });
    chips.push({
      label: "System / API Spec",
      badge: "Dev",
      prompt: `${topicRef} জন্য tech_architecture বা api_spec টেমপ্লেট পূরণ করে দাও`,
    });
  }

  if (isTeacherContext) {
    chips.push({
      label: "Lesson Plan",
      badge: "Teacher",
      prompt: `${topicRef} ওপর ৪৫ মিনিটের lesson_plan টেমপ্লেট পূরণ করে দাও`,
    });
    chips.push({
      label: "Grading Rubric",
      badge: "Teacher",
      prompt: `${topicRef} জন্য grading_rubric মূল্যায়ন ছক পূরণ করে দাও`,
    });
  }

  if (isPlanningContext) {
    chips.push({
      label: "Kanban / Sprint",
      badge: "Plan",
      prompt: `${topicRef} ওপর kanban_board টেমপ্লেটে To Do, In Progress, Done সাজিয়ে দাও`,
    });
  }

  chips.push({
    label: "Draw Mind Map",
    badge: "Map",
    prompt: `${topicRef} মূল ধারণা ও শাখাসমূহ নিয়ে mind_map ডায়াগ্রাম টেমপ্লেট পূরণ করে দাও`,
  });

  // Always fill up to 8 versatile starters across templates
  const defaults = getLayoutTemplateSuggestions();
  const seen = new Set(chips.map((c) => c.label));
  for (const fallback of defaults) {
    if (chips.length >= 8) break;
    if (!seen.has(fallback.label)) {
      chips.push(fallback);
      seen.add(fallback.label);
    }
  }

  return chips.slice(0, 8);
}

import type { CanvasElement } from "@/store/use-notebook-doc";

export function buildPageSummary(elements: CanvasElement[]): string {
  if (elements.length === 0) return "The current page is empty.";

  const lines: string[] = [];
  for (const el of elements) {
    if (el.content.kind === "text" || el.content.kind === "sticky") {
      if (el.content.text.trim()) {
        lines.push(`[${el.type}] ${el.content.text.slice(0, 220)}`);
      }
    } else if (el.content.kind === "code") {
      lines.push(`[code:${el.content.language}] ${el.content.code.slice(0, 180)}`);
    } else if (el.content.kind === "equation") {
      lines.push(`[equation] ${el.content.latex}`);
    } else if (el.content.kind === "list") {
      lines.push(
        `[list:${el.content.variant}] ${el.content.items.map((i) => i.text).join("; ").slice(0, 200)}`,
      );
    } else if (el.content.kind === "table") {
      lines.push(`[table] ${el.content.rows.map((r) => r.join(" | ")).join(" / ").slice(0, 200)}`);
    } else if (el.content.kind === "diagram") {
      lines.push(
        `[diagram:${el.content.title ?? "Flow"}] ${el.content.nodes.map((n) => n.label).join(" -> ")}`,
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
      label: "Cornell Notes",
      badge: "Study",
      layoutId: "cornell_notes",
      prompt: "এই টপিকের ওপর একটি Cornell Study Notes লেআউট তৈরি করে দাও (Cues, Main Notes ও Summary সহ)",
    },
    {
      label: "CQ & MCQ Sheet",
      badge: "Exam",
      layoutId: "cq_mcq_sheet",
      prompt: "এই অধ্যায়ের ওপর উদ্দীপক, ক-ঘ সৃজনশীল প্রশ্ন ও ৩টি MCQ সহ একটি প্র্যাকটিস শিট তৈরি করো",
    },
    {
      label: "Formula Sheet",
      badge: "Math",
      layoutId: "formula_sheet",
      prompt: "প্রয়োজনীয় সূত্র (Equation) এবং প্রতীকের অর্থ ও এককসহ একটি Formula Sheet সাজিয়ে দাও",
    },
    {
      label: "Lesson Plan",
      badge: "Teacher",
      layoutId: "lesson_plan",
      prompt: "শিক্ষকদের জন্য ৪৫ মিনিটের একটি পূর্ণাঙ্গ পাঠ পরিকল্পনা (Lesson Plan) তৈরি করে দাও",
    },
    {
      label: "Kanban Board",
      badge: "Plan",
      layoutId: "kanban_board",
      prompt: "To Do, In Progress ও Done কলামসহ একটি Kanban Project Board তৈরি করো",
    },
    {
      label: "Mind Map",
      badge: "Map",
      layoutId: "mind_map",
      prompt: "মূল ধারণা ও শাখাসমূহ দেখিয়ে একটি Concept Mind Map ডায়াগ্রাম এঁকে দাও",
    },
    {
      label: "SWOT 2×2",
      badge: "Analysis",
      layoutId: "swot_grid",
      prompt: "Strengths, Weaknesses, Opportunities ও Threats নিয়ে একটি SWOT বিশ্লেষণ সাজাও",
    },
    {
      label: "Bug / API Spec",
      badge: "Dev",
      layoutId: "api_spec",
      prompt: "একটি পরিষ্কার API Endpoint Specification (Parameters table ও JSON response সহ) তৈরি করো",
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

  const hasCode = elements.some((e) => e.type === "code") || /\b(code|api|bug|react|next|ts|js|python|sql|function|server)\b/.test(corpus);
  const hasEquation =
    elements.some((e) => e.type === "equation") ||
    /(physics|math|chem|গণিত|পদার্থ|রসায়ন|সূত্র|সমীকরণ|বল|বেগ|ত্বরণ|formula|equation)/.test(corpus);
  const isTeacherContext = /(lesson|rubric|homework|assignment|class|teacher|শিক্ষক|পাঠ|শ্রেণি|অ্যাসাইনমেন্ট)/.test(
    corpus,
  );
  const isPlanningContext = /(plan|sprint|kanban|weekly|routine|goal|okr|meeting|প্রজেক্ট|রুটিন|পরিকল্পনা)/.test(
    corpus,
  );
  const hasText = elements.some(
    (e) =>
      (e.content.kind === "text" || e.content.kind === "sticky") &&
      e.content.text.trim().length > 0,
  );

  const chips: SuggestionChip[] = [];

  if (hasDocuments) {
    chips.push({
      label: "Summarize PDF",
      badge: "PDF",
      prompt: "সংযুক্ত PDF-এর মূল পয়েন্টগুলো পেজ নম্বরসহ Cornell Notes আকারে সাজিয়ে দাও",
    });
    chips.push({
      label: "PDF → CQ/MCQ",
      badge: "PDF",
      prompt: "সংযুক্ত PDF থেকে ৩টি MCQ ও ১টি সৃজনশীল প্রশ্ন তৈরি করো (পেজ নম্বরসহ)",
    });
  }

  if (mode === "browser") {
    chips.push({
      label: "Research Topic",
      badge: "Web",
      prompt: subject
        ? `${subject} সম্পর্কে সর্বশেষ তথ্য ও মূল পয়েন্টগুলো ওয়েব থেকে খুঁজে নোটবুকে সাজিয়ে দাও`
        : "এই বিষয়ের ওপর নির্ভরযোগ্য তথ্য ওয়েব থেকে খুঁজে সংক্ষেপে নোটবুকে লেখো",
    });
  }

  if (hasText || elements.length > 0) {
    chips.push({
      label: "Summarize Page",
      badge: "AI",
      prompt: `${topicRef} নোটগুলো সংক্ষেপে Cornell Summary আকারে সাজিয়ে দাও`,
    });
    chips.push({
      label: "Make CQ/MCQ",
      badge: "Exam",
      prompt: `${topicRef} ওপর ভিত্তি করে ৩টি MCQ ও ১টি সৃজনশীল (CQ) প্রশ্ন তৈরি করো`,
    });
  }

  if (hasEquation) {
    chips.push({
      label: "Formula Sheet",
      badge: "Math",
      prompt: `${topicRef} প্রয়োজনীয় সূত্র ও গাণিতিক উদাহরণসহ একটি Formula Sheet তৈরি করো`,
    });
    chips.push({
      label: "Solve Step-by-Step",
      badge: "Math",
      prompt: `${topicRef} গাণিতিক সমস্যা ও সমীকরণ ধাপে ধাপে বাংলায় সমাধান করে দাও`,
    });
  }

  if (hasCode) {
    chips.push({
      label: "Explain Code",
      badge: "Dev",
      prompt: `${topicRef} কোড ও আর্কিটেকচার সহজ বাংলা ও ইংরেজিতে ধাপে ধাপে বুঝিয়ে দাও`,
    });
    chips.push({
      label: "System / API Spec",
      badge: "Dev",
      prompt: `${topicRef} জন্য একটি System Architecture Diagram ও API Spec তৈরি করো`,
    });
  }

  if (isTeacherContext) {
    chips.push({
      label: "Lesson Plan",
      badge: "Teacher",
      prompt: `${topicRef} ওপর ৪৫ মিনিটের একটি পূর্ণাঙ্গ Lesson Plan তৈরি করো`,
    });
    chips.push({
      label: "Grading Rubric",
      badge: "Teacher",
      prompt: `${topicRef} জন্য একটি মূল্যায়ন ছক (Grading Rubric) তৈরি করো`,
    });
  }

  if (isPlanningContext) {
    chips.push({
      label: "Kanban / Action Plan",
      badge: "Plan",
      prompt: `${topicRef} ওপর To Do, In Progress, Done কলামসহ একটি অ্যাকশন প্ল্যান সাজাও`,
    });
  }

  chips.push({
    label: "Draw Mind Map",
    badge: "Map",
    prompt: `${topicRef} মূল ধারণা ও শাখাসমূহ নিয়ে একটি Mind Map ডায়াগ্রাম এঁকে দাও`,
  });

  // Always fill up with versatile layout-template suggestions if fewer than 6
  const defaults = getLayoutTemplateSuggestions();
  const seen = new Set(chips.map((c) => c.label));
  for (const fallback of defaults) {
    if (chips.length >= 6) break;
    if (!seen.has(fallback.label)) {
      chips.push(fallback);
      seen.add(fallback.label);
    }
  }

  return chips.slice(0, 6);
}

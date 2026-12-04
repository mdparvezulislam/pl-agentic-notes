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
}

export function getContextualSuggestions(elements: CanvasElement[]): SuggestionChip[] {
  const hasCode = elements.some((e) => e.type === "code");
  const hasEquation = elements.some((e) => e.type === "equation");
  const hasText = elements.some(
    (e) =>
      (e.content.kind === "text" || e.content.kind === "sticky") &&
      e.content.text.trim().length > 0,
  );

  if (elements.length === 0) {
    return [
      { label: "Study Outline", prompt: "একটি স্টাডি নোট আউটলাইন তৈরি করে দাও" },
      { label: "Draw Diagram", prompt: "সালোকসংশ্লেষণ প্রক্রিয়া সহজ বাংলায় চিত্রসহ বুঝিয়ে দাও" },
      { label: "Project Plan", prompt: "Create a 4-step SaaS MVP project plan with a checklist" },
    ];
  }

  const chips: SuggestionChip[] = [];
  if (hasText) {
    chips.push({
      label: "Summarize",
      prompt: "এই পেজের নোটগুলো সংক্ষেপে বুলেট পয়েন্টে সাজিয়ে দাও",
    });
    chips.push({
      label: "Make CQ/MCQ",
      prompt: "এই পেজের টপিকের ওপর ভিত্তি করে ৩টি MCQ ও ১টি সৃজনশীল প্রশ্ন তৈরি করো",
    });
  }
  if (hasCode) {
    chips.push({
      label: "Explain Code",
      prompt: "Explain the code on this page step-by-step in simple Bangla & English",
    });
  }
  if (hasEquation) {
    chips.push({
      label: "Solve Math",
      prompt: "এই পেজের সমীকরণটি ধাপে ধাপে সমাধান করে বুঝিয়ে দাও",
    });
  }
  chips.push({
    label: "Draw Diagram",
    prompt: "এই পেজের মূল ধারণাটি নিয়ে একটি ফ্লোচার্ট ডায়াগ্রাম এঁকে দাও",
  });

  return chips.slice(0, 4);
}

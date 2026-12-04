export type NotebookCategory = "study" | "project" | "idea" | "personal";

export interface CoverPreset {
  id: string;
  name: string;
  gradient: string;
  accent: string;
}

export const COVER_PRESETS: CoverPreset[] = [
  { id: "marigold", name: "Marigold Paper", gradient: "linear-gradient(135deg, #D98324 0%, #9E540F 100%)", accent: "#FBEBD6" },
  { id: "forest", name: "Sylhet Tea", gradient: "linear-gradient(135deg, #0F766E 0%, #094D47 100%)", accent: "#E3F2EF" },
  { id: "indigo", name: "Night Ink", gradient: "linear-gradient(135deg, #2B3A67 0%, #161F3B 100%)", accent: "#DBEAFE" },
  { id: "terracotta", name: "Terracotta", gradient: "linear-gradient(135deg, #C05621 0%, #7B341E 100%)", accent: "#FEEBC8" },
  { id: "plum", name: "Jamun", gradient: "linear-gradient(135deg, #6B21A8 0%, #3B0764 100%)", accent: "#F3E8FF" },
  { id: "slate", name: "Monsoon Slate", gradient: "linear-gradient(135deg, #334155 0%, #0F172A 100%)", accent: "#E2E8F0" },
  { id: "sage", name: "Padma Sage", gradient: "linear-gradient(135deg, #3F6212 0%, #1A2E05 100%)", accent: "#ECFCCB" },
  { id: "crimson", name: "Krishnochura", gradient: "linear-gradient(135deg, #B91C1C 0%, #7F1D1D 100%)", accent: "#FEE2E2" },
  { id: "ochre", name: "Warm Ochre", gradient: "linear-gradient(135deg, #B45309 0%, #78350F 100%)", accent: "#FEF3C7" },
  { id: "ocean", name: "Bay Teal", gradient: "linear-gradient(135deg, #0369A1 0%, #0C4A6E 100%)", accent: "#E0F2FE" },
  { id: "rose", name: "Shapla Rose", gradient: "linear-gradient(135deg, #BE185D 0%, #831843 100%)", accent: "#FCE7F3" },
  { id: "espresso", name: "Espresso", gradient: "linear-gradient(135deg, #4A3728 0%, #1B140E 100%)", accent: "#F3ECDD" },
  { id: "sunlit", name: "Sunlit Cream", gradient: "linear-gradient(135deg, #EAB308 0%, #A16207 100%)", accent: "#FEF9C3" },
  { id: "cobalt", name: "Cobalt Study", gradient: "linear-gradient(135deg, #1D4ED8 0%, #1E3A8A 100%)", accent: "#DBEAFE" },
  { id: "mint", name: "Mint Leaf", gradient: "linear-gradient(135deg, #059669 0%, #064E3B 100%)", accent: "#D1FAE5" },
  { id: "charcoal", name: "Graphite", gradient: "linear-gradient(135deg, #3F3F46 0%, #18181B 100%)", accent: "#F4F4F5" },
];

export type TemplateCategory = "Basic" | "Planners" | "Creators" | "Learning" | "Developers";

export interface PageTemplateDef {
  id: string;
  name: string;
  nameBn: string;
  category: TemplateCategory;
  pattern: "blank" | "lined" | "grid" | "dotted" | "cornell" | "planner" | "cq" | "kanban";
  paperTint: string;
}

export const PAGE_TEMPLATES: PageTemplateDef[] = [
  { id: "blank", name: "Blank", nameBn: "সাদা কাগজ", category: "Basic", pattern: "blank", paperTint: "#FFFFFF" },
  { id: "lined", name: "Lined", nameBn: "রুল করা পেজ", category: "Basic", pattern: "lined", paperTint: "#FFFDF8" },
  { id: "grid", name: "Grid", nameBn: "গ্রিড / গ্রাফ", category: "Basic", pattern: "grid", paperTint: "#FFFFFF" },
  { id: "dotted", name: "Dotted", nameBn: "ডটেড পেজ", category: "Basic", pattern: "dotted", paperTint: "#FFFDF8" },

  { id: "daily", name: "Daily Planner", nameBn: "দৈনিক রুটিন", category: "Planners", pattern: "planner", paperTint: "#FFFBF2" },
  { id: "weekly", name: "Weekly Planner", nameBn: "সাপ্তাহিক প্ল্যানার", category: "Planners", pattern: "planner", paperTint: "#F9FBFF" },
  { id: "monthly", name: "Monthly Overview", nameBn: "মাসিক প্ল্যান", category: "Planners", pattern: "grid", paperTint: "#FFFDF8" },

  { id: "content_plan", name: "Content Planning", nameBn: "কনটেন্ট প্ল্যান", category: "Creators", pattern: "kanban", paperTint: "#FFF9F5" },
  { id: "brainstorming", name: "Brainstorming", nameBn: "আইডিয়া ম্যাপ", category: "Creators", pattern: "dotted", paperTint: "#F8FCFA" },
  { id: "idea_journal", name: "Idea Journal", nameBn: "আইডিয়া জার্নাল", category: "Creators", pattern: "lined", paperTint: "#FFFDF5" },

  { id: "study_notes", name: "Study Notes", nameBn: "লেকচার নোটস", category: "Learning", pattern: "lined", paperTint: "#FFFDF8" },
  { id: "cornell", name: "Cornell Notes", nameBn: "কর্নেল নোটস", category: "Learning", pattern: "cornell", paperTint: "#FFFFFF" },
  { id: "cq_sheet", name: "CQ & MCQ Sheet", nameBn: "সৃজনশীল ও MCQ", category: "Learning", pattern: "cq", paperTint: "#FFFDF8" },
  { id: "research", name: "Research Summary", nameBn: "রিসার্চ নোট", category: "Learning", pattern: "cornell", paperTint: "#F8FAFC" },

  { id: "project_planner", name: "Project Planner", nameBn: "প্রজেক্ট রোডম্যাপ", category: "Developers", pattern: "kanban", paperTint: "#F9FAFB" },
  { id: "tech_notes", name: "Technical Notes", nameBn: "টেকনিক্যাল ডক", category: "Developers", pattern: "grid", paperTint: "#F8FAFC" },
];

export const TEMPLATE_CATEGORIES: TemplateCategory[] = [
  "Basic",
  "Planners",
  "Creators",
  "Learning",
  "Developers",
];

import type { ThemeId } from "@/lib/ai/presentation/types";

export interface DeckTheme {
  id: ThemeId;
  name: string;
  nameBn: string;
  bg: string;
  surface: string;
  text: string;
  muted: string;
  primary: string;
  accent: string;
  border: string;
  chartPalette: string[];
  headingFont: string;
  bodyFont: string;
}

export const DECK_THEMES: Record<ThemeId, DeckTheme> = {
  corporate_clean: {
    id: "corporate_clean",
    name: "Corporate Clean",
    nameBn: "কর্পোরেট ক্লিন",
    bg: "#FFFFFF",
    surface: "#F8FAFC",
    text: "#0F172A",
    muted: "#475569",
    primary: "#1E3A8A",
    accent: "#0D9488",
    border: "#CBD5E1",
    chartPalette: ["#1E3A8A", "#0D9488", "#3B82F6", "#64748B", "#F59E0B"],
    headingFont: "Inter",
    bodyFont: "Inter",
  },
  startup_pitch: {
    id: "startup_pitch",
    name: "Startup Pitch",
    nameBn: "স্টার্টআপ পিচ (ডার্ক)",
    bg: "#0F172A",
    surface: "#1E293B",
    text: "#F8FAFC",
    muted: "#CBD5E1",
    primary: "#38BDF8",
    accent: "#818CF8",
    border: "#334155",
    chartPalette: ["#38BDF8", "#818CF8", "#34D399", "#FBBF24", "#F472B6"],
    headingFont: "Plus Jakarta Sans",
    bodyFont: "Inter",
  },
  consulting_scqa: {
    id: "consulting_scqa",
    name: "Consulting SCQA",
    nameBn: "কনসাল্টিং (SCQA)",
    bg: "#FFFDF9",
    surface: "#F5F2EB",
    text: "#1C1917",
    muted: "#57534E",
    primary: "#0F766E",
    accent: "#B45309",
    border: "#D6D3CD",
    chartPalette: ["#0F766E", "#B45309", "#1D4ED8", "#57534E", "#059669"],
    headingFont: "Georgia",
    bodyFont: "Inter",
  },
  data_report: {
    id: "data_report",
    name: "Data Report",
    nameBn: "ডেটা ও চার্ট রিপোর্ট",
    bg: "#FFFFFF",
    surface: "#F1F5F9",
    text: "#111827",
    muted: "#4B5563",
    primary: "#1D4ED8",
    accent: "#0284C7",
    border: "#E2E8F0",
    chartPalette: ["#1D4ED8", "#0284C7", "#10B981", "#F59E0B", "#EF4444"],
    headingFont: "Inter",
    bodyFont: "Inter",
  },
  minimal_editorial: {
    id: "minimal_editorial",
    name: "Minimal Editorial",
    nameBn: "মিনিমাল এডিটোরিয়াল",
    bg: "#FAF7F2",
    surface: "#F3EDE2",
    text: "#1B1712",
    muted: "#5C544B",
    primary: "#9A3412",
    accent: "#0F766E",
    border: "#DDD5C7",
    chartPalette: ["#9A3412", "#0F766E", "#B45309", "#5C544B", "#1D4ED8"],
    headingFont: "Georgia",
    bodyFont: "Inter",
  },
  bangla_editorial: {
    id: "bangla_editorial",
    name: "Bangla Editorial",
    nameBn: "বাংলা এডিটোরিয়াল",
    bg: "#FFFDF8",
    surface: "#F4EFE6",
    text: "#1B1712",
    muted: "#57534E",
    primary: "#0F766E",
    accent: "#D97706",
    border: "#E2D9C8",
    chartPalette: ["#0F766E", "#D97706", "#1D4ED8", "#B91C1C", "#475569"],
    headingFont: "Noto Sans Bengali",
    bodyFont: "Noto Sans Bengali",
  },
};

export function getDeckTheme(themeId: string | undefined): DeckTheme {
  if (themeId && themeId in DECK_THEMES) {
    return DECK_THEMES[themeId as ThemeId];
  }
  return DECK_THEMES.corporate_clean;
}

export function resolveThemeId(hint: string | undefined, language: "bn" | "en"): ThemeId {
  const lower = (hint ?? "").toLowerCase();
  if (lower.includes("startup") || lower.includes("pitch") || lower.includes("dark")) {
    return "startup_pitch";
  }
  if (lower.includes("consult") || lower.includes("scqa")) {
    return "consulting_scqa";
  }
  if (lower.includes("data") || lower.includes("report")) {
    return "data_report";
  }
  if (lower.includes("minimal") || lower.includes("editorial")) {
    return language === "bn" ? "bangla_editorial" : "minimal_editorial";
  }
  if (lower.includes("bangla")) {
    return "bangla_editorial";
  }
  return language === "bn" ? "bangla_editorial" : "corporate_clean";
}

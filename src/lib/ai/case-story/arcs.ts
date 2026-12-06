import type { ArcType, StoryScope, StoryType } from "@/lib/ai/case-story/types";

export interface ArcDefinition {
  arcType: ArcType;
  labelEn: string;
  labelBn: string;
  whenToUse: string;
  beats: string[];
  toneGuidance: string;
}

export const ARC_LIBRARY: Record<ArcType, ArcDefinition> = {
  heros_journey: {
    arcType: "heros_journey",
    labelEn: "Success / Hero's Journey (Condensed)",
    labelBn: "সাফল্যের যাত্রা (হিরো'স জার্নি)",
    whenToUse: "Success story with a clear catalyst, struggle, breakthrough, and consolidation.",
    beats: [
      "Starting Point / Ordinary World",
      "Catalyst / Call to Action",
      "Build & Struggle / Trials",
      "Critical Moment / Ordeal",
      "Breakthrough & Consolidation",
    ],
    toneGuidance:
      "Grounded, not triumphalist. Include sacrifices, trade-offs, and unintended costs if present in input.",
  },
  tragic_failure: {
    arcType: "tragic_failure",
    labelEn: "Failure / Tragic Arc",
    labelBn: "ব্যর্থতার আখ্যান",
    whenToUse: "Failure story tracing ambition, warning signs, pivotal choice, collapse, and aftermath.",
    beats: [
      "Ambition & Setup",
      "Early Warning Signals",
      "The Pivotal Choice",
      "Collapse & Accounting",
      "Aftermath",
    ],
    toneGuidance:
      "Do NOT moralize or preach. Present failure as a clear sequence of causes, choices, and consequences.",
  },
  recovery: {
    arcType: "recovery",
    labelEn: "Recovery / Comeback Arc",
    labelBn: "ব্যর্থতা থেকে ঘুরে দাঁড়ানোর গল্প",
    whenToUse: "Failure or severe setback followed by reckoning, reassessment, rebuilding, and new normal.",
    beats: [
      "Pre-Setback State",
      "The Fall & Bottom",
      "Reassessment",
      "Rebuilding",
      "New Equilibrium",
    ],
    toneGuidance:
      "Highlight what specifically changed in thinking, support, and concrete actions during rebuilding.",
  },
  todorovian_5_stage: {
    arcType: "todorovian_5_stage",
    labelEn: "Todorovian 5-Stage Life Arc",
    labelBn: "পূর্ণাঙ্গ জীবন-ট্র্যাজেক্টরি (৫ ধাপ)",
    whenToUse: "Full-life or mixed trajectory accounts with multiple shifts.",
    beats: [
      "Initial Equilibrium",
      "Disruption / Rupture",
      "Recognition & Struggle",
      "Attempted Repair / Turning Point",
      "New Equilibrium",
    ],
    toneGuidance:
      "Preserve chronological clarity and trace how each equilibrium shift emerged from real constraints.",
  },
  case_study: {
    arcType: "case_study",
    labelEn: "Bounded Case-Study Arc",
    labelBn: "নির্দিষ্ট প্রকল্প / ঘটনার কেস স্টাডি",
    whenToUse: "Bounded professional, project, or single turning-point case.",
    beats: [
      "Situation",
      "Complication",
      "Critical Choice",
      "Evidence & Execution",
      "Consequence & Reflection",
    ],
    toneGuidance:
      "Crisp, analytical, evidence-first; keep every claim anchored to stated facts.",
  },
};

/**
 * Deterministic arc selector matching the Case Story specification.
 * Intake detects storyType and scope; this maps them to the right arc template.
 */
export function selectArcForStory(storyType: StoryType, scope: StoryScope): ArcType {
  if (scope === "bounded_case" || scope === "single_turning_point") {
    if (storyType === "failure") return "tragic_failure";
    if (storyType === "recovery") return "recovery";
    return "case_study";
  }

  switch (storyType) {
    case "success":
      return "heros_journey";
    case "failure":
      return "tragic_failure";
    case "recovery":
      return "recovery";
    case "mixed":
    default:
      return "todorovian_5_stage";
  }
}

export function getArcDefinition(arcType: ArcType): ArcDefinition {
  return ARC_LIBRARY[arcType];
}

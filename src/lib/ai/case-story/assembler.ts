import type { LayoutSlotValues } from "@/lib/notebooks/insert-layouts";
import { getArcDefinition } from "@/lib/ai/case-story/arcs";
import type {
  ArcType,
  StoryBrief,
  StoryGap,
  WrittenScene,
} from "@/lib/ai/case-story/types";

/**
 * Normalizes raw voice transcripts or pasted text into clean, segmented blocks
 * without losing timestamps, speaker labels, or Bangla/English punctuation.
 */
export function normalizeTranscript(rawText: string): string {
  return rawText
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .trim();
}

export function detectPrimaryLanguage(text: string): "bn" | "en" {
  const bnMatches = text.match(/[\u0980-\u09FF]/g)?.length ?? 0;
  const enMatches = text.match(/[A-Za-z]/g)?.length ?? 0;
  return bnMatches >= Math.max(12, Math.floor(enMatches * 0.25)) ? "bn" : "en";
}

export interface AssembleInput {
  brief: StoryBrief;
  arcType: ArcType;
  storyMap: string;
  scenes: WrittenScene[];
  lessons: string[];
  gaps: StoryGap[];
}

/**
 * Assembles the final Markdown deliverable following Section 7 of the Case Story spec.
 */
export function assembleCaseStoryMarkdown(input: AssembleInput): string {
  const { brief, arcType, storyMap, scenes, lessons, gaps } = input;
  const arcDef = getArcDefinition(arcType);

  const allBridges = scenes.flatMap((scene) =>
    scene.narrativeBridges.map((bridge) => `Scene ${scene.sceneNumber}: ${bridge}`),
  );

  const sceneSections = scenes
    .map((scene) => `## ${scene.sceneNumber}. ${scene.title}\n${scene.prose.trim()}`)
    .join("\n\n");

  const resolvedLessons =
    lessons.length > 0
      ? lessons
      : scenes
          .slice(0, 3)
          .map((s) => `${s.choice} — ${s.consequence}`)
          .filter(Boolean);

  const lessonLines =
    resolvedLessons.length > 0
      ? resolvedLessons.map((item) => `- ${item}`).join("\n")
      : `- ${brief.claimedOutcome}`;

  const gapSummary =
    gaps.length > 0
      ? gaps.map((gap) => `${gap.phase}: ${gap.description}`).join("; ")
      : "None flagged — account is causally complete.";

  const bridgeSummary =
    allBridges.length > 0
      ? allBridges.join("; ")
      : "None — all transitions are directly supported by the input.";

  return [
    `# Case Story: ${brief.title}`,
    "",
    `**Protagonist:** ${brief.protagonist}`,
    `**Logline:** ${brief.logline}`,
    `**POV:** ${brief.pov}`,
    `**Arc type:** ${brief.storyType} (${arcDef.labelEn})`,
    `**Outcome classification:** ${brief.claimedOutcome}`,
    "",
    "## Story Map",
    storyMap.trim(),
    "",
    sceneSections,
    "",
    "## Lessons & Reflections",
    lessonLines,
    "",
    "## Source Notes",
    `- Gaps: ${gapSummary}`,
    `- Narrative bridges: ${bridgeSummary}`,
  ].join("\n");
}

/**
 * Maps the assembled Case Story onto the `case_story` A4 canvas template slots
 * so it renders cleanly on one A4 notebook page without overlap.
 */
export function buildCaseStorySlotValues(input: AssembleInput): LayoutSlotValues {
  const { brief, arcType, storyMap, scenes, lessons, gaps } = input;
  const arcDef = getArcDefinition(arcType);
  const isBn = brief.language === "bn";

  const midpoint = Math.ceil(scenes.length / 2);
  const earlyScenes = scenes.slice(0, midpoint);
  const lateScenes = scenes.slice(midpoint);

  const formatSceneDigest = (list: WrittenScene[], fallback: string): string => {
    if (list.length === 0) return fallback;
    const choiceLbl = isBn ? "সিদ্ধান্ত" : "Choice";
    const resultLbl = isBn ? "প্রমাণ ও ফলাফল" : "Evidence & Result";
    return list
      .map(
        (s) =>
          `${s.sceneNumber}. ${s.title}\n${s.prose.trim()}\n• ${choiceLbl}: ${s.choice}\n• ${resultLbl}: ${s.evidence} — ${s.consequence}`,
      )
      .join("\n\n");
  };

  const arcNodes = arcDef.beats.slice(0, 5).map((beat, idx) => ({
    id: `n${idx + 1}`,
    label: `${idx + 1}. ${beat}`,
  }));

  const allBridges = scenes.flatMap((s) => s.narrativeBridges);
  const gapsText =
    gaps.length > 0
      ? gaps.map((g) => `${g.phase}: ${g.description}`).join(" | ")
      : isBn
        ? "কোনো তথ্য-ঘাটতি পাওয়া যায়নি।"
        : "No major causal gaps flagged.";
  const bridgesText =
    allBridges.length > 0
      ? allBridges.slice(0, 4).join(" | ")
      : isBn
        ? "সব ঘটনা সরাসরি প্রদত্ত বিবরণ থেকে নেওয়া।"
        : "All transitions grounded directly in input.";

  const resolvedLessons =
    lessons.length > 0
      ? lessons
      : scenes
          .slice(0, 3)
          .map((s) => `${s.choice} — ${s.consequence}`)
          .filter(Boolean);

  return {
    heading: `Case Story: ${brief.title}`.slice(0, 155),
    texts: [
      `STORY BRIEF — ${brief.protagonist}\n• Logline: ${brief.logline}\n• POV: ${brief.pov}  |  Arc: ${brief.storyType} (${arcDef.labelEn})  |  Outcome: ${brief.claimedOutcome}`.slice(
        0,
        3900,
      ),
      `STORY MAP (START TO END)\n${storyMap.trim()}`.slice(0, 3900),
      `ACTS 1–2: ORIGIN, TENSION & EARLY CHOICES\n${formatSceneDigest(
        earlyScenes,
        "Initial context and early choices.",
      )}`.slice(0, 3900),
      `ACTS 3–4: TURNING POINT, OUTCOME & AFTERMATH\n${formatSceneDigest(
        lateScenes,
        "Turning point, outcome, and new equilibrium.",
      )}`.slice(0, 3900),
      `SOURCE NOTES — GAPS & NARRATIVE BRIDGES\n• Gaps: ${gapsText}\n• Narrative Bridges: ${bridgesText}`.slice(
        0,
        3900,
      ),
    ],
    diagrams: [
      {
        title: `${arcDef.labelEn} — Flow`,
        nodes: arcNodes,
      },
    ],
    lists: [
      {
        items: (
          resolvedLessons.length > 0
            ? resolvedLessons
            : [brief.claimedOutcome]
        )
          .slice(0, 8)
          .map((text) => ({ text: text.slice(0, 580) })),
      },
    ],
  };
}

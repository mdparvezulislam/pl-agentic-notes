import "server-only";
import { generateText, Output } from "ai";
import { z } from "zod";
import { getLanguageModel } from "@/lib/ai/provider";
import { getArcDefinition, selectArcForStory } from "@/lib/ai/case-story/arcs";
import {
  assembleCaseStoryMarkdown,
  detectPrimaryLanguage,
  normalizeTranscript,
} from "@/lib/ai/case-story/assembler";
import {
  CharacterContextSchema,
  ContinuityReviewSchema,
  ExtractedUnitSchema,
  SceneBeatSchema,
  StoryBriefSchema,
  StoryGapSchema,
  WrittenSceneSchema,
  type CaseStoryProgressEvent,
  type CaseStoryResult,
  type CaseStoryStage,
  type CharacterContext,
  type ContinuityReview,
  type ExtractedUnit,
  type SceneBeat,
  type StoryBrief,
  type StoryGap,
  type WrittenScene,
} from "@/lib/ai/case-story/types";

export interface RunCaseStoryOptions {
  rawInput: string;
  protagonistHint?: string;
  storyTypeHint?: string;
  povHint?: string;
  followUpAnswers?: string;
  onProgress?: (event: CaseStoryProgressEvent) => void | Promise<void>;
}

async function emitProgress(
  onProgress: RunCaseStoryOptions["onProgress"],
  stage: CaseStoryStage,
  messageBn: string,
  messageEn: string,
): Promise<void> {
  if (!onProgress) return;
  await onProgress({ stage, messageBn, messageEn });
}

async function callStructuredAgent<T>(params: {
  schema: z.ZodType<T>;
  system: string;
  prompt: string;
  tier?: "haiku" | "sonnet";
  maxOutputTokens?: number;
}): Promise<T> {
  const { model } = getLanguageModel(params.tier ?? "sonnet");
  const result = await generateText({
    model,
    system: params.system,
    prompt: params.prompt,
    output: Output.object({ schema: params.schema }),
    maxOutputTokens: params.maxOutputTokens ?? 2048,
  });
  return result.output;
}

const StructuringOutputSchema = z.object({
  units: z.array(ExtractedUnitSchema),
  lessons: z.array(z.string()).default([]),
});

const GapDetectorOutputSchema = z.object({
  gaps: z.array(StoryGapSchema).default([]),
});

const ArcPlannerOutputSchema = z.object({
  storyMap: z.string(),
  scenes: z.array(SceneBeatSchema),
});

const SceneWriterBatchSchema = z.object({
  scenes: z.array(WrittenSceneSchema),
});

/**
 * Coordinator-orchestrated multi-agent Case Story pipeline.
 * Converts any spoken or written life/case account (Bangla or English)
 * into a fact-grounded, end-to-end Case Story.
 */
export async function runCaseStoryPipeline(
  options: RunCaseStoryOptions,
): Promise<CaseStoryResult> {
  const { onProgress } = options;

  /* ── Stage 1: Ingress & Normalization ── */
  await emitProgress(
    onProgress,
    "ingress",
    "ভয়েস/টেক্সট ইনপুট পরিষ্কার ও সাজানো হচ্ছে…",
    "Normalizing voice/text account…",
  );
  const combinedRaw = [
    options.rawInput,
    options.followUpAnswers?.trim()
      ? `\n\n[Follow-up clarifications from speaker]\n${options.followUpAnswers.trim()}`
      : "",
  ]
    .filter(Boolean)
    .join("");
  const transcript = normalizeTranscript(combinedRaw);
  const primaryLang = detectPrimaryLanguage(transcript);
  const langInstruction =
    primaryLang === "bn"
      ? "Write all narrative text, titles, summaries, and reflections in natural, clear Bangla (বাংলা). Keep technical or proper nouns as-is."
      : "Write all narrative text, titles, summaries, and reflections in clear, grounded English.";

  const hintsBlock = [
    options.protagonistHint ? `Protagonist hint: ${options.protagonistHint}` : null,
    options.storyTypeHint ? `Story type hint: ${options.storyTypeHint}` : null,
    options.povHint ? `POV hint: ${options.povHint}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  /* ── Stage 2: Intake & POV Agent ── */
  await emitProgress(
    onProgress,
    "intake",
    "Intake Agent: দৃষ্টিকোণ (POV) ও গল্পের ধরন নির্ণয় করছে…",
    "Intake Agent: detecting POV, story type & scope…",
  );
  const brief: StoryBrief = await callStructuredAgent({
    schema: StoryBriefSchema,
    tier: "haiku",
    system: `You are the Intake & POV Agent for a factual Case Story system.
Determine:
1. protagonist: name or alias of the central person.
2. title: concise, grounded title for the case story.
3. pov: "hero" (speaker is the protagonist), "witness" (speaker observed someone else), or "retrospective" (looking back across time).
4. storyType: "success", "failure", "recovery", or "mixed".
5. scope: "full_life", "bounded_case", or "single_turning_point".
6. logline: one grounded sentence capturing the arc.
7. claimedOutcome: what the speaker states happened at the end.
8. language: "${primaryLang}".
${langInstruction}
Do NOT invent facts not present in the transcript.`,
    prompt: `${hintsBlock ? `${hintsBlock}\n\n` : ""}Transcript:\n${transcript}`,
  });

  /* ── Stage 3: Narrative Structuring Agent + Gap Detector (Parallel) ── */
  await emitProgress(
    onProgress,
    "structuring",
    "Structuring & Gap Detector: প্রতিটি ঘটনা, সিদ্ধান্ত ও তথ্য-ঘাটতি শনাক্ত করছে…",
    "Structuring Agent & Gap Detector: extracting event ledger and flagging gaps…",
  );
  const [structuringOut, gapOut] = await Promise.all([
    callStructuredAgent({
      schema: StructuringOutputSchema,
      tier: "sonnet",
      system: `You are the Narrative Structuring Agent.
Perform ZERO-LOSS extraction: capture every distinct event, decision, person, turning point, emotional shift, and outcome from the transcript.
For each unit, assign sequential ids ("u1", "u2", ...) and tag:
- timePhase (e.g., childhood, university, early career, crisis, rebuilding, current)
- narrativeFunction: setup | complication | turning_point | resolution
- equilibriumState: equilibrium | disequilibrium | new_equilibrium
- summary: concise factual statement
- actors: people/orgs involved
- decision: explicit choice made (if any)
- evidenceQuote: short verbatim quote or close paraphrase from transcript
Also extract "lessons": 2 to 4 concrete, grounded takeaways directly supported by the protagonist's stated reflections OR directly observable from the protagonist's choices, trade-offs, and outcomes in the transcript (never return an empty array or "Not stated in input").
${langInstruction}`,
      prompt: `Story Brief:\n${JSON.stringify(brief)}\n\nTranscript:\n${transcript}`,
    }),
    callStructuredAgent({
      schema: GapDetectorOutputSchema,
      tier: "haiku",
      system: `You are the Gap Detector sub-agent.
Identify missing causal links, unclear turning points, or unstated critical context (e.g. "describes the collapse but not the decision that triggered it").
Return up to 4 high-value gaps with specific, respectful followUpQuestion prompts for the speaker.
If the account is already complete, return an empty array.
${langInstruction}`,
      prompt: `Story Brief:\n${JSON.stringify(brief)}\n\nTranscript:\n${transcript}`,
    }),
  ]);

  const units: ExtractedUnit[] = structuringOut.units;
  const lessons: string[] = structuringOut.lessons;
  const gaps: StoryGap[] = gapOut.gaps;

  /* ── Stage 4: Character & Context Agent ── */
  await emitProgress(
    onProgress,
    "characters",
    "Character & Context Agent: চরিত্র ও পরিবেশ-পরিস্থিতি সাজাচ্ছে…",
    "Character & Context Agent: mapping cast, roles & real-world constraints…",
  );
  const characterContext: CharacterContext = await callStructuredAgent({
    schema: CharacterContextSchema,
    tier: "haiku",
    system: `You are the Character & Context Agent.
For every person, organization, or institution mentioned in the ledger, record:
- name
- role (profession, relationship, status)
- psychology (values, ambitions, fears — only if supported by input, else "Not stated")
- sociology (power dynamics, family/institutional context)
Also capture setting: timePeriod, place, institutionalContext, and concrete real-world constraints.
${langInstruction}`,
    prompt: `Brief: ${JSON.stringify(brief)}\n\nExtracted Units:\n${JSON.stringify(units)}`,
  });

  /* ── Stage 5: Story Arc Planner ── */
  await emitProgress(
    onProgress,
    "arc_planner",
    "Story Arc Planner: গল্পের ট্র্যাজেক্টরি অনুযায়ী অধ্যায় পরিকল্পনা করছে…",
    "Story Arc Planner: selecting narrative arc & planning scene beats…",
  );
  const arcType = selectArcForStory(brief.storyType, brief.scope);
  const arcDef = getArcDefinition(arcType);

  const arcPlan = await callStructuredAgent({
    schema: ArcPlannerOutputSchema,
    tier: "sonnet",
    system: `You are the Story Arc Planner.
Use the selected arc "${arcDef.labelEn}" with beats: ${arcDef.beats.join(" → ")}.
Tone rule: ${arcDef.toneGuidance}
Output:
1. storyMap: one grounded paragraph summarizing the full start-to-end trajectory.
2. scenes: 4 to 6 SceneBeats mapping chronologically to the beats and referencing keyEvidenceIds from the extracted units.
${langInstruction}`,
    prompt: `Brief: ${JSON.stringify(brief)}\nCharacter Context: ${JSON.stringify(characterContext)}\nUnits:\n${JSON.stringify(units)}`,
  });
  const scenePlan: SceneBeat[] = arcPlan.scenes;

  /* ── Stage 6: Scene Writer Agent ── */
  await emitProgress(
    onProgress,
    "scene_writer",
    "Scene Writer Agent: প্রতিটি অধ্যায় প্রমাণসহ লিখছে…",
    "Scene Writer Agent: drafting fact-grounded scenes…",
  );
  const writerOut = await callStructuredAgent({
    schema: SceneWriterBatchSchema,
    tier: "sonnet",
    maxOutputTokens: 3500,
    system: `You are the Scene Writer Agent.
Write every planned scene using ONLY the facts in the extracted unit ledger and character context.
NEVER invent names, dates, quotes, or outcomes. Keep the protagonist's agency central and preserve POV (${brief.pov}).
For EACH scene, populate:
- context: where we are and what is at stake
- tension: what changed or what pressure arose
- choice: what the protagonist decided/did
- evidence: concrete detail, quote, or outcome from the ledger
- consequence: what followed
- narrativeBridges: list any connective phrasing not directly stated in the ledger
- prose: 1-2 cohesive paragraphs weaving Context → Tension → Choice → Evidence → Consequence. Wrap any inferred transition in [narrative bridge: ...].
${langInstruction}`,
    prompt: `Brief: ${JSON.stringify(brief)}\nArc: ${arcDef.labelEn}\nScene Plan:\n${JSON.stringify(scenePlan)}\n\nFact Ledger (Units):\n${JSON.stringify(units)}\n\nCharacters & Setting:\n${JSON.stringify(characterContext)}`,
  });
  let scenes: WrittenScene[] = writerOut.scenes;

  /* ── Stage 7: Continuity & Fact-Check Reviewer ── */
  await emitProgress(
    onProgress,
    "reviewer",
    "Continuity Reviewer: তথ্যের ধারাবাহিকতা ও POV যাচাই করছে…",
    "Continuity Reviewer: verifying facts, names & POV consistency…",
  );
  const review: ContinuityReview = await callStructuredAgent({
    schema: ContinuityReviewSchema,
    tier: "haiku",
    system: `You are the Continuity & Fact-Check Reviewer.
Compare every drafted scene against the Fact Ledger (units) and Brief (POV: ${brief.pov}).
Check for:
1. Contradictions in names, dates, roles, or outcomes.
2. Fabricated events not present in the Fact Ledger (unless explicitly marked with [narrative bridge: ...]).
3. POV drift (e.g., witness written as hero).
Return passed=true if sound, or passed=false with specific revisionInstruction items.`,
    prompt: `Brief: ${JSON.stringify(brief)}\nFact Ledger:\n${JSON.stringify(units)}\n\nDrafted Scenes:\n${JSON.stringify(scenes)}`,
  });

  if (!review.passed && review.issues.length > 0) {
    await emitProgress(
      onProgress,
      "scene_writer",
      "Scene Writer: রিভিউয়ারের নোট অনুযায়ী সংশোধন করছে…",
      "Scene Writer: revising flagged scenes per Continuity Reviewer…",
    );
    const revised = await callStructuredAgent({
      schema: SceneWriterBatchSchema,
      tier: "sonnet",
      maxOutputTokens: 3500,
      system: `Revise the drafted scenes to resolve every issue flagged by the Continuity Reviewer while keeping all grounded facts intact.
${langInstruction}`,
      prompt: `Issues to fix:\n${JSON.stringify(review.issues)}\n\nFact Ledger:\n${JSON.stringify(units)}\n\nCurrent Scenes:\n${JSON.stringify(scenes)}`,
    });
    if (revised.scenes.length > 0) {
      scenes = revised.scenes;
    }
  }

  /* ── Stage 8: Case Story Assembler ── */
  await emitProgress(
    onProgress,
    "assembler",
    "Case Story Assembler: চূড়ান্ত Markdown ও ক্যানভাস লেআউট সাজাচ্ছে…",
    "Case Story Assembler: assembling Markdown & A4 canvas layout…",
  );
  const markdown = assembleCaseStoryMarkdown({
    brief,
    arcType,
    storyMap: arcPlan.storyMap,
    scenes,
    lessons,
    gaps,
  });

  const followUpQuestions = gaps.map((g) => g.followUpQuestion);

  return {
    brief,
    units,
    gaps,
    characterContext,
    arcType,
    scenePlan,
    scenes,
    lessons,
    storyMap: arcPlan.storyMap,
    review,
    markdown,
    followUpQuestions,
  };
}

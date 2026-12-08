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
  type ContinuityReview,
  type ExtractedUnit,
  type SceneBeat,
  type StoryBrief,
  type StoryGap,
  type WrittenScene,
} from "@/lib/ai/case-story/types";

export type StructuredAgentCaller = <T>(params: {
  stage: CaseStoryStage;
  schema: z.ZodType<T>;
  system: string;
  prompt: string;
  tier?: "haiku" | "sonnet";
  maxOutputTokens?: number;
}) => Promise<T>;

export interface RunCaseStoryOptions {
  rawInput: string;
  protagonistHint?: string;
  storyTypeHint?: string;
  povHint?: string;
  followUpAnswers?: string;
  onProgress?: (event: CaseStoryProgressEvent) => void | Promise<void>;
  /** Optional override for deterministic unit testing and timing verification. */
  structuredCaller?: StructuredAgentCaller;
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

async function defaultCallStructuredAgent<T>(params: {
  stage: CaseStoryStage;
  schema: z.ZodType<T>;
  system: string;
  prompt: string;
  tier?: "haiku" | "sonnet";
  maxOutputTokens?: number;
}): Promise<T> {
  const { model, provider } = getLanguageModel(params.tier ?? "sonnet");
  const result = await generateText({
    model,
    system: params.system,
    prompt: params.prompt,
    output: Output.object({ schema: params.schema }),
    maxOutputTokens: params.maxOutputTokens ?? 2048,
    temperature: 0.2,
    providerOptions:
      provider === "google"
        ? { google: { thinkingConfig: { thinkingLevel: "minimal" as const } } }
        : undefined,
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

function runDeterministicSceneChecks(scenes: WrittenScene[]): string[] {
  const issues: string[] = [];
  if (scenes.length === 0) {
    issues.push("No scenes were generated.");
  }
  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i]!;
    if (!scene.prose.trim()) {
      issues.push(`Scene ${scene.sceneNumber} has empty prose.`);
    }
    if (/\[(?:নাম|প্রতিষ্ঠানের নাম|তারিখ|ঠিকানা|Company|Name|Date)\]/i.test(scene.prose)) {
      issues.push(`Scene ${scene.sceneNumber} contains an unreplaced bracketed placeholder.`);
    }
  }
  return issues;
}

/**
 * Coordinator-orchestrated multi-agent Case Story pipeline.
 * Runs independent intake, structuring, gap detection, and character/context
 * extraction in parallel, then plans, drafts, reviews, and assembles.
 */
export async function runCaseStoryPipeline(
  options: RunCaseStoryOptions,
): Promise<CaseStoryResult> {
  const { onProgress } = options;
  const callStructuredAgent = options.structuredCaller ?? defaultCallStructuredAgent;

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
  const notStatedLabel = primaryLang === "bn" ? "উল্লেখ নেই" : "Not stated";

  const hintsBlock = [
    options.protagonistHint ? `Protagonist hint: ${options.protagonistHint}` : null,
    options.storyTypeHint ? `Story type hint: ${options.storyTypeHint}` : null,
    options.povHint ? `POV hint: ${options.povHint}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const baseTranscriptPrompt = `${hintsBlock ? `${hintsBlock}\n\n` : ""}Transcript:\n${transcript}`;

  /* ── Stage 2 (Parallel): Intake + Structuring + Gap Detector + Character & Context ── */
  await emitProgress(
    onProgress,
    "structuring",
    "Intake, Structuring, Gap Detector ও Character Agent একসাথে তথ্য বিশ্লেষণ করছে…",
    "Running Intake, Structuring, Gap Detector & Character extraction in parallel…",
  );

  const [rawBrief, structuringOut, gapOut, characterContext] = await Promise.all([
    callStructuredAgent({
      stage: "intake",
      schema: StoryBriefSchema,
      tier: "haiku",
      maxOutputTokens: 600,
      system: `You are the Intake & POV Agent for a factual Case Story system.
Determine from ONLY the provided transcript:
1. protagonist: name or alias of the central person (if unnamed, say "${primaryLang === "bn" ? "বক্তা" : "Speaker"}").
2. title: concise, grounded title for the case story.
3. pov: "hero" (speaker is the protagonist), "witness" (speaker observed someone else), or "retrospective" (looking back across time).
4. storyType: "success", "failure", "recovery", or "mixed".
5. scope: "full_life", "bounded_case", or "single_turning_point".
6. logline: one grounded sentence capturing the arc.
7. claimedOutcome: what the speaker states happened at the end.
8. language: "${primaryLang}".
${langInstruction}
NEVER invent names, dates, numbers, quotes, or facts not present in the transcript.`,
      prompt: baseTranscriptPrompt,
    }),
    callStructuredAgent({
      stage: "structuring",
      schema: StructuringOutputSchema,
      tier: "sonnet",
      maxOutputTokens: 2200,
      system: `You are the Narrative Structuring Agent.
Perform ZERO-LOSS extraction: capture every distinct event, decision, person, turning point, emotional shift, and outcome explicitly present in the transcript.
For each unit, assign sequential ids ("u1", "u2", ...) and tag:
- timePhase (e.g., childhood, university, early career, crisis, rebuilding, current)
- narrativeFunction: setup | complication | turning_point | resolution
- equilibriumState: equilibrium | disequilibrium | new_equilibrium
- summary: concise factual statement (zero fabrication)
- actors: people/orgs explicitly named
- decision: explicit choice made (if any)
- evidenceQuote: short verbatim quote or close paraphrase from transcript (never invent quotes)
Also extract "lessons": 2 to 4 concrete, grounded takeaways directly supported by the protagonist's stated reflections OR directly observable from their choices and outcomes in the transcript.
${langInstruction}`,
      prompt: baseTranscriptPrompt,
    }),
    callStructuredAgent({
      stage: "intake",
      schema: GapDetectorOutputSchema,
      tier: "haiku",
      maxOutputTokens: 600,
      system: `You are the Gap Detector sub-agent.
ONLY flag genuinely critical missing causal links where the narrative cannot explain how A led to B (e.g., describes a collapse without any stated cause or turning point).
If the account already has a clear start, key decision/event, and outcome, return an empty array \`gaps: []\`. Never nitpick minor or optional details.
Return at most 3 high-value gaps when truly needed.
${langInstruction}`,
      prompt: baseTranscriptPrompt,
    }),
    callStructuredAgent({
      stage: "characters",
      schema: CharacterContextSchema,
      tier: "haiku",
      maxOutputTokens: 900,
      system: `You are the Character & Context Agent.
For every person, organization, or institution explicitly mentioned in the transcript, record:
- name
- role (profession, relationship, status — only what is stated)
- psychology (values, ambitions, fears — only if supported by input, else "${notStatedLabel}")
- sociology (family/institutional context — only if supported by input, else "${notStatedLabel}")
Also capture setting: timePeriod, place, institutionalContext (use "${notStatedLabel}" if omitted), and concrete real-world constraints stated in the input.
NEVER fabricate names, places, institutions, or dates.
${langInstruction}`,
      prompt: baseTranscriptPrompt,
    }),
  ]);

  const brief: StoryBrief = { ...rawBrief, language: primaryLang };
  const units: ExtractedUnit[] = structuringOut.units;
  const lessons: string[] = structuringOut.lessons;
  const gaps: StoryGap[] = gapOut.gaps.slice(0, 3);

  /* ── Stage 3: Story Arc Planner ── */
  await emitProgress(
    onProgress,
    "arc_planner",
    "Story Arc Planner: গল্পের ট্র্যাজেক্টরি অনুযায়ী অধ্যায় পরিকল্পনা করছে…",
    "Story Arc Planner: selecting narrative arc & planning scene beats…",
  );
  const arcType = selectArcForStory(brief.storyType, brief.scope);
  const arcDef = getArcDefinition(arcType);

  const arcPlan = await callStructuredAgent({
    stage: "arc_planner",
    schema: ArcPlannerOutputSchema,
    tier: "sonnet",
    maxOutputTokens: 1200,
    system: `You are the Story Arc Planner.
Use the selected arc "${arcDef.labelEn}" with beats: ${arcDef.beats.join(" → ")}.
Tone rule: ${arcDef.toneGuidance}
Output:
1. storyMap: one grounded paragraph summarizing the full start-to-end trajectory using ONLY extracted facts.
2. scenes: 4 to 6 SceneBeats mapping chronologically to the beats and referencing keyEvidenceIds from the extracted units.
${langInstruction}`,
    prompt: `Brief: ${JSON.stringify(brief)}\nCharacter Context: ${JSON.stringify(characterContext)}\nUnits:\n${JSON.stringify(units)}`,
  });
  const scenePlan: SceneBeat[] = arcPlan.scenes;

  /* ── Stage 4: Scene Writer Agent ── */
  await emitProgress(
    onProgress,
    "scene_writer",
    "Scene Writer Agent: প্রতিটি অধ্যায় প্রমাণসহ লিখছে…",
    "Scene Writer Agent: drafting fact-grounded scenes…",
  );
  const writerOut = await callStructuredAgent({
    stage: "scene_writer",
    schema: SceneWriterBatchSchema,
    tier: "sonnet",
    maxOutputTokens: 3200,
    system: `You are the Scene Writer Agent.
Write every planned scene using ONLY the facts in the extracted unit ledger and character context.
NEVER invent names, dates, numbers, quotes, or outcomes. Keep the protagonist's agency central and preserve POV (${brief.pov}).
For EACH scene, populate:
- context: where we are and what is at stake (only stated facts)
- tension: what changed or what pressure arose
- choice: what the protagonist decided/did
- evidence: concrete detail, stated quote, or outcome from the ledger
- consequence: what followed
- narrativeBridges: list any connective phrasing not directly stated in the ledger
- prose: 1-2 cohesive paragraphs weaving Context → Tension → Choice → Evidence → Consequence. Wrap any inferred transition in [narrative bridge: ...].
${langInstruction}`,
    prompt: `Brief: ${JSON.stringify(brief)}\nArc: ${arcDef.labelEn}\nScene Plan:\n${JSON.stringify(scenePlan)}\n\nFact Ledger (Units):\n${JSON.stringify(units)}\n\nCharacters & Setting:\n${JSON.stringify(characterContext)}`,
  });
  let scenes: WrittenScene[] = writerOut.scenes.map((scene, idx) => ({
    ...scene,
    sceneNumber: idx + 1,
  }));

  /* ── Stage 5: Continuity & Fact-Check Reviewer ── */
  await emitProgress(
    onProgress,
    "reviewer",
    "Continuity Reviewer: তথ্যের ধারাবাহিকতা ও POV যাচাই করছে…",
    "Continuity Reviewer: verifying facts, names & POV consistency…",
  );
  const deterministicProblems = runDeterministicSceneChecks(scenes);
  const review: ContinuityReview = await callStructuredAgent({
    stage: "reviewer",
    schema: ContinuityReviewSchema,
    tier: "haiku",
    maxOutputTokens: 800,
    system: `You are the Continuity & Fact-Check Reviewer.
Compare every drafted scene against the Fact Ledger (units) and Brief (POV: ${brief.pov}).
Check strictly for:
1. Contradictions in names, dates, numbers, roles, or outcomes.
2. Fabricated events, quotes, metrics, or details not present in the Fact Ledger (unless explicitly marked with [narrative bridge: ...]).
3. POV drift (e.g., witness written as hero).
Return passed=true if sound, or passed=false with specific revisionInstruction items.`,
    prompt: `Brief: ${JSON.stringify(brief)}\nDeterministic checks: ${deterministicProblems.join("; ") || "None"}\nFact Ledger:\n${JSON.stringify(units)}\n\nDrafted Scenes:\n${JSON.stringify(scenes)}`,
  });

  if ((!review.passed && review.issues.length > 0) || deterministicProblems.length > 0) {
    await emitProgress(
      onProgress,
      "scene_writer",
      "Scene Writer: রিভিউয়ারের নোট অনুযায়ী সংশোধন করছে…",
      "Scene Writer: revising flagged scenes per Continuity Reviewer…",
    );
    const revised = await callStructuredAgent({
      stage: "scene_writer",
      schema: SceneWriterBatchSchema,
      tier: "sonnet",
      maxOutputTokens: 3200,
      system: `Revise the drafted scenes to resolve every issue flagged by the Continuity Reviewer while keeping ONLY grounded facts from the Fact Ledger.
${langInstruction}`,
      prompt: `Issues to fix:\n${JSON.stringify(review.issues)}\nDeterministic checks: ${deterministicProblems.join("; ") || "None"}\nFact Ledger:\n${JSON.stringify(units)}\n\nCurrent Scenes:\n${JSON.stringify(scenes)}`,
    });
    if (revised.scenes.length > 0) {
      scenes = revised.scenes.map((scene, idx) => ({
        ...scene,
        sceneNumber: idx + 1,
      }));
    }
  }

  /* ── Stage 6: Case Story Assembler ── */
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

  const followUpQuestions = gaps.map((g) => g.followUpQuestion).filter(Boolean);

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

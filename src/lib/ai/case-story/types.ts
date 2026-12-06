import { z } from "zod";

export const StoryPOVSchema = z.enum(["hero", "witness", "retrospective"]);
export type StoryPOV = z.infer<typeof StoryPOVSchema>;

export const StoryTypeSchema = z.enum(["success", "failure", "recovery", "mixed"]);
export type StoryType = z.infer<typeof StoryTypeSchema>;

export const StoryScopeSchema = z.enum([
  "full_life",
  "bounded_case",
  "single_turning_point",
]);
export type StoryScope = z.infer<typeof StoryScopeSchema>;

export const NarrativeFunctionSchema = z.enum([
  "setup",
  "complication",
  "turning_point",
  "resolution",
]);
export type NarrativeFunction = z.infer<typeof NarrativeFunctionSchema>;

export const EquilibriumStateSchema = z.enum([
  "equilibrium",
  "disequilibrium",
  "new_equilibrium",
]);
export type EquilibriumState = z.infer<typeof EquilibriumStateSchema>;

export const ArcTypeSchema = z.enum([
  "heros_journey",
  "tragic_failure",
  "recovery",
  "todorovian_5_stage",
  "case_study",
]);
export type ArcType = z.infer<typeof ArcTypeSchema>;

export const StoryBriefSchema = z.object({
  title: z.string(),
  protagonist: z.string(),
  pov: StoryPOVSchema,
  storyType: StoryTypeSchema,
  scope: StoryScopeSchema,
  logline: z.string(),
  claimedOutcome: z.string(),
  language: z.enum(["bn", "en"]).default("bn"),
});
export type StoryBrief = z.infer<typeof StoryBriefSchema>;

export const ExtractedUnitSchema = z.object({
  id: z.string(),
  timePhase: z.string(),
  narrativeFunction: NarrativeFunctionSchema,
  equilibriumState: EquilibriumStateSchema,
  summary: z.string(),
  actors: z.array(z.string()).default([]),
  decision: z.string().optional(),
  evidenceQuote: z.string(),
});
export type ExtractedUnit = z.infer<typeof ExtractedUnitSchema>;

export const StoryGapSchema = z.object({
  id: z.string(),
  phase: z.string(),
  description: z.string(),
  followUpQuestion: z.string(),
});
export type StoryGap = z.infer<typeof StoryGapSchema>;

export const CharacterProfileSchema = z.object({
  name: z.string(),
  role: z.string(),
  psychology: z.string().default("Not stated"),
  sociology: z.string().default("Not stated"),
});
export type CharacterProfile = z.infer<typeof CharacterProfileSchema>;

export const CharacterContextSchema = z.object({
  characters: z.array(CharacterProfileSchema),
  setting: z.object({
    timePeriod: z.string().default("Not stated"),
    place: z.string().default("Not stated"),
    institutionalContext: z.string().default("Not stated"),
    constraints: z.array(z.string()).default([]),
  }),
});
export type CharacterContext = z.infer<typeof CharacterContextSchema>;

export const SceneBeatSchema = z.object({
  sceneNumber: z.number(),
  title: z.string(),
  beatName: z.string(),
  purpose: z.string(),
  keyEvidenceIds: z.array(z.string()).default([]),
  emotionalShift: z.string(),
});
export type SceneBeat = z.infer<typeof SceneBeatSchema>;

export const WrittenSceneSchema = z.object({
  sceneNumber: z.number(),
  title: z.string(),
  context: z.string(),
  tension: z.string(),
  choice: z.string(),
  evidence: z.string(),
  consequence: z.string(),
  narrativeBridges: z.array(z.string()).default([]),
  prose: z.string(),
});
export type WrittenScene = z.infer<typeof WrittenSceneSchema>;

export const ContinuityIssueSchema = z.object({
  sceneNumber: z.number(),
  issueType: z.enum(["contradiction", "fabrication", "pov_drift", "missing_beat"]),
  description: z.string(),
  revisionInstruction: z.string(),
});
export type ContinuityIssue = z.infer<typeof ContinuityIssueSchema>;

export const ContinuityReviewSchema = z.object({
  passed: z.boolean(),
  issues: z.array(ContinuityIssueSchema).default([]),
});
export type ContinuityReview = z.infer<typeof ContinuityReviewSchema>;

export type CaseStoryStage =
  | "ingress"
  | "intake"
  | "structuring"
  | "characters"
  | "arc_planner"
  | "scene_writer"
  | "reviewer"
  | "assembler";

export interface CaseStoryProgressEvent {
  stage: CaseStoryStage;
  messageBn: string;
  messageEn: string;
}

export interface CaseStoryResult {
  brief: StoryBrief;
  units: ExtractedUnit[];
  gaps: StoryGap[];
  characterContext: CharacterContext;
  arcType: ArcType;
  scenePlan: SceneBeat[];
  scenes: WrittenScene[];
  lessons: string[];
  storyMap: string;
  review: ContinuityReview;
  markdown: string;
  followUpQuestions: string[];
}

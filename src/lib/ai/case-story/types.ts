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
  title: z.string().min(1).max(160),
  protagonist: z.string().min(1).max(120),
  pov: StoryPOVSchema,
  storyType: StoryTypeSchema,
  scope: StoryScopeSchema,
  logline: z.string().min(1).max(320),
  claimedOutcome: z.string().min(1).max(320),
  language: z.enum(["bn", "en"]).default("bn"),
});
export type StoryBrief = z.infer<typeof StoryBriefSchema>;

export const ExtractedUnitSchema = z.object({
  id: z.string().min(1),
  timePhase: z.string().min(1).max(80),
  narrativeFunction: NarrativeFunctionSchema,
  equilibriumState: EquilibriumStateSchema,
  summary: z.string().min(1).max(600),
  actors: z.array(z.string().max(100)).default([]),
  decision: z.string().max(400).optional(),
  evidenceQuote: z.string().min(1).max(500),
});
export type ExtractedUnit = z.infer<typeof ExtractedUnitSchema>;

export const StoryGapSchema = z.object({
  id: z.string().min(1),
  phase: z.string().min(1).max(80),
  description: z.string().min(1).max(320),
  followUpQuestion: z.string().min(1).max(320),
});
export type StoryGap = z.infer<typeof StoryGapSchema>;

export const CharacterProfileSchema = z.object({
  name: z.string().min(1).max(100),
  role: z.string().min(1).max(160),
  psychology: z.string().max(240).default("Not stated"),
  sociology: z.string().max(240).default("Not stated"),
});
export type CharacterProfile = z.infer<typeof CharacterProfileSchema>;

export const CharacterContextSchema = z.object({
  characters: z.array(CharacterProfileSchema).max(12),
  setting: z.object({
    timePeriod: z.string().max(120).default("Not stated"),
    place: z.string().max(120).default("Not stated"),
    institutionalContext: z.string().max(240).default("Not stated"),
    constraints: z.array(z.string().max(200)).max(8).default([]),
  }),
});
export type CharacterContext = z.infer<typeof CharacterContextSchema>;

export const SceneBeatSchema = z.object({
  sceneNumber: z.number().int().min(1).max(7),
  title: z.string().min(1).max(140),
  beatName: z.string().min(1).max(80),
  purpose: z.string().min(1).max(280),
  keyEvidenceIds: z.array(z.string()).default([]),
  emotionalShift: z.string().min(1).max(160),
});
export type SceneBeat = z.infer<typeof SceneBeatSchema>;

export const WrittenSceneSchema = z.object({
  sceneNumber: z.number().int().min(1).max(7),
  title: z.string().min(1).max(140),
  context: z.string().min(1).max(1000),
  tension: z.string().min(1).max(1000),
  choice: z.string().min(1).max(1000),
  evidence: z.string().min(1).max(1000),
  consequence: z.string().min(1).max(1000),
  narrativeBridges: z.array(z.string().max(320)).default([]),
  prose: z.string().min(1).max(3000),
});
export type WrittenScene = z.infer<typeof WrittenSceneSchema>;

export const ContinuityIssueSchema = z.object({
  sceneNumber: z.number().int().min(1).max(7),
  issueType: z.enum(["contradiction", "fabrication", "pov_drift", "missing_beat"]),
  description: z.string().min(1).max(320),
  revisionInstruction: z.string().min(1).max(320),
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

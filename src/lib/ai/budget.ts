import type { ModelTier } from "@/lib/ai/provider";

/**
 * Agent turn budgets.
 *
 * Chat must stay snappy (one or two retrieval hops), write mode needs a few
 * tool round-trips to lay out a page, and browser runs may need several
 * act/extract hops. These caps are deliberately small: every extra step is a
 * full model round-trip the user pays for.
 */
export const AGENT_MODES = ["chat", "write", "browser"] as const;
export type AgentMode = (typeof AGENT_MODES)[number];

export const MAX_TURNS_BY_MODE: Record<AgentMode, number> = {
  chat: 4,
  write: 8,
  browser: 12,
};

/** Output cap shared by every agent turn — keeps cost bounded. */
export const AGENT_MAX_OUTPUT_TOKENS = 2048;

/** Pages the agent may create in a single run (overflow + explicit tool). */
export const MAX_PAGES_PER_RUN = 8;

/** Browser seconds pre-charged to the quota counter for a browser-mode run. */
export const BROWSER_RUN_SECONDS = 30;

/** Default model tier per mode. `sonnet` only where tool quality matters. */
export const TIER_BY_MODE: Record<AgentMode, ModelTier> = {
  chat: "haiku",
  write: "sonnet",
  browser: "sonnet",
};

export function isAgentMode(value: unknown): value is AgentMode {
  return typeof value === "string" && (AGENT_MODES as readonly string[]).includes(value);
}

export function maxTurnsForMode(mode: AgentMode): number {
  return MAX_TURNS_BY_MODE[mode];
}

export function tierForMode(mode: AgentMode): ModelTier {
  return TIER_BY_MODE[mode];
}

/**
 * Tokens left in the output budget. Used to nudge the model to wrap up on the
 * last allowed step instead of starting another tool call.
 */
export function isFinalTurn(stepIndex: number, mode: AgentMode): boolean {
  return stepIndex >= maxTurnsForMode(mode) - 1;
}

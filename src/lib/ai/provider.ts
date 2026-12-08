import "server-only";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";
import { AppError } from "@/lib/errors";
import { getEnv } from "@/lib/env";

export type ModelTier = "haiku" | "sonnet" | "fast";
export type ResolvedProvider = "google" | "anthropic" | "openai";

export type ResolvedModel = {
  model: LanguageModel;
  provider: ResolvedProvider;
  modelId: string;
  tier: ModelTier;
};

/**
 * Model policy (Gemini-first, tier-differentiated):
 *   - `haiku` / `fast`: `gemini-3.5-flash-lite` for fast chat, lightweight
 *     intake/review, suggestions, and cursor explanations.
 *   - `sonnet`: `gemini-3.5-flash` for complex document writing, write/browser
 *     tool calling, story structuring/drafting, and slide synthesis.
 */
export function getLanguageModel(tier: ModelTier = "haiku"): ResolvedModel {
  const env = getEnv();

  if (env.GOOGLE_GENERATIVE_AI_API_KEY) {
    const google = createGoogleGenerativeAI({ apiKey: env.GOOGLE_GENERATIVE_AI_API_KEY });
    const modelId = tier === "sonnet" ? "gemini-3.5-flash" : "gemini-3.5-flash-lite";
    return { model: google(modelId), provider: "google", modelId, tier };
  }

  const anthropicId = tier === "sonnet" ? "claude-sonnet-4-5" : "claude-haiku-4-5";
  if (env.ANTHROPIC_API_KEY) {
    const anthropic = createAnthropic({ apiKey: env.ANTHROPIC_API_KEY });
    return { model: anthropic(anthropicId), provider: "anthropic", modelId: anthropicId, tier };
  }

  if (env.OPENAI_API_KEY) {
    const openai = createOpenAI({ apiKey: env.OPENAI_API_KEY });
    const modelId = tier === "sonnet" ? "gpt-4o" : "gpt-4o-mini";
    return { model: openai(modelId), provider: "openai", modelId, tier };
  }

  throw new AppError({
    code: "AI_NOT_CONFIGURED",
    status: 503,
    messageBn: "Gemini AI API Key কনফিগার করা নেই। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।",
    messageEn: "No AI provider is configured.",
  });
}

/** Convenience for UI copy; never exposes keys. */
export function getDefaultModelLabel(): string {
  const env = getEnv();
  if (env.GOOGLE_GENERATIVE_AI_API_KEY) return "gemini-3.5-flash-lite";
  if (env.ANTHROPIC_API_KEY) return "claude-haiku-4-5";
  if (env.OPENAI_API_KEY) return "gpt-4o-mini";
  return "not configured";
}

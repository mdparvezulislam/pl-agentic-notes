import "server-only";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { LanguageModel } from "ai";
import { AppError } from "@/lib/errors";
import { getEnv } from "@/lib/env";

export type ModelTier = "haiku" | "sonnet" | "fast";
export type ResolvedProvider = "cloudhike" | "anthropic" | "google" | "openai";

export type ResolvedModel = {
  model: LanguageModel;
  provider: ResolvedProvider;
  modelId: string;
  tier: ModelTier;
};

/**
 * Model policy (product spec):
 *   haiku  → default for chat, PDF Q&A, scheduler, AI cursor (cheap + fast)
 *   sonnet → write-to-notebook / hard reasoning (opt-in)
 *   fast   → classification, titles, tiny helper calls
 *
 * CloudHike's AI gateway is preferred because it is one key, one bill and an
 * OpenAI-compatible endpoint. Direct provider keys remain as a local fallback.
 */
export function getLanguageModel(tier: ModelTier = "haiku"): ResolvedModel {
  const env = getEnv();

  if (env.AI_BASE_URL && env.AI_API_KEY) {
    const cloudhike = createOpenAICompatible({
      name: "cloudhike",
      baseURL: env.AI_BASE_URL,
      apiKey: env.AI_API_KEY,
    });
    const modelId =
      tier === "sonnet"
        ? env.AI_MODEL_AGENT
        : tier === "fast"
          ? env.AI_MODEL_CHEAP
          : env.AI_MODEL_FAST;
    return { model: cloudhike(modelId), provider: "cloudhike", modelId, tier };
  }

  const anthropicId = tier === "sonnet" ? "claude-sonnet-4-5" : "claude-haiku-4-5";
  if (env.ANTHROPIC_API_KEY) {
    const anthropic = createAnthropic({ apiKey: env.ANTHROPIC_API_KEY });
    return { model: anthropic(anthropicId), provider: "anthropic", modelId: anthropicId, tier };
  }

  if (env.GOOGLE_GENERATIVE_AI_API_KEY) {
    const google = createGoogleGenerativeAI({ apiKey: env.GOOGLE_GENERATIVE_AI_API_KEY });
    // Gemini 2.5 Flash is closed to new API keys; 3.5 Flash(-Lite) is current.
    const modelId = tier === "haiku" ? "gemini-3.5-flash-lite" : "gemini-3.5-flash";
    return { model: google(modelId), provider: "google", modelId, tier };
  }

  if (env.OPENAI_API_KEY) {
    const openai = createOpenAI({ apiKey: env.OPENAI_API_KEY });
    const modelId = tier === "haiku" ? "gpt-4o-mini" : "gpt-4o";
    return { model: openai(modelId), provider: "openai", modelId, tier };
  }

  throw new AppError({
    code: "AI_NOT_CONFIGURED",
    status: 503,
    messageBn: "AI API Key কনফিগার করা নেই। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।",
    messageEn: "No AI provider is configured.",
  });
}

/** Convenience for UI copy; never exposes keys. */
export function getDefaultModelLabel(): string {
  const env = getEnv();
  if (env.AI_BASE_URL && env.AI_API_KEY) return env.AI_MODEL_FAST;
  if (env.ANTHROPIC_API_KEY) return "claude-haiku-4-5";
  if (env.GOOGLE_GENERATIVE_AI_API_KEY) return "gemini-3.5-flash-lite";
  if (env.OPENAI_API_KEY) return "gpt-4o-mini";
  return "not configured";
}

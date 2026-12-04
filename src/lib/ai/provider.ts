import "server-only";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { LanguageModel } from "ai";
import { AppError } from "@/lib/errors";
import { getEnv } from "@/lib/env";

export type AiProviderId = "google" | "anthropic" | "openai";
export type ResolvedProvider = AiProviderId | "cloudhike";

export type ResolvedModel = {
  model: LanguageModel;
  provider: ResolvedProvider;
  modelId: string;
};

/**
 * Prefer the CloudHike AI gateway when configured (one key, one bill, no
 * per-provider accounts). Fall back to direct provider keys for local dev.
 */
export function getLanguageModel(preferred: AiProviderId = "google"): ResolvedModel {
  const env = getEnv();

  if (env.AI_BASE_URL && env.AI_API_KEY) {
    const cloudhike = createOpenAICompatible({
      name: "cloudhike",
      baseURL: env.AI_BASE_URL,
      apiKey: env.AI_API_KEY,
    });

    const modelId =
      preferred === "anthropic"
        ? env.AI_MODEL_AGENT
        : preferred === "openai"
          ? env.AI_MODEL_FAST
          : env.AI_MODEL_CHEAP;

    return { model: cloudhike(modelId), provider: "cloudhike", modelId };
  }

  if (preferred === "google" && env.GOOGLE_GENERATIVE_AI_API_KEY) {
    const google = createGoogleGenerativeAI({ apiKey: env.GOOGLE_GENERATIVE_AI_API_KEY });
    return { model: google("gemini-2.5-flash"), provider: "google", modelId: "gemini-2.5-flash" };
  }
  if (preferred === "anthropic" && env.ANTHROPIC_API_KEY) {
    const anthropic = createAnthropic({ apiKey: env.ANTHROPIC_API_KEY });
    const modelId = "claude-haiku-4-5-20251001";
    return { model: anthropic(modelId), provider: "anthropic", modelId };
  }
  if (preferred === "openai" && env.OPENAI_API_KEY) {
    const openai = createOpenAI({ apiKey: env.OPENAI_API_KEY });
    return { model: openai("gpt-4o-mini"), provider: "openai", modelId: "gpt-4o-mini" };
  }

  // Fallback to whichever direct key exists.
  if (env.GOOGLE_GENERATIVE_AI_API_KEY) {
    const google = createGoogleGenerativeAI({ apiKey: env.GOOGLE_GENERATIVE_AI_API_KEY });
    return { model: google("gemini-2.5-flash"), provider: "google", modelId: "gemini-2.5-flash" };
  }
  if (env.ANTHROPIC_API_KEY) {
    const anthropic = createAnthropic({ apiKey: env.ANTHROPIC_API_KEY });
    const modelId = "claude-haiku-4-5-20251001";
    return { model: anthropic(modelId), provider: "anthropic", modelId };
  }
  if (env.OPENAI_API_KEY) {
    const openai = createOpenAI({ apiKey: env.OPENAI_API_KEY });
    return { model: openai("gpt-4o-mini"), provider: "openai", modelId: "gpt-4o-mini" };
  }

  throw new AppError({
    code: "AI_NOT_CONFIGURED",
    status: 503,
    messageBn: "AI API Key কনফিগার করা নেই। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।",
    messageEn: "No AI provider is configured.",
  });
}

import "server-only";
import { generateImage } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { getEnv } from "@/lib/env";
import { log } from "@/lib/log";

/**
 * Generates a single lightweight, text-free editorial slide illustration
 * using Gemini's fastest/cheapest image model (`gemini-2.5-flash-image`).
 * Returns a data URL (`data:image/png;base64,...`) or `null` on fallback.
 */
export async function generateCheapSlideImage(params: {
  prompt: string;
  aspectRatio?: "16:9" | "4:3" | "1:1";
}): Promise<{ dataUrl: string; alt: string } | null> {
  const env = getEnv();
  if (!env.GOOGLE_GENERATIVE_AI_API_KEY) return null;

  try {
    const google = createGoogleGenerativeAI({ apiKey: env.GOOGLE_GENERATIVE_AI_API_KEY });
    const { image } = await generateImage({
      model: google.image("gemini-2.5-flash-image"),
      prompt: `${params.prompt}. Clean modern editorial illustration, minimal composition, high contrast, NO text, NO letters, NO watermarks.`,
      aspectRatio: params.aspectRatio ?? "16:9",
    });

    if (!image?.base64) return null;
    const mime = image.mediaType || "image/png";
    return {
      dataUrl: `data:${mime};base64,${image.base64}`,
      alt: params.prompt.slice(0, 180),
    };
  } catch (err) {
    log.warn("Gemini image generation skipped (fallback to vector/layout)", {
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

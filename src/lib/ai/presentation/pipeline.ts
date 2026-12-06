import "server-only";
import { generateText, Output } from "ai";
import { z } from "zod";
import { getLanguageModel } from "@/lib/ai/provider";
import { detectPrimaryLanguage } from "@/lib/ai/case-story/assembler";
import { ingestRawData } from "@/lib/ai/presentation/data-registry";
import { generateCheapSlideImage } from "@/lib/ai/presentation/image-gen";
import { runDeckQA } from "@/lib/ai/presentation/qa";
import { resolveThemeId } from "@/lib/ai/presentation/themes";
import {
  DeckArcSchema,
  DeckIRSchema,
  SlideSpecSchema,
  type DeckIR,
  type PresentationProgressEvent,
  type PresentationStage,
  type SlideSpec,
} from "@/lib/ai/presentation/types";

export interface RunPresentationOptions {
  rawInput: string;
  topicHint?: string;
  audienceAndGoalHint?: string;
  themeHint?: string;
  durationMin?: number;
  generateImages?: boolean;
  onProgress?: (event: PresentationProgressEvent) => void | Promise<void>;
}

async function emitProgress(
  onProgress: RunPresentationOptions["onProgress"],
  stage: PresentationStage,
  messageBn: string,
  messageEn: string,
): Promise<void> {
  if (!onProgress) return;
  await onProgress({ stage, messageBn, messageEn });
}

async function callStructured<T>(params: {
  schema: z.ZodType<T>;
  system: string;
  prompt: string;
  tier?: "haiku" | "sonnet";
  maxOutputTokens?: number;
}): Promise<T> {
  const { model } = getLanguageModel(params.tier ?? "sonnet");
  const res = await generateText({
    model,
    system: params.system,
    prompt: params.prompt,
    output: Output.object({ schema: params.schema }),
    maxOutputTokens: params.maxOutputTokens ?? 2500,
  });
  return res.output;
}

const BriefOutputSchema = z.object({
  title: z.string().min(1).max(160),
  subtitle: z.string().max(240).optional(),
  audience: z.string().min(1).max(120),
  goal: z.string().min(1).max(160),
  durationMin: z.number().int().min(5).max(60).default(15),
  tone: z.string().min(1).max(80).default("executive"),
  arc: DeckArcSchema,
  targetSlideCount: z.number().int().min(4).max(12).default(7),
});

const InsightOutputSchema = z.object({
  governingThought: z.string().min(1).max(320),
  supportingPillars: z.array(z.string().max(180)).min(2).max(5),
  claims: z
    .array(
      z.object({
        id: z.string(),
        text: z.string().max(240),
        confidence: z.enum(["high", "medium", "low"]),
        sourceRefs: z.array(z.string()).default([]),
      }),
    )
    .min(2)
    .max(10),
});

const SlidesOutputSchema = z.object({
  slides: z.array(SlideSpecSchema).min(3).max(12),
});

/**
 * Coordinator-orchestrated multi-agent Presentation AI pipeline.
 * Produces a source-grounded, QA-verified Deck IR with optional Gemini Flash visual.
 */
export async function runPresentationPipeline(
  options: RunPresentationOptions,
): Promise<DeckIR> {
  const { onProgress } = options;

  /* ── Stage 1: Ingress & Data Registry ── */
  await emitProgress(
    onProgress,
    "ingress",
    "ডেটা ও ব্রিফ বিশ্লেষণ এবং Dataset Registry তৈরি হচ্ছে…",
    "Ingesting data (CSV/JSON/text) & building Dataset Registry…",
  );
  const combinedRaw = [
    options.topicHint ? `Topic: ${options.topicHint}` : null,
    options.audienceAndGoalHint ? `Audience & Goal: ${options.audienceAndGoalHint}` : null,
    options.rawInput,
  ]
    .filter(Boolean)
    .join("\n");

  const language = detectPrimaryLanguage(combinedRaw);
  const langInstruction =
    language === "bn"
      ? "Write slide titles, bullets, and speaker notes in natural, crisp Bangla (বাংলা). Keep technical terms/numbers clear."
      : "Write slide titles, bullets, and speaker notes in crisp, executive English.";

  const { datasets, metrics } = ingestRawData(options.rawInput);
  const themeId = resolveThemeId(options.themeHint, language);

  /* ── Stage 2: Brief & Intent Agent ── */
  await emitProgress(
    onProgress,
    "brief",
    "Brief Agent: দর্শক, লক্ষ্য ও স্লাইড সংখ্যা নির্ধারণ করছে…",
    "Brief Agent: locking audience, goal, arc & slide count…",
  );
  const brief = await callStructured({
    schema: BriefOutputSchema,
    tier: "haiku",
    system: `You are the Brief & Intent Agent for a Presentation AI system.
Determine title, subtitle, audience, goal, durationMin (default ${options.durationMin ?? 15}), tone, best narrative arc ("scqa" | "minto" | "investor_pitch" | "qbr" | "training" | "case_study"), and targetSlideCount (between 5 and 9 slides for crisp quality).
${langInstruction}`,
    prompt: combinedRaw.slice(0, 6000),
  });

  /* ── Stage 3: Insight Extraction Agent (Minto Pyramid) ── */
  await emitProgress(
    onProgress,
    "insights",
    "Insight Agent: মিন্টো পিরামিড ও ডেটা-ভিত্তিক মূল যুক্তি বের করছে…",
    "Insight Agent: extracting Minto pyramid & verified claims…",
  );
  const insights = await callStructured({
    schema: InsightOutputSchema,
    tier: "sonnet",
    system: `You are the Insight Extraction Agent.
Build a Minto Pyramid: one governingThought + 3-5 supportingPillars + ranked claims.
CRITICAL: Never invent numbers. Use ONLY values present in the Dataset Registry or input text, and attach sourceRefs (e.g., "ds1", "brief").
${langInstruction}`,
    prompt: `Brief: ${JSON.stringify(brief)}\n\nDatasets: ${JSON.stringify(datasets)}\n\nVerified Metrics: ${JSON.stringify(metrics)}\n\nRaw Input:\n${options.rawInput.slice(0, 8000)}`,
  });

  /* ── Stage 4: Arc Planner + Slide Spec + Data-Viz + Content Writer ── */
  await emitProgress(
    onProgress,
    "slide_writer",
    "Slide Spec, Data-Viz ও Writer Agent: অ্যাকশন-টাইটেল, চার্ট ও স্পিকার নোটস লিখছে…",
    "Slide Spec, Data-Viz & Content Writer: authoring slides, charts & speaker notes…",
  );
  const slidesResult = await callStructured({
    schema: SlidesOutputSchema,
    tier: "sonnet",
    maxOutputTokens: 3800,
    system: `You are the combined Slide Spec, Data-Viz, and Content Writer Agent.
Generate ${brief.targetSlideCount} sequential slides (slideNumber 1..${brief.targetSlideCount}) following the "${brief.arc}" arc.
HARD RULES:
1. Action Titles: every slide title MUST be a full-sentence claim (max 88 chars), never a vague label.
2. Body Density: bullets blocks must have <= 5 concise items (<= 12 words each).
3. Layout Variety: NEVER use the same layout more than 2 times in a row. Start with "title_hero" and end with "closing_cta".
4. Data Fidelity: If datasets exist, include at least one "chart" block (using exact numeric values from datasets and dataRef="ds1") and one "kpi_row" or "table" block with sourceRefs. Never invent numbers.
5. Speaker Notes: 60-120 words of natural presenter talk track per slide.
${langInstruction}`,
    prompt: `Brief: ${JSON.stringify(brief)}\nInsights: ${JSON.stringify(insights)}\nDatasets: ${JSON.stringify(datasets)}\nVerified Metrics: ${JSON.stringify(metrics)}`,
  });

  const slides: SlideSpec[] = slidesResult.slides.map((s, idx) => ({
    ...s,
    id: s.id || `s${String(idx + 1).padStart(2, "0")}`,
    slideNumber: idx + 1,
  }));

  /* ── Stage 5: Optional Cheap Gemini Flash Image Generation ── */
  if (options.generateImages !== false) {
    await emitProgress(
      onProgress,
      "visuals",
      "Gemini Flash Image Agent: কভার স্লাইডের জন্য ভিজ্যুয়াল তৈরি করছে…",
      "Gemini Flash Image Agent: generating cover illustration (low-cost)…",
    );
    const heroSlide = slides[0];
    if (heroSlide) {
      const img = await generateCheapSlideImage({
        prompt: `Abstract editorial visual representing: ${brief.title} for ${brief.audience}`,
        aspectRatio: "16:9",
      });
      if (img) {
        heroSlide.blocks.push({
          id: `${heroSlide.id}_img`,
          type: "image",
          dataUrl: img.dataUrl,
          alt: img.alt,
          caption: brief.subtitle || brief.title,
        });
      }
    }
  }

  /* ── Stage 6: Consistency & QA Reviewer ── */
  await emitProgress(
    onProgress,
    "qa",
    "QA Reviewer: ওভারফ্লো, কনট্রাস্ট ও তথ্যের মান যাচাই করছে…",
    "QA Reviewer: checking overflow, density, contrast & source coverage…",
  );
  const draftDeck: Omit<DeckIR, "qa"> = {
    deckId: `dk_${crypto.randomUUID().slice(0, 8)}`,
    meta: {
      title: brief.title,
      subtitle: brief.subtitle,
      audience: brief.audience,
      goal: brief.goal,
      durationMin: brief.durationMin,
      tone: brief.tone,
      language,
      arc: brief.arc,
      themeId,
      aspectRatio: "16:9",
      governingThought: insights.governingThought,
      supportingPillars: insights.supportingPillars,
    },
    datasets,
    metrics,
    slides,
  };

  const qa = runDeckQA(draftDeck);
  return DeckIRSchema.parse({ ...draftDeck, qa });
}

/**
 * Surgical per-slide regeneration: updates ONLY the target slide in the Deck IR
 * while preserving all other slides, element IDs, and dataset provenance.
 */
export async function regenerateSingleSlide(params: {
  deck: DeckIR;
  slideNumber: number;
  instruction: string;
}): Promise<DeckIR> {
  const target = params.deck.slides.find((s) => s.slideNumber === params.slideNumber);
  if (!target) {
    throw new Error(`Slide ${params.slideNumber} not found in deck.`);
  }

  const langInstruction =
    params.deck.meta.language === "bn"
      ? "Write in natural, crisp Bangla (বাংলা)."
      : "Write in crisp executive English.";

  const updatedSlide = await callStructured({
    schema: SlideSpecSchema,
    tier: "sonnet",
    system: `You are regenerating ONLY Slide ${params.slideNumber} of an existing presentation.
Preserve id="${target.id}" and slideNumber=${target.slideNumber}.
Keep action title <= 88 chars, concise bullets (<= 5), and use ONLY verified dataset values.
${langInstruction}`,
    prompt: `Deck Title: ${params.deck.meta.title}
Current Slide: ${JSON.stringify(target)}
Datasets: ${JSON.stringify(params.deck.datasets)}
User Revision Instruction: ${params.instruction}`,
  });

  const nextSlides = params.deck.slides.map((s) =>
    s.slideNumber === params.slideNumber
      ? { ...updatedSlide, id: target.id, slideNumber: target.slideNumber }
      : s,
  );

  const nextDraft = { ...params.deck, slides: nextSlides };
  const qa = runDeckQA(nextDraft);
  return DeckIRSchema.parse({ ...nextDraft, qa });
}

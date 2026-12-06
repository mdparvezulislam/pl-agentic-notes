import { NextResponse } from "next/server";
import { generateText } from "ai";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { usageCounters } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { assertPlanAllows, getUsagePeriod } from "@/lib/quotas";
import { handleApiError } from "@/lib/api-response";
import { AppError } from "@/lib/errors";
import { getEnv } from "@/lib/env";
import { getLanguageModel } from "@/lib/ai/provider";

async function transcribeWithFish(audio: Blob, fishUrl: string, apiKey: string, model: string): Promise<string> {
  const upstreamForm = new FormData();
  upstreamForm.append("audio", audio, "speech.webm");
  upstreamForm.append("ignore_timestamps", "true");

  const fishRes = await fetch(`${fishUrl.replace(/\/+$/, "")}/v1/asr`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      model,
    },
    body: upstreamForm,
  });

  if (!fishRes.ok) {
    const errText = await fishRes.text();
    throw new AppError({
      code: "FISH_ASR_ERROR",
      status: 502,
      messageBn: "ভয়েস ট্রান্সক্রিপশন ব্যর্থ হয়েছে।",
      messageEn: `Fish Audio ASR error: ${errText.slice(0, 160)}`,
    });
  }

  const data = (await fishRes.json()) as { text?: string };
  return (data.text ?? "").trim();
}

async function transcribeWithGemini(audio: Blob): Promise<string> {
  const bytes = new Uint8Array(await audio.arrayBuffer());
  const mediaType = audio.type && audio.type.startsWith("audio/") ? audio.type : "audio/webm";
  const { model } = getLanguageModel("fast");

  const { text } = await generateText({
    model,
    maxOutputTokens: 512,
    temperature: 0,
    system:
      "You are an accurate speech-to-text transcriber for Bangladeshi users. " +
      "Auto-detect spoken Bangla (বাংলা), English, or mixed Banglish. " +
      "Write Bangla words in Bengali script and English/technical terms in English. " +
      "Return ONLY the clean transcribed text without quotes, timestamps, or extra commentary. " +
      "If the audio contains only silence or noise, return an empty string.",
    messages: [
      {
        role: "user",
        content: [
          { type: "file", data: bytes, mediaType },
          { type: "text", text: "Transcribe this speech." },
        ],
      },
    ],
  });

  return text.trim();
}

export async function POST(req: Request) {
  try {
    const { user } = await requireUser();
    await assertPlanAllows(user.id, "voice_note");

    const env = getEnv();
    const hasFish = Boolean(env.FISH_API_KEY);
    const hasGemini = Boolean(env.GOOGLE_GENERATIVE_AI_API_KEY);

    if (!hasFish && !hasGemini) {
      throw new AppError({
        code: "VOICE_NOT_CONFIGURED",
        status: 503,
        messageBn: "ভয়েস ট্রান্সক্রিপশন কনফিগার করা নেই। ডিভাইস লাইভ ভয়েস ব্যবহার করুন।",
        messageEn: "Voice transcription API is not configured.",
      });
    }

    const formData = await req.formData();
    const audio = formData.get("audio");
    const durationSec = Math.max(
      1,
      Math.min(300, Math.round(Number(formData.get("durationSec") ?? 3) || 3)),
    );

    if (!(audio instanceof Blob)) {
      throw new AppError({
        code: "MISSING_AUDIO",
        status: 400,
        messageBn: "অডিও পাওয়া যায়নি।",
        messageEn: "Missing audio blob.",
      });
    }

    const provider = hasFish ? "fish" : "gemini";
    const text = hasFish
      ? await transcribeWithFish(audio, env.FISH_API_URL, env.FISH_API_KEY!, env.FISH_ASR_MODEL)
      : await transcribeWithGemini(audio);

    const db = getDb();
    const today = getUsagePeriod();
    await db
      .insert(usageCounters)
      .values({
        userId: user.id,
        period: today,
        kind: "voice_sec",
        used: durationSec,
      })
      .onConflictDoUpdate({
        target: [usageCounters.userId, usageCounters.period, usageCounters.kind],
        set: {
          used: sql`${usageCounters.used} + ${durationSec}`,
          updatedAt: new Date(),
        },
      });

    return NextResponse.json({ text, provider });
  } catch (err) {
    return handleApiError(err);
  }
}

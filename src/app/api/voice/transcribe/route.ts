import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { usageCounters } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { assertPlanAllows, getUsagePeriod } from "@/lib/quotas";
import { handleApiError } from "@/lib/api-response";
import { AppError } from "@/lib/errors";
import { getEnv } from "@/lib/env";

export async function POST(req: Request) {
  try {
    const { user } = await requireUser();
    await assertPlanAllows(user.id, "voice_note");

    const env = getEnv();
    if (!env.FISH_API_KEY) {
      throw new AppError({
        code: "VOICE_NOT_CONFIGURED",
        status: 503,
        messageBn: "Fish Audio API Key কনফিগার করা নেই।",
        messageEn: "Fish Audio API key is not configured.",
      });
    }

    const formData = await req.formData();
    const audio = formData.get("audio");
    const durationSec = Math.max(1, Math.min(300, Number(formData.get("durationSec") ?? 3)));

    if (!(audio instanceof Blob)) {
      throw new AppError({
        code: "MISSING_AUDIO",
        status: 400,
        messageBn: "অডিও পাওয়া যায়নি।",
        messageEn: "Missing audio blob.",
      });
    }

    const upstreamForm = new FormData();
    upstreamForm.append("audio", audio, "speech.webm");
    upstreamForm.append("ignore_timestamps", "true");

    const fishRes = await fetch(`${env.FISH_API_URL.replace(/\/+$/, "")}/v1/asr`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.FISH_API_KEY}`,
        model: env.FISH_ASR_MODEL,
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
    const text = (data.text ?? "").trim();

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

    return NextResponse.json({ text });
  } catch (err) {
    return handleApiError(err);
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-response";

const LinkPreviewSchema = z.object({
  url: z.string().url(),
});

function extractYouTubeId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("youtu.be")) {
      return parsed.pathname.slice(1).split("/")[0] || null;
    }
    if (parsed.hostname.includes("youtube.com")) {
      return parsed.searchParams.get("v");
    }
  } catch {
    return null;
  }
  return null;
}

export async function POST(req: Request) {
  try {
    await requireUser();
    const body = await req.json();
    const { url } = LinkPreviewSchema.parse(body);

    const ytId = extractYouTubeId(url);
    if (ytId) {
      return NextResponse.json({
        url,
        provider: "youtube" as const,
        title: "YouTube Video",
        description: url,
        thumbnailUrl: `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`,
      });
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { "User-Agent": "PLAgenticNotebookBot/1.0" },
      });
      clearTimeout(timeout);
      const html = await res.text();
      const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
      const ogTitleMatch = html.match(/property=["']og:title["'][^>]*content=["']([^"']+)["']/i);
      const ogDescMatch = html.match(/property=["']og:description["'][^>]*content=["']([^"']+)["']/i);
      const ogImgMatch = html.match(/property=["']og:image["'][^>]*content=["']([^"']+)["']/i);

      return NextResponse.json({
        url,
        provider: "web" as const,
        title: ogTitleMatch?.[1] ?? titleMatch?.[1]?.trim() ?? new URL(url).hostname,
        description: ogDescMatch?.[1] ?? url,
        thumbnailUrl: ogImgMatch?.[1],
      });
    } catch {
      return NextResponse.json({
        url,
        provider: "web" as const,
        title: new URL(url).hostname,
        description: url,
      });
    }
  } catch (err) {
    return handleApiError(err);
  }
}

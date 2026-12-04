import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-response";
import { safeFetchText, UnsafeUrlError, parseHttpUrl } from "@/lib/browser/safe-url";

const LinkPreviewSchema = z.object({
  url: z.string().url().max(2000),
});

interface LinkPreview {
  url: string;
  provider: "youtube" | "vimeo" | "web";
  title: string;
  description: string;
  thumbnailUrl?: string;
  faviconUrl?: string;
  siteName?: string;
}

const CACHE_TTL_MS = 60 * 60 * 1000;
const cache = new Map<string, { at: number; value: LinkPreview }>();

function readCache(url: string): LinkPreview | null {
  const entry = cache.get(url);
  if (!entry) return null;
  if (Date.now() - entry.at > CACHE_TTL_MS) {
    cache.delete(url);
    return null;
  }
  return entry.value;
}

function writeCache(url: string, value: LinkPreview): void {
  if (cache.size > 300) {
    // Simple bound: drop the oldest entry.
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(url, { at: Date.now(), value });
}

function extractYouTubeId(url: URL): string | null {
  if (url.hostname === "youtu.be" || url.hostname.endsWith(".youtu.be")) {
    return url.pathname.slice(1).split("/")[0] || null;
  }
  if (/(^|\.)youtube\.com$/.test(url.hostname)) {
    if (url.pathname.startsWith("/shorts/")) return url.pathname.split("/")[2] ?? null;
    return url.searchParams.get("v");
  }
  return null;
}

function extractVimeoId(url: URL): string | null {
  if (/(^|\.)vimeo\.com$/.test(url.hostname)) {
    const match = url.pathname.match(/\/(\d+)/);
    return match?.[1] ?? null;
  }
  return null;
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)));
}

function metaContent(html: string, property: string): string | undefined {
  const patterns = [
    new RegExp(
      `<meta[^>]+(?:property|name)=["']${property}["'][^>]*content=["']([^"']*)["']`,
      "i",
    ),
    new RegExp(
      `<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${property}["']`,
      "i",
    ),
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) return decodeHtmlEntities(match[1]).trim();
  }
  return undefined;
}

function sanitizeUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  try {
    const absolute = new URL(raw);
    if (absolute.protocol !== "http:" && absolute.protocol !== "https:") return undefined;
    return absolute.toString();
  } catch {
    return undefined;
  }
}

function hostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "link";
  }
}

export async function POST(req: Request) {
  try {
    await requireUser();
    const rawBody: unknown = await req.json();
    const { url } = LinkPreviewSchema.parse(rawBody);

    const cached = readCache(url);
    if (cached) return NextResponse.json(cached);

    const parsed = parseHttpUrl(url);

    const youTubeId = extractYouTubeId(parsed);
    if (youTubeId) {
      const preview: LinkPreview = {
        url,
        provider: "youtube",
        title: "YouTube Video",
        description: url,
        thumbnailUrl: `https://img.youtube.com/vi/${youTubeId}/hqdefault.jpg`,
        siteName: "YouTube",
      };
      writeCache(url, preview);
      return NextResponse.json(preview);
    }

    const vimeoId = extractVimeoId(parsed);
    if (vimeoId) {
      const preview: LinkPreview = {
        url,
        provider: "vimeo",
        title: "Vimeo Video",
        description: url,
        siteName: "Vimeo",
      };
      writeCache(url, preview);
      return NextResponse.json(preview);
    }

    try {
      const page = await safeFetchText(url, {
        timeoutMs: 5000,
        maxBytes: 512 * 1024,
      });
      const html = page.text;
      const documentTitle = decodeHtmlEntities(
        html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? "",
      ).trim();
      const title = metaContent(html, "og:title") || documentTitle || hostname(url);
      const description =
        metaContent(html, "og:description") ??
        metaContent(html, "description") ??
        url;
      const image = sanitizeUrl(metaContent(html, "og:image"));
      const icon = sanitizeUrl(
        metaContent(html, "og:image:url") ??
          html.match(/<link[^>]+rel=["'](?:icon|shortcut icon)["'][^>]+href=["']([^"']+)["']/i)?.[1],
      );

      const preview: LinkPreview = {
        url: page.finalUrl,
        provider: "web",
        title: title || hostname(url),
        description,
        thumbnailUrl: image,
        faviconUrl: icon,
        siteName: metaContent(html, "og:site_name"),
      };
      writeCache(url, preview);
      return NextResponse.json(preview);
    } catch (err) {
      if (err instanceof UnsafeUrlError) {
        return NextResponse.json(
          {
            error: {
              code: "UNSAFE_URL",
              message: "This URL cannot be previewed.",
              messageBn: "এই লিংকটি প্রিভিউ করা যাবে না।",
            },
          },
          { status: 400 },
        );
      }
      // Network failures degrade to a minimal preview rather than a hard error.
      const fallback: LinkPreview = {
        url,
        provider: "web",
        title: hostname(url),
        description: url,
      };
      return NextResponse.json(fallback);
    }
  } catch (err) {
    if (err instanceof UnsafeUrlError) {
      return NextResponse.json(
        {
          error: {
            code: "UNSAFE_URL",
            message: err.message,
            messageBn: "এই লিংকটি নিরাপদ নয় বা প্রিভিউ করা যাবে না।",
          },
        },
        { status: 400 },
      );
    }
    return handleApiError(err);
  }
}

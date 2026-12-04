import { lookup } from "node:dns/promises";

/**
 * SSRF guard for server-side fetches (link previews, browser fallback).
 *
 * Pure helpers live here (no DB / no secrets) so they are unit-testable without
 * the server-only runtime guard.
 */

export class UnsafeUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeUrlError";
  }
}

export const MAX_REDIRECTS = 3;
export const DEFAULT_TIMEOUT_MS = 5000;
export const DEFAULT_MAX_BYTES = 512 * 1024;

function parseIpv4(host: string): number[] | null {
  const parts = host.split(".");
  if (parts.length !== 4) return null;
  const numbers: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const value = Number(part);
    if (value > 255) return null;
    numbers.push(value);
  }
  return numbers;
}

function isBlockedIpv4(numbers: number[]): boolean {
  const [a, b] = numbers;
  if (a === 0) return true; // "this" network
  if (a === 10) return true; // private
  if (a === 127) return true; // loopback
  if (a === 169 && b === 254) return true; // link-local + cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // private
  if (a === 192 && b === 168) return true; // private
  if (a === 192 && b === 0) return true; // IETF protocol assignments + TEST-NET-1
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
  if (a === 198 && b === 51) return true; // TEST-NET-2
  if (a === 203 && b === 0) return true; // TEST-NET-3
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast + reserved + broadcast
  return false;
}

function expandIpv6(host: string): string[] | null {
  const clean = host.split("%")[0].toLowerCase();
  if (!clean.includes(":")) return null;
  const doubleColonParts = clean.split("::");
  if (doubleColonParts.length > 2) return null;

  const expandIpv4Tail = (groups: string[]): string[] => {
    if (groups.length === 0) return groups;
    const last = groups[groups.length - 1] ?? "";
    if (!last.includes(".")) return groups;
    const ipv4 = parseIpv4(last);
    if (!ipv4) return groups;
    return [
      ...groups.slice(0, -1),
      ((ipv4[0] << 8) | ipv4[1]).toString(16).padStart(4, "0"),
      ((ipv4[2] << 8) | ipv4[3]).toString(16).padStart(4, "0"),
    ];
  };

  const head = expandIpv4Tail(
    doubleColonParts[0] ? doubleColonParts[0].split(":") : [],
  );
  const tail =
    doubleColonParts.length === 2 && doubleColonParts[1]
      ? expandIpv4Tail(doubleColonParts[1].split(":"))
      : [];
  const missing = 8 - head.length - tail.length;
  if (doubleColonParts.length === 1 && head.length !== 8) return null;
  if (missing < 0) return null;

  const groups = [...head, ...Array.from({ length: missing }, () => "0"), ...tail];
  if (groups.length !== 8) return null;
  return groups.map((group) => group.padStart(4, "0"));
}

function isBlockedIpv6(groups: string[]): boolean {
  const first = Number.parseInt(groups[0], 16);
  const second = Number.parseInt(groups[1], 16);

  // :: and ::1
  if (groups.every((group) => group === "0000")) return true;
  if (groups.slice(0, 7).every((group) => group === "0000") && groups[7] === "0001") return true;

  // IPv4-mapped ::ffff:a.b.c.d and NAT64 64:ff9b::/96
  const mapped = groups.slice(0, 5).every((group) => group === "0000") && groups[5] === "ffff";
  if (mapped) {
    const ipv4 = [
      Number.parseInt(groups[6].slice(0, 2), 16),
      Number.parseInt(groups[6].slice(2), 16),
      Number.parseInt(groups[7].slice(0, 2), 16),
      Number.parseInt(groups[7].slice(2), 16),
    ];
    return isBlockedIpv4(ipv4);
  }

  if (first >= 0xfc00 && first <= 0xfdff) return true; // unique local fc00::/7
  if (first >= 0xfe80 && first <= 0xfebf) return true; // link-local fe80::/10
  if (first >= 0xff00) return true; // multicast
  if (first === 0x2001 && second === 0x0db8) return true; // documentation
  if (first === 0x0064 && second === 0xff9b) return true; // NAT64
  return false;
}

/** True when a literal IP address must never be fetched (private/metadata). */
export function isBlockedAddress(address: string): boolean {
  const clean = address.trim().replace(/^\[/, "").replace(/\]$/, "");
  const ipv4 = parseIpv4(clean);
  if (ipv4) return isBlockedIpv4(ipv4);
  const ipv6 = expandIpv6(clean);
  if (ipv6) return isBlockedIpv6(ipv6);
  // Hostnames are handled by DNS resolution, not here.
  return false;
}

export function isIpLiteral(host: string): boolean {
  const clean = host.replace(/^\[/, "").replace(/\]$/, "");
  return parseIpv4(clean) !== null || expandIpv6(clean) !== null;
}

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata",
  "metadata.google.internal",
  "metadata.azure.com",
  "instance-data",
]);

export function isBlockedHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, "");
  if (!host) return true;
  if (BLOCKED_HOSTNAMES.has(host)) return true;
  if (host.endsWith(".localhost")) return true;
  if (host.endsWith(".local")) return true;
  if (host.endsWith(".internal")) return true;
  if (host.endsWith(".home.arpa")) return true;
  // Ambiguous numeric forms (decimal, octal-ish, hex) can resolve to loopback.
  if (/^(0x[0-9a-f]+|[0-9]+)(\.[0-9]+){0,3}$/i.test(host) && !isIpLiteral(host)) return true;
  if (isIpLiteral(host)) return isBlockedAddress(host);
  return false;
}

/** Validates scheme, credentials and port. Throws `UnsafeUrlError`. */
export function parseHttpUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new UnsafeUrlError("Invalid URL");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new UnsafeUrlError("Only http and https URLs are allowed");
  }
  if (url.username || url.password) {
    throw new UnsafeUrlError("URLs with embedded credentials are not allowed");
  }
  if (url.port && !/^\d{1,5}$/.test(url.port)) {
    throw new UnsafeUrlError("Invalid port");
  }
  if (isBlockedHostname(url.hostname)) {
    throw new UnsafeUrlError("Private or loopback hosts are not allowed");
  }
  return url;
}

/**
 * Validates the URL *and* every address its hostname resolves to. DNS rebinding
 * is mitigated by validating the resolved IPs immediately before the fetch.
 */
export async function assertPublicHttpUrl(raw: string): Promise<URL> {
  const url = parseHttpUrl(raw);
  const host = url.hostname.replace(/^\[/, "").replace(/\]$/, "");

  if (isIpLiteral(host)) {
    if (isBlockedAddress(host)) {
      throw new UnsafeUrlError("Private or loopback IP addresses are not allowed");
    }
    return url;
  }

  let addresses: { address: string; family: number }[];
  try {
    addresses = await lookup(host, { all: true, verbatim: true });
  } catch {
    throw new UnsafeUrlError("Could not resolve hostname");
  }

  if (addresses.length === 0) throw new UnsafeUrlError("Could not resolve hostname");
  for (const entry of addresses) {
    if (isBlockedAddress(entry.address)) {
      throw new UnsafeUrlError("Host name resolves to a private address");
    }
  }
  return url;
}

export interface SafeFetchResult {
  finalUrl: string;
  status: number;
  contentType: string;
  text: string;
  bytes: number;
}

/** Cap-reading helper so a hostile server cannot exhaust memory. */
async function readCapped(
  response: Response,
  maxBytes: number,
): Promise<{ bytes: Uint8Array; truncated: boolean }> {
  if (!response.body) return { bytes: new Uint8Array(), truncated: false };
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  let truncated = false;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      const remaining = Math.max(0, maxBytes - (total - value.byteLength));
      chunks.push(value.slice(0, remaining));
      truncated = true;
      await reader.cancel().catch(() => undefined);
      break;
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(Math.min(total, maxBytes));
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { bytes, truncated };
}

/**
 * Fetches a public http(s) URL with SSRF protection, a hard timeout and a byte
 * cap. Redirects are re-validated at every hop.
 */
export async function safeFetchText(
  rawUrl: string,
  opts: { timeoutMs?: number; maxBytes?: number; userAgent?: string } = {},
): Promise<SafeFetchResult> {
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxBytes = opts.maxBytes ?? DEFAULT_MAX_BYTES;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let currentUrl = rawUrl;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      await assertPublicHttpUrl(currentUrl);
      const response = await fetch(currentUrl, {
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": opts.userAgent ?? "PLAgenticNotebookBot/1.0",
          Accept: "text/html,application/xhtml+xml,text/plain;q=0.8,*/*;q=0.5",
        },
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location) {
          throw new UnsafeUrlError(`Redirect without a location header (${response.status})`);
        }
        currentUrl = new URL(location, currentUrl).toString();
        continue;
      }

      const contentType = response.headers.get("content-type") ?? "";
      const { bytes } = await readCapped(response, maxBytes);
      const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
      return {
        finalUrl: currentUrl,
        status: response.status,
        contentType,
        text,
        bytes: bytes.byteLength,
      };
    }
    throw new UnsafeUrlError("Too many redirects");
  } catch (err) {
    if (err instanceof UnsafeUrlError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new UnsafeUrlError("Request timed out");
    }
    throw new UnsafeUrlError(err instanceof Error ? err.message : "Fetch failed");
  } finally {
    clearTimeout(timer);
  }
}

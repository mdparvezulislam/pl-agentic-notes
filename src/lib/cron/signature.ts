import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * CloudHike Jobs callback signature verification.
 *
 * Header format (accepted):
 *   x-cloudhike-signature: t=<unix-seconds>,v1=<hex hmac>
 *   x-cloudhike-signature: sha256=<hex hmac>  (uses x-cloudhike-timestamp)
 *   x-cloudhike-signature: <hex hmac>         (uses x-cloudhike-timestamp)
 *
 * The signed payload is `<timestamp>.<raw body>` HMAC-SHA256'd with
 * JOBS_API_KEY (falls back to JOBS_TASK_SECRET). Stale timestamps are rejected
 * to block replay attacks. Uses constant-time comparison.
 */

const DEFAULT_TOLERANCE_SECONDS = 300;

export interface SignatureHeaders {
  signature: string | null;
  timestamp?: string | null;
}

export function computeCloudHikeSignature(
  secret: string,
  timestamp: number | string,
  rawBody: string,
): string {
  return createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
}

export function parseSignatureHeader(
  header: string | null,
  timestampHeader: string | null,
): { timestamp: number | null; signature: string | null } {
  if (!header) return { timestamp: null, signature: null };
  const value = header.trim();

  if (value.includes("=")) {
    const parts = Object.fromEntries(
      value
        .split(",")
        .map((item) => item.trim().split("="))
        .filter((pair): pair is [string, string] => pair.length === 2)
        .map(([key, raw]) => [key, raw]),
    );
    const timestampRaw = parts.t ?? timestampHeader ?? null;
    const signature =
      parts.v1 ?? parts.sha256 ?? parts.signature ?? parts.sig ?? null;
    const timestamp = timestampRaw !== null ? Number(timestampRaw) : null;
    return {
      timestamp: timestamp !== null && Number.isFinite(timestamp) ? timestamp : null,
      signature,
    };
  }

  const timestampRaw = timestampHeader ?? null;
  const timestamp = timestampRaw !== null ? Number(timestampRaw) : null;
  return {
    timestamp: timestamp !== null && Number.isFinite(timestamp) ? timestamp : null,
    signature: value,
  };
}

function safeEqualHex(a: string, b: string): boolean {
  if (!/^[0-9a-f]+$/i.test(a) || !/^[0-9a-f]+$/i.test(b)) return false;
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");
  if (left.length === 0 || left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function verifyCloudHikeSignature(params: {
  headers: SignatureHeaders;
  rawBody: string;
  secret: string | null;
  toleranceSeconds?: number;
  now?: number;
}): boolean {
  const { headers, rawBody, secret } = params;
  if (!secret) return false; // fail closed: no secret configured → reject

  const { timestamp, signature } = parseSignatureHeader(headers.signature, headers.timestamp ?? null);
  if (timestamp === null || !signature) return false;

  const nowSeconds = Math.floor((params.now ?? Date.now()) / 1000);
  const tolerance = params.toleranceSeconds ?? DEFAULT_TOLERANCE_SECONDS;
  if (Math.abs(nowSeconds - timestamp) > tolerance) return false;

  const expected = computeCloudHikeSignature(secret, timestamp, rawBody);
  return safeEqualHex(expected, signature);
}

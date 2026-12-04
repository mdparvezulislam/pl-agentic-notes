import { describe, expect, it } from "vitest";
import {
  computeCloudHikeSignature,
  parseSignatureHeader,
  verifyCloudHikeSignature,
} from "@/lib/cron/signature";

const SECRET = "test-jobs-api-key-value";
const BODY = JSON.stringify({ taskId: "task-123" });
const NOW = 1_800_000_000_000; // fixed "now" in ms
const NOW_SECONDS = Math.floor(NOW / 1000);

describe("CloudHike Jobs signature verification", () => {
  it("computes an HMAC over <timestamp>.<body>", () => {
    const signature = computeCloudHikeSignature(SECRET, NOW_SECONDS, BODY);
    expect(signature).toMatch(/^[0-9a-f]{64}$/);
    // Deterministic for the same inputs.
    expect(computeCloudHikeSignature(SECRET, NOW_SECONDS, BODY)).toBe(signature);
    // Body changes invalidate it.
    expect(computeCloudHikeSignature(SECRET, NOW_SECONDS, `${BODY} `)).not.toBe(signature);
  });

  it("parses the t=…,v1=… header format", () => {
    const signature = computeCloudHikeSignature(SECRET, NOW_SECONDS, BODY);
    const parsed = parseSignatureHeader(`t=${NOW_SECONDS},v1=${signature}`, null);
    expect(parsed).toEqual({ timestamp: NOW_SECONDS, signature });
  });

  it("accepts a valid signed request inside the tolerance window", () => {
    const signature = computeCloudHikeSignature(SECRET, NOW_SECONDS, BODY);
    expect(
      verifyCloudHikeSignature({
        headers: { signature: `t=${NOW_SECONDS},v1=${signature}`, timestamp: null },
        rawBody: BODY,
        secret: SECRET,
        now: NOW,
      }),
    ).toBe(true);
  });

  it("rejects stale timestamps (replay protection)", () => {
    const stale = NOW_SECONDS - 301;
    const signature = computeCloudHikeSignature(SECRET, stale, BODY);
    expect(
      verifyCloudHikeSignature({
        headers: { signature: `t=${stale},v1=${signature}`, timestamp: null },
        rawBody: BODY,
        secret: SECRET,
        now: NOW,
      }),
    ).toBe(false);
  });

  it("rejects a wrong secret, tampered body or missing signature", () => {
    const signature = computeCloudHikeSignature(SECRET, NOW_SECONDS, BODY);
    expect(
      verifyCloudHikeSignature({
        headers: { signature: `t=${NOW_SECONDS},v1=${signature}`, timestamp: null },
        rawBody: `${BODY} tampered`,
        secret: SECRET,
        now: NOW,
      }),
    ).toBe(false);
    expect(
      verifyCloudHikeSignature({
        headers: { signature: `t=${NOW_SECONDS},v1=${signature}`, timestamp: null },
        rawBody: BODY,
        secret: "other-secret",
        now: NOW,
      }),
    ).toBe(false);
    expect(
      verifyCloudHikeSignature({
        headers: { signature: null, timestamp: null },
        rawBody: BODY,
        secret: SECRET,
        now: NOW,
      }),
    ).toBe(false);
  });

  it("fails closed when no secret is configured", () => {
    const signature = computeCloudHikeSignature(SECRET, NOW_SECONDS, BODY);
    expect(
      verifyCloudHikeSignature({
        headers: { signature: `t=${NOW_SECONDS},v1=${signature}`, timestamp: null },
        rawBody: BODY,
        secret: null,
        now: NOW,
      }),
    ).toBe(false);
  });
});

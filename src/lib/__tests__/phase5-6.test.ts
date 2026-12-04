import { describe, expect, it } from "vitest";
import { computePlanExpiry } from "@/lib/billing/plan";

describe("Phase 5-6 billing & expiry helpers", () => {
  it("computes monthly (30d) and yearly (365d) plan expiration dates", () => {
    const base = new Date("2026-12-01T00:00:00Z");
    const monthly = computePlanExpiry("monthly", base);
    const yearly = computePlanExpiry("yearly", base);

    expect(Math.round((monthly.getTime() - base.getTime()) / (24 * 60 * 60 * 1000))).toBe(30);
    expect(Math.round((yearly.getTime() - base.getTime()) / (24 * 60 * 60 * 1000))).toBe(365);
  });
});

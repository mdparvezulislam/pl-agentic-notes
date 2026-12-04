import { describe, expect, it } from "vitest";
import {
  buildPlanCards,
  formatBdt,
  formatUsd,
  isPlanEntitled,
  isProActive,
  toBanglaDigits,
  type PlanLimitsLike,
  type PlanPricing,
} from "@/lib/billing/plans";
import { computePlanExpiry } from "@/lib/billing/plan";

const pricing: PlanPricing = {
  free: 0,
  monthly: 5,
  yearly: 39.99,
  currency: "USD",
  monthlyBdt: 149,
  yearlyBdt: 999,
};

const limits: Record<"free" | "monthly" | "yearly", PlanLimitsLike> = {
  free: {
    maxNotebooks: 2,
    monthlyAiActions: 5,
    monthlyAiPages: 0,
    maxSchedules: 0,
    monthlyVoiceSeconds: 600,
    monthlyBrowserSeconds: 600,
  },
  monthly: {
    maxNotebooks: Number.POSITIVE_INFINITY,
    monthlyAiActions: 5000,
    monthlyAiPages: 20,
    maxSchedules: 5,
    monthlyVoiceSeconds: 7200,
    monthlyBrowserSeconds: 3600,
  },
  yearly: {
    maxNotebooks: Number.POSITIVE_INFINITY,
    monthlyAiActions: 8000,
    monthlyAiPages: 30,
    maxSchedules: 10,
    monthlyVoiceSeconds: 10800,
    monthlyBrowserSeconds: 7200,
  },
};

describe("plan entitlements", () => {
  it("treats only unexpired monthly/yearly plans as active", () => {
    const future = new Date(Date.now() + 86_400_000);
    const past = new Date(Date.now() - 86_400_000);
    expect(isProActive({ plan: "free", planExpiresAt: null })).toBe(false);
    expect(isProActive({ plan: "monthly", planExpiresAt: null })).toBe(true);
    expect(isProActive({ plan: "yearly", planExpiresAt: future })).toBe(true);
    expect(isProActive({ plan: "monthly", planExpiresAt: past })).toBe(false);
    expect(isPlanEntitled("yearly", future.toISOString())).toBe(true);
    expect(isPlanEntitled("yearly", past.toISOString())).toBe(false);
    expect(isPlanEntitled("free", null)).toBe(false);
  });

  it("computes plan expiry from the shared billing helper", () => {
    const from = new Date("2026-01-01T00:00:00Z");
    expect(computePlanExpiry("monthly", from).toISOString()).toBe("2026-01-31T00:00:00.000Z");
    expect(computePlanExpiry("yearly", from).toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });

  it("builds exactly three pricing cards with the documented limits", () => {
    const cards = buildPlanCards(pricing, limits);
    expect(cards.map((card) => card.id)).toEqual(["free", "monthly", "yearly"]);

    const [free, monthly, yearly] = cards;
    expect(free.priceUsd).toBe(0);
    expect(free.features.join(" ")).toContain("2 notebooks");
    expect(free.features.join(" ")).toContain("5 AI actions");

    expect(monthly.priceUsd).toBe(5);
    expect(monthly.interval).toBe("month");
    expect(monthly.features.join(" ")).toContain("20 AI-generated pages");

    expect(yearly.priceUsd).toBe(39.99);
    expect(yearly.interval).toBe("year");
    expect(yearly.highlighted).toBe(true);
    expect(yearly.badge).toBe("Best Value");
    expect(yearly.features.join(" ")).toContain("30 AI-generated pages");
    // $60/yr vs $39.99 → 33% saving
    expect(yearly.savingsPct).toBe(33);
  });

  it("never advertises unlimited AI", () => {
    const cards = buildPlanCards(pricing, limits);
    for (const card of cards) {
      expect(card.features.join(" ").toLowerCase()).not.toContain("unlimited ai");
      expect(card.featuresBn.join(" ")).not.toContain("আনলিমিটেড AI");
    }
  });
});

describe("pricing formatting", () => {
  it("formats USD without trailing cents for whole dollars", () => {
    expect(formatUsd(5)).toBe("$5");
    expect(formatUsd(39.99)).toBe("$39.99");
  });

  it("formats BDT and Bangla digits", () => {
    expect(formatBdt(149)).toBe("৳149");
    expect(toBanglaDigits("5 AI / 20 pages")).toBe("৫ AI / ২০ pages");
    expect(toBanglaDigits(8000)).toBe("৮০০০");
  });
});

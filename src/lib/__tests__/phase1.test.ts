import { describe, expect, it, vi } from "vitest";
import { COVER_PRESETS, PAGE_TEMPLATES, TEMPLATE_CATEGORIES } from "@/lib/notebooks/templates";
import { PLAN_LIMITS, getTodayDhaka } from "@/lib/quotas";

vi.mock("server-only", () => ({}));

describe("Phase 1 templates and quotas", () => {
  it("provides 16 cover presets and categorized templates", () => {
    expect(COVER_PRESETS.length).toBe(16);
    expect(PAGE_TEMPLATES.length).toBeGreaterThanOrEqual(16);
    for (const cat of TEMPLATE_CATEGORIES) {
      expect(PAGE_TEMPLATES.some((t) => t.category === cat)).toBe(true);
    }
  });

  it("defines plan limits and Dhaka date key", () => {
    expect(PLAN_LIMITS.free.maxNotebooks).toBe(2);
    expect(PLAN_LIMITS.free.monthlyAiActions).toBe(5);
    expect(PLAN_LIMITS.monthly.maxNotebooks).toBe(Infinity);
    expect(getTodayDhaka()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

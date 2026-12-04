import { describe, expect, it } from "vitest";
import {
  CronParseError,
  describeCron,
  isValidCron,
  isValidTimeZone,
  nextRunAt,
  nextRuns,
  parseCron,
  zonedTimeToUtc,
  zonedParts,
} from "@/lib/cron/cron-expr";

describe("cron expression parser", () => {
  it("parses wildcards and step values", () => {
    const parsed = parseCron("*/15 0-6/2 1,15 * 1-5");
    expect(parsed.minutes).toEqual([0, 15, 30, 45]);
    expect(parsed.hours).toEqual([0, 2, 4, 6]);
    expect(parsed.daysOfMonth).toEqual([1, 15]);
    expect(parsed.months).toHaveLength(12);
    expect(parsed.daysOfWeek).toEqual([1, 2, 3, 4, 5]);
    expect(parsed.domWildcard).toBe(false);
    expect(parsed.dowWildcard).toBe(false);
  });

  it("normalises day-of-week 7 to Sunday", () => {
    expect(parseCron("0 2 * * 7").daysOfWeek).toEqual([0]);
    expect(parseCron("0 2 * * 0,7").daysOfWeek).toEqual([0]);
  });

  it("rejects malformed expressions", () => {
    expect(isValidCron("0 2 * *")).toBe(false);
    expect(isValidCron("60 2 * * *")).toBe(false);
    expect(isValidCron("0 24 * * *")).toBe(false);
    expect(isValidCron("0 2 0 * *")).toBe(false);
    expect(isValidCron("0 2 * 13 *")).toBe(false);
    expect(isValidCron("*/0 * * * *")).toBe(false);
    expect(isValidCron("A B C D E")).toBe(false);
    expect(() => parseCron("0 2 * *")).toThrow(CronParseError);
  });

  it("validates timezones", () => {
    expect(isValidTimeZone("Asia/Dhaka")).toBe(true);
    expect(isValidTimeZone("UTC")).toBe(true);
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
  });
});

describe("nextRunAt", () => {
  it("finds the next daily 8:00 AM Asia/Dhaka occurrence (UTC+6)", () => {
    const from = new Date("2026-12-05T01:30:00Z"); // 7:30 AM Dhaka
    const next = nextRunAt("0 8 * * *", "Asia/Dhaka", from);
    expect(next?.toISOString()).toBe("2026-12-05T02:00:00.000Z");
  });

  it("rolls to the next day when the time already passed", () => {
    const from = new Date("2026-12-05T03:00:00Z"); // 9:00 AM Dhaka
    const next = nextRunAt("0 8 * * *", "Asia/Dhaka", from);
    expect(next?.toISOString()).toBe("2026-12-06T02:00:00.000Z");
  });

  it("supports weekly schedules", () => {
    const from = new Date("2026-12-05T00:00:00Z"); // Saturday
    const next = nextRunAt("0 8 * * 1", "Asia/Dhaka", from);
    // Monday 2026-12-07 8:00 AM Dhaka = 02:00Z
    expect(next?.toISOString()).toBe("2026-12-07T02:00:00.000Z");
  });

  it("matches every minute cadence", () => {
    const from = new Date("2026-12-05T00:00:30Z");
    const next = nextRunAt("* * * * *", "UTC", from);
    expect(next?.toISOString()).toBe("2026-12-05T00:01:00.000Z");
  });

  it("returns multiple upcoming runs in order", () => {
    const runs = nextRuns("0 8 * * *", "Asia/Dhaka", new Date("2026-12-05T00:00:00Z"), 3);
    expect(runs.map((date) => date.toISOString())).toEqual([
      "2026-12-05T02:00:00.000Z",
      "2026-12-06T02:00:00.000Z",
      "2026-12-07T02:00:00.000Z",
    ]);
  });

  it("handles UTC timezone without drift", () => {
    const next = nextRunAt("30 5 * * *", "UTC", new Date("2026-01-01T00:00:00Z"));
    expect(next?.toISOString()).toBe("2026-01-01T05:30:00.000Z");
  });
});

describe("timezone conversion", () => {
  it("converts a Dhaka wall clock to the right UTC instant", () => {
    const utc = zonedTimeToUtc(
      { year: 2026, month: 12, day: 5, hour: 8, minute: 0 },
      "Asia/Dhaka",
    );
    expect(utc?.toISOString()).toBe("2026-12-05T02:00:00.000Z");
  });

  it("round-trips zoned parts", () => {
    const instant = new Date("2026-06-15T12:34:00Z");
    const parts = zonedParts(instant, "Asia/Dhaka");
    expect(parts).toMatchObject({ year: 2026, month: 6, day: 15, hour: 18, minute: 34 });
  });
});

describe("describeCron", () => {
  it("humanises common patterns", () => {
    expect(describeCron("0 8 * * *", "Asia/Dhaka")).toContain("Every day at 8:00 AM");
    expect(describeCron("0 20 * * *", "Asia/Dhaka")).toContain("Every day at 8:00 PM");
    expect(describeCron("0 8 * * 1", "Asia/Dhaka")).toContain("Every Monday at 8:00 AM");
    expect(describeCron("*/15 * * * *", "Asia/Dhaka")).toContain("Every 15 minutes");
    expect(describeCron("* * * * *", "Asia/Dhaka")).toContain("Every minute");
    expect(describeCron("0 * * * *", "Asia/Dhaka")).toContain("Every hour");
  });

  it("falls back to the raw expression when unparsable", () => {
    expect(describeCron("not-a-cron")).toBe("not-a-cron");
  });
});

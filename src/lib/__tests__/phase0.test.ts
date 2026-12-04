import { describe, expect, it, vi } from "vitest";
import { ElementContentSchema, ElementStyleSchema } from "@/lib/notebooks/elements";

vi.mock("server-only", () => ({}));

describe("Phase 0 schemas and env", () => {
  it("validates text and sticky element content", () => {
    const text = ElementContentSchema.parse({
      kind: "text",
      text: "বাংলা এবং English নোট",
      lang: "bn",
    });
    expect(text.kind).toBe("text");

    const style = ElementStyleSchema.parse({
      stickyColor: "yellow",
      fontFamily: "bn",
      fontSize: 18,
    });
    expect(style.stickyColor).toBe("yellow");
  });

  it("rejects invalid element kind", () => {
    const res = ElementContentSchema.safeParse({ kind: "unknown_kind" });
    expect(res.success).toBe(false);
  });

  it("parses default server env safely", async () => {
    const { getEnv } = await import("@/lib/env");
    const parsed = getEnv({});
    expect(parsed.APP_ROLE).toBe("all");
    expect(parsed.NEXT_PUBLIC_APP_URL).toBe("http://localhost:3000");
    expect(parsed.PLAN_MONTHLY_USD).toBe(5);
    expect(parsed.PLAN_YEARLY_USD).toBe(39.99);
    expect(parsed.BKASH_ENABLED).toBe(false);
  });
});

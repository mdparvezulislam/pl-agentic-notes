import { describe, expect, it, vi } from "vitest";
import { isBrowserbaseConfigured } from "@/lib/browser/browserbase";

vi.mock("server-only", () => ({}));

describe("Phase 4 voice & browserbase config", () => {
  it("detects unconfigured Browserbase safely without throwing", () => {
    const prevKey = process.env.BROWSERBASE_API_KEY;
    const prevProj = process.env.BROWSERBASE_PROJECT_ID;
    delete process.env.BROWSERBASE_API_KEY;
    delete process.env.BROWSERBASE_PROJECT_ID;
    expect(isBrowserbaseConfigured()).toBe(false);
    process.env.BROWSERBASE_API_KEY = prevKey;
    process.env.BROWSERBASE_PROJECT_ID = prevProj;
  });
});

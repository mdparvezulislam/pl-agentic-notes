import { describe, expect, it } from "vitest";
import {
  AGENT_MAX_OUTPUT_TOKENS,
  AGENT_MODES,
  BROWSER_RUN_SECONDS,
  MAX_PAGES_PER_RUN,
  MAX_TURNS_BY_MODE,
  TIER_BY_MODE,
  isAgentMode,
  isFinalTurn,
  maxTurnsForMode,
  tierForMode,
} from "@/lib/ai/budget";

describe("agent run configuration", () => {
  it("maps modes to the required maxTurns budget", () => {
    expect(MAX_TURNS_BY_MODE).toEqual({ chat: 4, write: 8, browser: 12 });
    expect(maxTurnsForMode("chat")).toBe(4);
    expect(maxTurnsForMode("write")).toBe(8);
    expect(maxTurnsForMode("browser")).toBe(12);
  });

  it("routes tiers per mode and keeps a bounded output cap", () => {
    expect(tierForMode("chat")).toBe("haiku");
    expect(tierForMode("write")).toBe("sonnet");
    expect(tierForMode("browser")).toBe("sonnet");
    expect(AGENT_MAX_OUTPUT_TOKENS).toBe(2048);
    expect(TIER_BY_MODE.browser).toBe("sonnet");
  });

  it("validates agent modes", () => {
    expect(AGENT_MODES).toEqual(["chat", "write", "browser"]);
    expect(isAgentMode("write")).toBe(true);
    expect(isAgentMode("research")).toBe(false);
    expect(isAgentMode(null)).toBe(false);
  });

  it("knows the final turn for a mode", () => {
    expect(isFinalTurn(2, "chat")).toBe(false);
    expect(isFinalTurn(3, "chat")).toBe(true);
    expect(isFinalTurn(11, "browser")).toBe(true);
  });

  it("keeps the browser/page safety constants stable", () => {
    expect(BROWSER_RUN_SECONDS).toBe(30);
    expect(MAX_PAGES_PER_RUN).toBe(8);
  });
});

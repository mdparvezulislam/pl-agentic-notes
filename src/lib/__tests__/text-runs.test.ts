import { describe, expect, it } from "vitest";
import {
  applyStyleToTextRange,
  clearRunStyleKey,
  getEffectiveRuns,
} from "@/lib/notebooks/text-runs";

describe("rich text runs helper", () => {
  it("applies color and font size only to the selected character range", () => {
    const text = "Hello Bangla World";
    const colored = applyStyleToTextRange(text, undefined, 6, 12, { color: "#DC2626" });

    expect(colored).toEqual([
      { text: "Hello " },
      { text: "Bangla", color: "#DC2626" },
      { text: " World" },
    ]);

    const resized = applyStyleToTextRange(text, colored, 6, 12, { fontSize: 24 });
    expect(resized).toEqual([
      { text: "Hello " },
      { text: "Bangla", color: "#DC2626", fontSize: 24 },
      { text: " World" },
    ]);
  });

  it("merges adjacent runs when styles match and clears per-run overrides cleanly", () => {
    const text = "One Two";
    const runs = applyStyleToTextRange(text, undefined, 0, 3, { color: "#2563EB" });
    const cleared = clearRunStyleKey(text, runs, "color");
    expect(cleared).toBeUndefined();
    expect(getEffectiveRuns(text, cleared)).toEqual([{ text: "One Two" }]);
  });
});

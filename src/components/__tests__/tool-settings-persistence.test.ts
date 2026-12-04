import { describe, expect, it } from "vitest";
import {
  parseStoredToolSettings,
  sanitizePersistedToolSettings,
  toPersistedToolSettings,
} from "@/components/workspace/tool-settings-persistence";
import type { NotebookToolSettings } from "@/store/use-notebook-doc";

const TOOL_SETTINGS: NotebookToolSettings = {
  pen: { color: "#f4ede1", strokeWidth: 4, opacity: 1 },
  pencil: { color: "#4a4239", strokeWidth: 2.5, opacity: 0.85 },
  highlighter: { color: "#FACC15", strokeWidth: 16, opacity: 0.35 },
  eraser: { strokeWidth: 20 },
  shape: { color: "#2563EB", strokeWidth: 2, opacity: 1 },
  text: { color: "#f4ede1", fontSize: 20, fontFamily: "bn" },
};

describe("tool settings persistence", () => {
  it("serialises the live store shape for localStorage + /api/settings", () => {
    const payload = toPersistedToolSettings(TOOL_SETTINGS, "pink");
    expect(payload.pen).toEqual({ color: "#f4ede1", strokeWidth: 4, opacity: 1 });
    expect(payload.eraser).toEqual({ strokeWidth: 20 });
    expect(payload.text).toEqual({ color: "#f4ede1", fontSize: 20 });
    expect(payload.sticky).toEqual({ color: "pink" });
  });

  it("sanitises untrusted blobs and drops junk fields", () => {
    const clean = sanitizePersistedToolSettings({
      pen: { color: " #123456 ", strokeWidth: 3, opacity: 2, evil: "x" },
      text: { fontSize: 18 },
      sticky: { color: "blue" },
      broken: "nope",
      empty: {},
    });
    expect(clean).toEqual({
      pen: { color: "#123456", strokeWidth: 3, opacity: 2 },
      text: { fontSize: 18 },
      sticky: { color: "blue" },
    });
  });

  it("returns null for invalid JSON and non-objects", () => {
    expect(parseStoredToolSettings(null)).toBeNull();
    expect(parseStoredToolSettings("{not json")).toBeNull();
    expect(parseStoredToolSettings("null")).toBeNull();
    expect(parseStoredToolSettings('["a"]')).toBeNull();
    expect(parseStoredToolSettings('{"pen":{"strokeWidth":5}}')).toEqual({
      pen: { strokeWidth: 5 },
    });
  });
});

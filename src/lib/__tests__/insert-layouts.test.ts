import { describe, expect, it } from "vitest";
import { ElementContentSchema, ElementStyleSchema } from "@/lib/notebooks/elements";
import { PAGE_HEIGHT, PAGE_WIDTH } from "@/lib/notebooks/geometry";
import { boxesOverlap } from "@/lib/notebooks/placement";
import {
  INSERT_LAYOUT_PRESETS,
  buildInsertLayoutElements,
  findNextSpaceY,
  positionLayoutInPageSpace,
} from "@/lib/notebooks/insert-layouts";

describe("insert-layouts", () => {
  it("builds valid, non-overlapping, in-bounds elements for every unique preset", () => {
    expect(INSERT_LAYOUT_PRESETS.length).toBeGreaterThanOrEqual(42);
    const seenIds = new Set<string>();

    for (const preset of INSERT_LAYOUT_PRESETS) {
      expect(seenIds.has(preset.id)).toBe(false);
      seenIds.add(preset.id);

      const elements = buildInsertLayoutElements(preset.id, "page-1", 1);
      expect(elements.length).toBeGreaterThan(0);

      for (let i = 0; i < elements.length; i++) {
        const el = elements[i];
        expect(el.pageId).toBe("page-1");
        expect(el.x).toBeGreaterThanOrEqual(0);
        expect(el.y).toBeGreaterThanOrEqual(0);
        expect(el.x + el.width).toBeLessThanOrEqual(PAGE_WIDTH);
        expect(el.y + el.height).toBeLessThanOrEqual(PAGE_HEIGHT);
        expect(() => ElementContentSchema.parse(el.content)).not.toThrow();
        expect(() => ElementStyleSchema.parse(el.style)).not.toThrow();

        for (let j = i + 1; j < elements.length; j++) {
          expect(boxesOverlap(el, elements[j], 2)).toBe(false);
        }
      }
    }
  });

  it("replaces placeholder slots cleanly via slotValues for AI and voice fill", () => {
    const filled = buildInsertLayoutElements(
      "campaign_planner",
      "page-1",
      1,
      "agent",
      undefined,
      {
        heading: "Sneaker Launch — Facebook Ads Plan",
        texts: ["Dhaka Youth 18-30", "Flat 25% Launch Offer"],
        lists: [{ items: [{ text: "Install Meta CAPI", checked: true }] }],
        tables: [{ rows: [["Ad Set", "Budget"], ["Retargeting", "৳1500"]] }],
      },
    );

    expect(filled[0].content).toEqual({
      kind: "text",
      text: "Sneaker Launch — Facebook Ads Plan",
      lang: "bn",
    });
    expect(filled[1].content.kind).toBe("sticky");
    if (filled[1].content.kind === "sticky") {
      expect(filled[1].content.text).toBe("Dhaka Youth 18-30");
    }
    const listEl = filled.find((e) => e.type === "list");
    expect(listEl?.content.kind).toBe("list");
    if (listEl?.content.kind === "list") {
      expect(listEl.content.items[0]?.text).toBe("Install Meta CAPI");
    }
    const tableEl = filled.find((e) => e.type === "table");
    expect(tableEl?.content.kind).toBe("table");
    if (tableEl?.content.kind === "table") {
      expect(tableEl.content.rows[1]?.[0]).toBe("Retargeting");
    }
  });

  it("supports Bangla formal application & BD CV slot replacement for voice/AI fill", () => {
    const app = buildInsertLayoutElements(
      "bangla_application",
      "page-2",
      1,
      "agent",
      undefined,
      {
        heading: "ছুটির আবেদন — ঢাকা কলেজ",
        texts: [
          "তারিখ: ০৬ ডিসেম্বর ২০২৬\nবরাবর, অধ্যক্ষ, ঢাকা কলেজ\nবিষয়: ৩ দিনের ছুটির আবেদন।",
          "জনাব, বিনীত নিবেদন এই যে পারিবারিক কারণে ছুটি প্রয়োজন।",
          "বিনীত নিবেদক,\nরাফি আহমেদ",
        ],
      },
    );
    expect(app[0].content.kind === "text" && app[0].content.text).toBe(
      "ছুটির আবেদন — ঢাকা কলেজ",
    );
    expect(app[1].type).toBe("divider");
    expect(app[2].content.kind === "text" && app[2].content.text).toContain("ঢাকা কলেজ");
    expect(app[3].content.kind === "text" && app[3].content.text).toContain("পারিবারিক কারণে");
  });

  it("places a layout in the next open vertical space below existing elements", () => {
    const existing = [{ y: 64, height: 140 }]; // ends at 204
    expect(findNextSpaceY(existing)).toBe(228);

    const layout = buildInsertLayoutElements("mind_map", "page-1", 2);
    const { placed, needsNewPage } = positionLayoutInPageSpace(layout, existing);

    expect(needsNewPage).toBe(false);
    expect(Math.min(...placed.map((e) => e.y))).toBe(228);
  });

  it("requests a new page when remaining vertical space is too small", () => {
    const existing = [{ y: 64, height: 820 }]; // ends at 884
    const layout = buildInsertLayoutElements("cornell_notes", "page-1", 2);
    const { needsNewPage } = positionLayoutInPageSpace(layout, existing);

    expect(needsNewPage).toBe(true);
  });
});

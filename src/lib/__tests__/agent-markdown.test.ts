import { describe, expect, it } from "vitest";
import {
  markdownToElements,
  markdownToRawElements,
  splitLongText,
} from "@/lib/notebooks/element-factory";
import type { CanvasElement } from "@/store/use-notebook-doc";

const PAGE_ID = "page-test";

function typesOf(elements: CanvasElement[]): string[] {
  return elements.map((element) => element.type);
}

describe("agent markdown → notebook elements", () => {
  it("converts headings, lists, tables, code, equations, quotes and dividers", () => {
    const markdown = [
      "# সালোকসংশ্লেষণ",
      "",
      "গাছের পাতা সূর্যের আলো ব্যবহার করে খাদ্য তৈরি করে।",
      "",
      "## ধাপগুলো",
      "- সূর্যালোক শোষণ",
      "- ক্লোরোফিল",
      "1. প্রথম ধাপ",
      "",
      "> এটা একটি উদ্ধৃতি",
      "",
      "| রাশি | একক |",
      "| :--- | ---: |",
      "| ভর | kg |",
      "| সময় | s |",
      "",
      "```ts",
      "const ok = true;",
      "```",
      "",
      "$$",
      "E = mc^2",
      "$$",
      "",
      "---",
    ].join("\n");

    const elements = markdownToRawElements(markdown, PAGE_ID);
    const types = typesOf(elements);

    expect(types.filter((type) => type === "text").length).toBeGreaterThanOrEqual(2);
    expect(types).toContain("list");
    expect(types).toContain("table");
    expect(types).toContain("code");
    expect(types).toContain("equation");
    expect(types).toContain("divider");

    for (const element of elements) {
      expect(element.width).toBeGreaterThanOrEqual(80);
      expect(element.height).toBeGreaterThanOrEqual(24);
      expect(element.pageId).toBe(PAGE_ID);
      expect(element.content.kind).toBeTruthy();
    }
  });

  it("keeps headings as their own element with a larger font", () => {
    const elements = markdownToRawElements("# বড় শিরোনাম\n\nস্বাভাবিক প্যারাগ্রাফ", PAGE_ID);
    const heading = elements[0];
    expect(heading.type).toBe("text");
    if (heading.content.kind !== "text") throw new Error("expected text");
    expect(heading.content.text).toBe("বড় শিরোনাম");
    expect(heading.style.fontSize).toBeGreaterThan(20);

    const paragraph = elements[1];
    if (paragraph.content.kind !== "text") throw new Error("expected text");
    expect(paragraph.content.text).toBe("স্বাভাবিক প্যারাগ্রাফ");
  });

  it("parses table alignment and strips separator rows", () => {
    const elements = markdownToRawElements(
      ["| বাম | ডান |", "| :--- | ---: |", "| a | b |"].join("\n"),
      PAGE_ID,
    );
    const table = elements.find((element) => element.type === "table");
    expect(table).toBeDefined();
    if (!table || table.content.kind !== "table") throw new Error("expected table");
    expect(table.content.rows).toHaveLength(2);
    expect(table.content.rows[0]).toEqual(["বাম", "ডান"]);
    expect(table.content.rows[1]).toEqual(["a", "b"]);
    expect(table.content.hasHeader).toBe(true);
  });

  it("never produces zero-size elements, even for tiny markdown", () => {
    for (const markdown of ["#", "- ", "$$", "-----", "> ", "```"]) {
      const elements = markdownToRawElements(markdown, PAGE_ID);
      for (const element of elements) {
        expect(element.width).toBeGreaterThan(0);
        expect(element.height).toBeGreaterThan(0);
      }
    }
  });

  it("splits long paragraphs into editable blocks of at most 900 chars", () => {
    const longText = Array.from({ length: 60 }, () => "বাংলা বাক্য যা অনেক লম্বা।").join(" ");
    const parts = splitLongText(longText);
    expect(parts.length).toBeGreaterThan(1);
    for (const part of parts) expect(part.length).toBeLessThanOrEqual(900);
  });

  it("places markdown elements without overlap", () => {
    const existing: CanvasElement[] = [
      {
        id: "existing",
        pageId: PAGE_ID,
        type: "text",
        x: 56,
        y: 56,
        width: 400,
        height: 120,
        rotation: 0,
        zIndex: 1,
        content: { kind: "text", text: "পুরনো নোট", lang: "bn" },
        style: {},
        createdBy: "user",
      },
    ];

    const { placed, overflowed } = markdownToElements({
      markdown: "# নতুন শিরোনাম\n\n- one\n- two\n\n```js\nconsole.log(1);\n```",
      pageId: PAGE_ID,
      existing,
      template: "lined",
    });

    expect(overflowed).toHaveLength(0);
    expect(placed.length).toBeGreaterThanOrEqual(3);
    for (const element of placed) {
      expect(
        element.y >= existing[0].y + existing[0].height || element.y + element.height <= existing[0].y,
      ).toBe(true);
    }
  });
});

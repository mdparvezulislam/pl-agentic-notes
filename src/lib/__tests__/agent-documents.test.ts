import { describe, expect, it } from "vitest";
import {
  chunkPages,
  guessLanguage,
  looksScanned,
  normalizePageText,
} from "@/lib/documents/chunking";
import {
  buildDocumentContext,
  buildRetrievalQuery,
  pageSpread,
  rankChunks,
  scoreChunk,
  tokenize,
  type RetrievableChunk,
} from "@/lib/documents/retrieve-core";

function chunk(overrides: Partial<RetrievableChunk> & { id: string }): RetrievableChunk {
  return {
    documentId: "doc-1",
    title: "Physics Notes",
    pageFrom: 1,
    pageTo: 1,
    ord: 0,
    content: "",
    ...overrides,
  };
}

describe("document chunking", () => {
  it("keeps page ranges and creates overlapping chunks", () => {
    const page = "a".repeat(2600);
    const chunks = chunkPages([page, "short page two"]);
    expect(chunks.length).toBeGreaterThan(2);
    expect(chunks[0].pageFrom).toBe(1);
    expect(chunks[0].pageTo).toBe(1);
    const lastPageTwo = chunks.filter((item) => item.pageFrom === 2);
    expect(lastPageTwo.length).toBeGreaterThan(0);
    expect(chunks[0].content.length).toBeLessThanOrEqual(1200);
    expect(chunks.every((item) => item.tokenCount > 0)).toBe(true);
  });

  it("caps the number of chunks per document", () => {
    const pages = Array.from({ length: 40 }, () => "শব্দ ".repeat(600));
    const chunks = chunkPages(pages, { maxChunks: 12 });
    expect(chunks).toHaveLength(12);
  });

  it("skips empty pages but keeps numbering", () => {
    const chunks = chunkPages(["", "   ", "real content on page three"]);
    expect(chunks).toHaveLength(1);
    expect(chunks[0].pageFrom).toBe(3);
  });

  it("normalizes whitespace and guesses language", () => {
    expect(normalizePageText("a\r\n\r\n\r\n  b\t\tc")).toBe("a\n\nb c");
    expect(guessLanguage("এই বইটি বাংলায় লেখা")).toBe("bn");
    expect(guessLanguage("This book is written in English")).toBe("en");
    expect(guessLanguage("API রুট এবং database schema")).toBe("mixed");
  });

  it("flags scanned pages without a text layer", () => {
    expect(looksScanned(["", " "])).toBe(true);
    expect(looksScanned(["a".repeat(500)])).toBe(false);
  });
});

describe("lexical retrieval", () => {
  const chunks: RetrievableChunk[] = [
    chunk({
      id: "c1",
      documentId: "doc-1",
      pageFrom: 2,
      ord: 1,
      content: "সালোকসংশ্লেষণ প্রক্রিয়ায় ক্লোরোফিল সূর্যালোক শোষণ করে।",
    }),
    chunk({
      id: "c2",
      documentId: "doc-1",
      pageFrom: 8,
      ord: 2,
      content: "নিউটনের দ্বিতীয় সূত্র: বল = ভর × ত্বরণ।",
    }),
    chunk({
      id: "c3",
      documentId: "doc-2",
      title: "Chemistry",
      pageFrom: 1,
      ord: 0,
      content: "Photosynthesis uses chlorophyll to absorb light energy.",
    }),
  ];

  it("tokenizes Bangla and English without stopwords", () => {
    const tokens = tokenize("What is সালোকসংশ্লেষণ? the and");
    expect(tokens).toContain("সালোকসংশ্লেষণ");
    expect(tokens).not.toContain("the");
    expect(tokenize("Photosynthesis is the process")).toContain("photosynthesis");
  });

  it("ranks the chunk that actually matches the question first", () => {
    const ranked = rankChunks(chunks, "সালোকসংশ্লেষণ কীভাবে কাজ করে?");
    expect(ranked.length).toBeGreaterThan(0);
    expect(ranked[0].id).toBe("c1");
    expect(scoreChunk("photosynthesis", chunks[2].content)).toBeGreaterThan(0);
  });

  it("falls back to a page spread when nothing matches (summaries)", () => {
    const ranked = rankChunks(chunks, "zzzzz unsearchable");
    expect(ranked).toHaveLength(0);
    const spread = pageSpread(chunks);
    expect(spread.length).toBeGreaterThan(0);
    expect(spread.some((item) => item.pageFrom === 2)).toBe(true);
    expect(spread.some((item) => item.pageFrom === 8)).toBe(true);
  });

  it("builds a bounded context block with citations", () => {
    const ranked = rankChunks(chunks, "সালোকসংশ্লেষণ");
    const { contextText, citations } = buildDocumentContext(ranked, { maxChars: 6000 });
    expect(contextText).toContain("[Physics Notes, p.");
    expect(contextText.length).toBeLessThanOrEqual(6100);
    expect(citations.length).toBeGreaterThan(0);
    expect(citations[0].documentId).toBeTruthy();
    expect(citations[0].page).toBeGreaterThan(0);
  });

  it("builds the retrieval query from the question and recent turns", () => {
    const query = buildRetrievalQuery("দ্বিতীয় সূত্র কী?", [
      { role: "user", content: "নিউটন" },
      { role: "assistant", content: "প্রথম সূত্র হলো জড়তা" },
    ]);
    expect(query).toContain("দ্বিতীয় সূত্র");
    expect(query).toContain("জড়তা");
    expect(query.length).toBeLessThanOrEqual(1200);
  });
});

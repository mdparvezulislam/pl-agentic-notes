/**
 * Pure lexical retrieval for the PDF study assistant.
 *
 * Why lexical and not embeddings: attached PDFs are a handful of chunks, the
 * query is the learner's own wording, and lexical scoring is instant, free and
 * works for Bangla without an embedding model. The agent can still ask for a
 * second `search_document` pass if the first context is not enough.
 */

export interface RetrievableChunk {
  id: string;
  documentId: string;
  title: string;
  pageFrom: number;
  pageTo: number;
  ord: number;
  content: string;
}

export interface RankedChunk extends RetrievableChunk {
  score: number;
}

export interface DocumentCitation {
  documentId: string;
  title: string;
  page: number;
  snippet?: string;
}

export const MAX_CONTEXT_CHARS = 6000;
export const DEFAULT_TOP_CHUNKS = 6;

const ENGLISH_STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "are",
  "but",
  "not",
  "you",
  "all",
  "any",
  "can",
  "had",
  "her",
  "was",
  "one",
  "our",
  "out",
  "has",
  "have",
  "how",
  "its",
  "may",
  "who",
  "what",
  "when",
  "where",
  "why",
  "with",
  "this",
  "that",
  "from",
  "they",
  "will",
  "would",
  "there",
  "their",
  "about",
  "into",
  "than",
  "then",
  "them",
  "these",
  "those",
  "please",
  "explain",
  "summarize",
  "summarise",
  "answer",
  "question",
  "document",
  "pdf",
]);

const BANGLA_STOPWORDS = new Set([
  "এবং",
  "অথবা",
  "কিন্তু",
  "যে",
  "এই",
  "সেই",
  "একটি",
  "একটা",
  "কি",
  "কী",
  "কেন",
  "কিভাবে",
  "কীভাবে",
  "কোথায়",
  "কখন",
  "কোন",
  "আমি",
  "আমার",
  "তুমি",
  "আপনি",
  "আপনার",
  "তার",
  "তারা",
  "আমরা",
  "হয়",
  "হবে",
  "হয়েছে",
  "করে",
  "করো",
  "কর",
  "থেকে",
  "জন্য",
  "সাথে",
  "মধ্যে",
  "এক",
  "দাও",
  "বল",
  "বলো",
  "লিখ",
  "লিখো",
  "ব্যাখ্যা",
  "সংক্ষেপে",
  "উত্তর",
  "প্রশ্ন",
]);

/** Unicode-aware tokenizer: Bangla, English and digits. */
export function tokenize(text: string): string[] {
  if (!text) return [];
  const normalized = text.normalize("NFC").toLowerCase();
  const matches = normalized.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  const tokens: string[] = [];
  for (const match of matches) {
    if (match.length < 2 && !/\d/.test(match)) continue;
    if (ENGLISH_STOPWORDS.has(match) || BANGLA_STOPWORDS.has(match)) continue;
    tokens.push(match);
    if (tokens.length >= 120) break;
  }
  return tokens;
}

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  let count = 0;
  let index = haystack.indexOf(needle);
  while (index !== -1 && count < 12) {
    count++;
    index = haystack.indexOf(needle, index + needle.length);
  }
  return count;
}

/**
 * Lexical score = unique-term coverage + normalised term frequency + phrase
 * bonus. Higher is better; 0 means the chunk shares nothing with the query.
 */
export function scoreChunk(queryText: string, chunkText: string): number {
  const queryTokens = [...new Set(tokenize(queryText))];
  if (queryTokens.length === 0) return 0;

  const haystack = chunkText.normalize("NFC").toLowerCase();
  if (!haystack) return 0;

  let matched = 0;
  let frequency = 0;
  for (const token of queryTokens) {
    const occurrences = countOccurrences(haystack, token);
    if (occurrences > 0) {
      matched++;
      frequency += Math.min(occurrences, 6);
    }
  }

  const coverage = matched / queryTokens.length;
  const lengthPenalty = Math.sqrt(Math.max(200, haystack.length) / 1200);
  const tfScore = frequency / (lengthPenalty * 6);

  const normalizedQuery = queryText.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
  const phraseBonus =
    normalizedQuery.length >= 8 && haystack.includes(normalizedQuery) ? 2.5 : 0;

  const proximityBonus = hasAdjacentPair(queryTokens, haystack) ? 0.75 : 0;

  return coverage * 3 + tfScore + phraseBonus + proximityBonus;
}

function hasAdjacentPair(tokens: string[], haystack: string): boolean {
  for (let i = 0; i < tokens.length - 1; i++) {
    if (haystack.includes(`${tokens[i]} ${tokens[i + 1]}`)) return true;
  }
  return false;
}

export function rankChunks(
  chunks: RetrievableChunk[],
  queryText: string,
  topN = DEFAULT_TOP_CHUNKS,
): RankedChunk[] {
  const scored: RankedChunk[] = [];
  for (const chunk of chunks) {
    const score = scoreChunk(queryText, chunk.content);
    if (score > 0) scored.push({ ...chunk, score });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.documentId !== b.documentId) return a.documentId.localeCompare(b.documentId);
    return a.pageFrom - b.pageFrom;
  });

  // Diversify: at most 3 chunks from a single document so multiple attachments
  // are all represented when the query is generic.
  const perDocument = new Map<string, number>();
  const diversified: RankedChunk[] = [];
  const overflow: RankedChunk[] = [];
  for (const chunk of scored) {
    const used = perDocument.get(chunk.documentId) ?? 0;
    if (used < 3) {
      diversified.push(chunk);
      perDocument.set(chunk.documentId, used + 1);
    } else {
      overflow.push(chunk);
    }
  }

  return [...diversified, ...overflow].slice(0, Math.max(1, topN));
}

/**
 * Fallback context for "summarise this PDF" style questions: no useful lexical
 * match, so send the first and last pages of each document instead.
 */
export function pageSpread(chunks: RetrievableChunk[], limit = DEFAULT_TOP_CHUNKS): RetrievableChunk[] {
  const byDocument = new Map<string, RetrievableChunk[]>();
  for (const chunk of chunks) {
    const list = byDocument.get(chunk.documentId) ?? [];
    list.push(chunk);
    byDocument.set(chunk.documentId, list);
  }

  const picked: RetrievableChunk[] = [];
  for (const list of byDocument.values()) {
    list.sort((a, b) => a.pageFrom - b.pageFrom || a.ord - b.ord);
    const first = list[0];
    const last = list[list.length - 1];
    if (first) picked.push(first);
    if (last && last.id !== first?.id) picked.push(last);
  }

  return picked.slice(0, limit);
}

/** Query = current question + recent chat turns (the learner's own words). */
export function buildRetrievalQuery(
  question: string,
  history: { role: string; content: string }[] = [],
): string {
  const recent = history
    .filter((message) => message.role === "user" || message.role === "assistant")
    .slice(-6)
    .map((message) => message.content.trim())
    .filter(Boolean)
    .join("\n");
  return `${question}\n${recent}`.slice(0, 1200).trim();
}

function formatPageLabel(chunk: { pageFrom: number; pageTo: number }): string {
  return chunk.pageFrom === chunk.pageTo
    ? `p.${chunk.pageFrom}`
    : `p.${chunk.pageFrom}-${chunk.pageTo}`;
}

/**
 * Builds the `DOCUMENT CONTEXT` block exactly as it is injected into the system
 * prompt, and the citation list returned to the client.
 */
export function buildDocumentContext(
  chunks: (RetrievableChunk | RankedChunk)[],
  opts: { maxChars?: number } = {},
): { contextText: string; citations: DocumentCitation[] } {
  const maxChars = Math.max(600, opts.maxChars ?? MAX_CONTEXT_CHARS);
  const lines: string[] = [];
  const citations: DocumentCitation[] = [];
  const seenCitations = new Set<string>();
  let used = 0;

  for (const chunk of chunks) {
    const header = `[${chunk.title}, ${formatPageLabel(chunk)}]`;
    const snippet = chunk.content.trim();
    const line = `${header}\n${snippet}`;
    if (used > 0 && used + line.length > maxChars) {
      const remaining = maxChars - used - header.length - 2;
      if (remaining < 200) break;
      lines.push(`${header}\n${snippet.slice(0, remaining)}…`);
      const key = `${chunk.documentId}:${chunk.pageFrom}`;
      if (!seenCitations.has(key)) {
        seenCitations.add(key);
        citations.push({
          documentId: chunk.documentId,
          title: chunk.title,
          page: chunk.pageFrom,
          snippet: snippet.slice(0, 160),
        });
      }
      break;
    }

    lines.push(line);
    used += line.length + 2;

    const key = `${chunk.documentId}:${chunk.pageFrom}`;
    if (!seenCitations.has(key)) {
      seenCitations.add(key);
      citations.push({
        documentId: chunk.documentId,
        title: chunk.title,
        page: chunk.pageFrom,
        snippet: snippet.slice(0, 160),
      });
    }
  }

  return { contextText: lines.join("\n\n"), citations };
}

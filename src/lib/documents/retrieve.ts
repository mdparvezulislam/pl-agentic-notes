import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { documentChunks, documents } from "@/db/schema";
import {
  buildDocumentContext,
  buildRetrievalQuery,
  pageSpread,
  rankChunks,
  type DocumentCitation,
  type RetrievableChunk,
} from "@/lib/documents/retrieve-core";

export type DocumentRetrieval = {
  contextText: string;
  citations: DocumentCitation[];
  chunksUsed: number;
  documents: { id: string; title: string; pageCount: number }[];
};

const EMPTY: DocumentRetrieval = {
  contextText: "",
  citations: [],
  chunksUsed: 0,
  documents: [],
};

/**
 * Loads the user's selected documents and builds a bounded `DOCUMENT CONTEXT`
 * block. Only documents owned by `userId` are ever read.
 */
export async function retrieveDocumentContext(params: {
  userId: string;
  documentIds: string[];
  question: string;
  history?: { role: string; content: string }[];
  topN?: number;
  maxChars?: number;
}): Promise<DocumentRetrieval> {
  const ids = [...new Set(params.documentIds.filter(Boolean))].slice(0, 8);
  if (ids.length === 0) return EMPTY;

  const db = getDb();
  const docs = await db
    .select({
      id: documents.id,
      title: documents.title,
      pageCount: documents.pageCount,
      status: documents.status,
    })
    .from(documents)
    .where(and(eq(documents.userId, params.userId), inArray(documents.id, ids)));

  const ready = docs.filter((doc) => doc.status === "ready");
  if (ready.length === 0) {
    return {
      ...EMPTY,
      documents: docs.map((doc) => ({
        id: doc.id,
        title: doc.title,
        pageCount: doc.pageCount,
      })),
    };
  }

  const readyIds = ready.map((doc) => doc.id);
  const rows = await db
    .select()
    .from(documentChunks)
    .where(inArray(documentChunks.documentId, readyIds))
    .orderBy(asc(documentChunks.documentId), asc(documentChunks.ord))
    .limit(900);

  const titleById = new Map(ready.map((doc) => [doc.id, doc.title]));
  const chunks: RetrievableChunk[] = rows.map((row) => ({
    id: row.id,
    documentId: row.documentId,
    title: titleById.get(row.documentId) ?? "Document",
    pageFrom: row.pageFrom,
    pageTo: row.pageTo,
    ord: row.ord,
    content: row.content,
  }));

  const query = buildRetrievalQuery(params.question, params.history ?? []);
  const topN = Math.max(1, params.topN ?? 6);
  let ranked = rankChunks(chunks, query, topN);
  if (ranked.length === 0) {
    // "Summarise this PDF" has no lexical overlap — send the page spread.
    ranked = pageSpread(chunks, topN).map((chunk) => ({ ...chunk, score: 0 }));
  }

  const { contextText, citations } = buildDocumentContext(ranked, {
    maxChars: params.maxChars ?? 6000,
  });

  return {
    contextText,
    citations,
    chunksUsed: ranked.length,
    documents: docs.map((doc) => ({
      id: doc.id,
      title: doc.title,
      pageCount: doc.pageCount,
    })),
  };
}

/** Re-query tool: returns the top matching chunks for one question. */
export async function searchDocumentChunks(params: {
  userId: string;
  documentIds: string[];
  query: string;
  topN?: number;
}): Promise<{ contextText: string; citations: DocumentCitation[] }> {
  const retrieval = await retrieveDocumentContext({
    userId: params.userId,
    documentIds: params.documentIds,
    question: params.query,
    topN: params.topN ?? 4,
    maxChars: 3000,
  });
  return { contextText: retrieval.contextText, citations: retrieval.citations };
}

import { tool } from "ai";
import type { ToolSet } from "ai";
import { z } from "zod";
import { searchDocumentChunks } from "@/lib/documents/retrieve";

export interface DocumentToolContext {
  userId: string;
  documentIds: string[];
}

const MAX_SEARCH_CALLS = 3;

/**
 * Server-side re-query of the attached PDF chunks. The first retrieval is done
 * before the stream starts; this tool exists for follow-up gaps only, so it is
 * capped at 3 calls per run.
 */
export function buildDocumentTools(ctx: DocumentToolContext): ToolSet {
  let calls = 0;

  return {
    search_document: tool({
      description:
        "Search the attached PDF/document chunks again with a focused query when the provided DOCUMENT CONTEXT is not enough. " +
        "Returns the most relevant passages with document titles and page numbers. Max 3 calls per reply.",
      inputSchema: z.object({
        query: z.string().min(2).max(300),
      }),
      execute: async ({ query }) => {
        if (ctx.documentIds.length === 0) {
          return {
            ok: false,
            kind: "document_search",
            error: "No document is attached to this thread. Ask the user to attach a PDF first.",
          };
        }
        if (calls >= MAX_SEARCH_CALLS) {
          return {
            ok: false,
            kind: "document_search",
            error: `search_document can be called at most ${MAX_SEARCH_CALLS} times per reply. Answer with what you have.`,
          };
        }
        calls++;
        const result = await searchDocumentChunks({
          userId: ctx.userId,
          documentIds: ctx.documentIds,
          query,
          topN: 4,
        });
        return {
          ok: true,
          kind: "document_search",
          query,
          context: result.contextText,
          citations: result.citations,
          call: calls,
        };
      },
    }),
  };
}

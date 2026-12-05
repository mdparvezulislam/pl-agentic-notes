import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

type Sql = ReturnType<typeof postgres>;
type Db = ReturnType<typeof drizzle<typeof schema>>;

interface RequestDbStore {
  sql?: Sql;
  db?: Db;
  ended?: boolean;
}

const requestDbStorage = new AsyncLocalStorage<RequestDbStore>();

let singletonSql: Sql | undefined;
let singletonDb: Db | undefined;

function isCloudflareWorker(): boolean {
  return typeof globalThis !== "undefined" && "WebSocketPair" in globalThis;
}

/**
 * Runs a Cloudflare Worker request inside a per-request DB scope so every
 * `getDb()` call during that request shares ONE TCP+TLS connection.
 * Streaming SSE responses (`text/event-stream`) keep the connection open until
 * `idle_timeout` so async tool calls inside `streamText` never hit a closed socket.
 */
export async function runWithRequestDb(
  fn: () => Promise<Response>,
  ctx?: { waitUntil?: (promise: Promise<unknown>) => void },
): Promise<Response> {
  const store: RequestDbStore = {};
  let isStreaming = false;
  try {
    const response = await requestDbStorage.run(store, fn);
    isStreaming = Boolean(
      response.headers.get("content-type")?.includes("text/event-stream"),
    );
    return response;
  } finally {
    if (store.sql && !isStreaming) {
      store.ended = true;
      const cleanup = store.sql.end({ timeout: 2 }).catch(() => undefined);
      if (ctx?.waitUntil) {
        ctx.waitUntil(cleanup);
      } else {
        await cleanup;
      }
    }
  }
}

/**
 * Lazy singleton in Node.js; per-request shared client in Cloudflare Workers
 * (`workerd` forbids reusing TCP sockets across different request contexts).
 * `prepare: false` + `fetch_types: false` keeps connection setup fast and
 * compatible with transaction poolers.
 *
 * Never read env at module scope: build/test environments have no DATABASE_URL.
 */
export function getDb(connectionString: string | undefined = process.env.DATABASE_URL): Db {
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured.");
  }

  const reqStore = requestDbStorage.getStore();
  if (reqStore && !reqStore.ended) {
    if (!reqStore.db) {
      reqStore.sql = postgres(connectionString, {
        max: 1,
        idle_timeout: 10,
        connect_timeout: 10,
        prepare: false,
        fetch_types: false,
      });
      reqStore.db = drizzle(reqStore.sql, { schema });
    }
    return reqStore.db;
  }

  if (isCloudflareWorker()) {
    const requestSql = postgres(connectionString, {
      max: 1,
      idle_timeout: 5,
      connect_timeout: 10,
      prepare: false,
      fetch_types: false,
    });
    return drizzle(requestSql, { schema });
  }

  if (!singletonDb) {
    singletonSql = postgres(connectionString, {
      max: 5,
      idle_timeout: 20,
      connect_timeout: 10,
      prepare: false,
    });
    singletonDb = drizzle(singletonSql, { schema });
  }
  return singletonDb;
}

export async function closeDb(): Promise<void> {
  if (singletonSql) {
    await singletonSql.end({ timeout: 5 });
    singletonSql = undefined;
    singletonDb = undefined;
  }
}

export type Database = Db;
export { schema };

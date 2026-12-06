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
  const closeStore = () => {
    if (store.ended) return Promise.resolve();
    store.ended = true;
    const sql = store.sql;
    if (!sql) return Promise.resolve();
    return sql.end({ timeout: 2 }).catch(() => undefined);
  };
  const scheduleClose = () => {
    const p = closeStore();
    if (ctx?.waitUntil) {
      ctx.waitUntil(p);
      return Promise.resolve();
    }
    return p;
  };

  let response: Response;
  try {
    response = await requestDbStorage.run(store, fn);
  } catch (err) {
    await scheduleClose();
    throw err;
  }

  // Non-streaming or bodyless responses (redirects, 204, etc.) are safe to close right away.
  // Streaming HTML/RSC/SSE responses continue executing server queries while `response.body`
  // is consumed, so keep the request DB connection alive until the stream finishes or cancels.
  if (!response.body) {
    if (store.sql) await scheduleClose();
    return response;
  }

  const reader = response.body.getReader();
  const wrappedBody = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (done) {
          controller.close();
          await scheduleClose();
          return;
        }
        controller.enqueue(value);
      } catch (err) {
        controller.error(err);
        await scheduleClose();
      }
    },
    async cancel(reason) {
      try {
        await reader.cancel(reason);
      } finally {
        await scheduleClose();
      }
    },
  });

  return new Response(wrappedBody, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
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
    // `max: 2` is deliberate. postgres.js pipelines concurrent queries over a
    // single connection (measured: 5 parallel reads ≈ one round trip), so a
    // bigger pool buys no latency but does open extra TCP+TLS connections —
    // each costing ~2s to a remote database and risking pooler rejection.
    // Keeping the pool tiny means one warm connection serves the whole app.
    singletonSql = postgres(connectionString, {
      max: 2,
      idle_timeout: 30,
      max_lifetime: 60 * 10,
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

import "server-only";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

type Sql = ReturnType<typeof postgres>;
type Db = ReturnType<typeof drizzle<typeof schema>>;

let sql: Sql | undefined;
let db: Db | undefined;

function isCloudflareWorker(): boolean {
  return typeof globalThis !== "undefined" && "WebSocketPair" in globalThis;
}

/**
 * Lazy singleton in Node.js; per-call lightweight client in Cloudflare Workers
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
  if (isCloudflareWorker()) {
    const requestSql = postgres(connectionString, {
      max: 1,
      idle_timeout: 2,
      connect_timeout: 10,
      prepare: false,
      fetch_types: false,
    });
    return drizzle(requestSql, { schema });
  }
  if (!db) {
    sql = postgres(connectionString, {
      max: 5,
      idle_timeout: 20,
      connect_timeout: 10,
      prepare: false,
    });
    db = drizzle(sql, { schema });
  }
  return db;
}

export async function closeDb(): Promise<void> {
  if (sql) {
    await sql.end({ timeout: 5 });
    sql = undefined;
    db = undefined;
  }
}

export type Database = Db;
export { schema };

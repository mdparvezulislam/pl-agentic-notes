import handler from "vinext/server/app-router-entry";
import { runWithRequestDb } from "@/db";

type HandlerArgs = Parameters<typeof handler.fetch>;

interface WorkerEnv {
  /** Cloudflare Hyperdrive binding, when configured in wrangler.jsonc. */
  HYPERDRIVE?: { connectionString: string };
  DATABASE_URL?: string;
}

const worker = {
  async fetch(
    request: HandlerArgs[0],
    env: HandlerArgs[1],
    ctx: HandlerArgs[2],
  ): Promise<Response> {
    // workerd cannot reuse a TCP socket across requests, so every request opens
    // a fresh connection to Postgres. Against a remote database that handshake
    // costs ~2 seconds and dominates the response time of every dynamic page.
    //
    // Hyperdrive keeps a warm pool next to the database, so the worker dials a
    // local endpoint instead. When the binding exists we route every query
    // through it; without the binding nothing changes.
    const workerEnv = env as WorkerEnv;
    const hyperdrive = workerEnv.HYPERDRIVE?.connectionString;
    if (hyperdrive) {
      process.env.DATABASE_URL = hyperdrive;
    }

    return runWithRequestDb(() => handler.fetch(request, env, ctx), ctx);
  },
};

export default worker;

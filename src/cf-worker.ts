import handler from "vinext/server/app-router-entry";
import { runWithRequestDb } from "@/db";

type HandlerArgs = Parameters<typeof handler.fetch>;

const worker = {
  async fetch(
    request: HandlerArgs[0],
    env: HandlerArgs[1],
    ctx: HandlerArgs[2],
  ): Promise<Response> {
    return runWithRequestDb(() => handler.fetch(request, env, ctx), ctx);
  },
};

export default worker;

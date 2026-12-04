import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth";

export const GET = async (req: Request) => {
  const { GET: handler } = toNextJsHandler(getAuth().handler);
  return handler(req);
};

export const POST = async (req: Request) => {
  const { POST: handler } = toNextJsHandler(getAuth().handler);
  return handler(req);
};

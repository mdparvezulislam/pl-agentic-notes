import { log } from "@/lib/log";

log.info("PL Agentic Notebook worker stub initialized", {
  role: process.env.APP_ROLE ?? "worker",
});

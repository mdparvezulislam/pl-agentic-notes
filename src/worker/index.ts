/**
 * CloudHike Jobs-compatible worker entry.
 *
 * Runs the same scheduled-agent code as the web app (`runScheduledTask`) so a
 * Jobs container can execute due tasks directly against Postgres, without
 * calling back into the web tier.
 *
 * Commands (zero external deps):
 *   run-task <taskId>   run one scheduled task now
 *   run-due             run every active task whose nextRunAt is due
 *   reap                close idle Browserbase sessions
 *
 * `pnpm dev:worker -- run-due` also works. `server-only` modules are guarded by
 * the `react-server` export condition; when the runtime was started without it
 * (plain `tsx`), we re-exec Node with the condition so the imports resolve.
 */
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { log } from "@/lib/log";

const REEXEC_ENV = "PL_WORKER_REEXEC";
const THIS_FILE = fileURLToPath(import.meta.url);

async function reactServerConditionAvailable(): Promise<boolean> {
  try {
    await import("server-only");
    return true;
  } catch {
    return false;
  }
}

/** Re-execs Node with the `react-server` condition when `server-only` throws. */
async function ensureServerModulesUsable(): Promise<boolean> {
  if (await reactServerConditionAvailable()) return false; // usable already
  if (process.env[REEXEC_ENV] === "1") {
    log.error(
      "Worker cannot resolve server-only modules. Run with NODE_OPTIONS=--conditions=react-server.",
    );
    return false;
  }

  log.info("Worker: re-executing with the react-server export condition");
  const child = spawnSync(
    process.execPath,
    [...process.execArgv, "--conditions=react-server", THIS_FILE, ...process.argv.slice(2)],
    {
      stdio: "inherit",
      env: { ...process.env, [REEXEC_ENV]: "1", APP_ROLE: "worker" },
    },
  );
  process.exit(child.status ?? 1);
  return true;
}

function usage(): void {
  log.info("PL Agentic Notebook worker", {
    commands: ["run-task <taskId>", "run-due", "reap"],
    example: "pnpm dev:worker -- run-task 0b6f…",
  });
}

async function runTask(taskId: string): Promise<number> {
  const { runScheduledTask } = await import("@/lib/cron/run-scheduled");
  const result = await runScheduledTask(taskId, { trigger: "cloudhike" });
  log.info("Worker task finished", {
    taskId,
    runId: result.runId,
    status: result.status,
    notebookId: result.generatedNotebookId,
    error: result.error,
  });
  return result.status === "success" ? 0 : 1;
}

async function runDue(): Promise<number> {
  const [{ runScheduledTask }, { getDb }, { scheduledTasks }] = await Promise.all([
    import("@/lib/cron/run-scheduled"),
    import("@/db"),
    import("@/db/schema"),
  ]);
  const { and, eq, isNull, lte, or } = await import("drizzle-orm");

  const now = new Date();
  const due = await getDb()
    .select({
      id: scheduledTasks.id,
      title: scheduledTasks.title,
      nextRunAt: scheduledTasks.nextRunAt,
    })
    .from(scheduledTasks)
    .where(
      and(
        eq(scheduledTasks.status, "active"),
        or(isNull(scheduledTasks.nextRunAt), lte(scheduledTasks.nextRunAt, now)),
      ),
    )
    .orderBy(scheduledTasks.nextRunAt)
    .limit(25);

  let failures = 0;
  for (const task of due) {
    const scheduledFor = task.nextRunAt ?? now;
    const result = await runScheduledTask(task.id, {
      trigger: "cron",
      scheduledFor,
      idempotencyKey: `${task.id}:${scheduledFor.toISOString()}`,
    });
    log.info("Worker ran due task", {
      taskId: task.id,
      title: task.title,
      status: result.status,
    });
    if (result.status === "failed") failures += 1;
  }

  const { reapIdleSessions } = await import("@/lib/cron/run-scheduled");
  const reaped = await reapIdleSessions().catch(() => 0);

  log.info("Worker sweep finished", { processed: due.length, failures, reaped });
  return failures > 0 ? 1 : 0;
}

async function reap(): Promise<number> {
  const { reapIdleSessions } = await import("@/lib/cron/run-scheduled");
  const reaped = await reapIdleSessions();
  log.info("Worker reaped idle browser sessions", { reaped });
  return 0;
}

async function main(): Promise<number> {
  const [command, argument] = process.argv.slice(2);

  if (await ensureServerModulesUsable()) return 0;

  switch (command) {
    case "run-task": {
      if (!argument) {
        log.error("run-task requires a task id");
        return 2;
      }
      return runTask(argument);
    }
    case "run-due":
      return runDue();
    case "reap":
      return reap();
    default:
      usage();
      return command ? 2 : 0;
  }
}

const isDirectRun =
  process.argv[1] !== undefined && resolve(process.argv[1]) === THIS_FILE;

if (isDirectRun) {
  main()
    .then((code) => {
      process.exitCode = code;
    })
    .catch((err: unknown) => {
      log.error("Worker crashed", {
        error: err instanceof Error ? err.message : String(err),
      });
      process.exitCode = 1;
    });
}

export { runDue, runTask, reap };

import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { scheduledTasks, taskRuns } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { assertPlanAllows } from "@/lib/quotas";
import { handleApiError } from "@/lib/api-response";
import { AppError } from "@/lib/errors";
import { getNotebookOrThrow } from "@/lib/notebooks/access";
import { runScheduledTask } from "@/lib/cron/run-scheduled";
import {
  assertTimeZone,
  isValidCron,
  isValidTimeZone,
  nextRunAt,
} from "@/lib/cron/cron-expr";
import { getEnv } from "@/lib/env";
import { log } from "@/lib/log";

const CreateScheduleSchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    prompt: z.string().trim().min(3).max(2000),
    cron: z
      .string()
      .trim()
      .min(5)
      .max(60)
      .default("0 8 * * *")
      .refine((value) => isValidCron(value), "Invalid cron expression"),
    timezone: z
      .string()
      .trim()
      .default("Asia/Dhaka")
      .refine((value) => isValidTimeZone(value), "Unknown timezone"),
    createNewNotebook: z.boolean().default(true),
    targetNotebookId: z.string().min(1).max(80).nullable().optional(),
    browserEnabled: z.boolean().default(true),
    language: z.enum(["bn", "en", "mixed"]).default("mixed"),
  })
  .refine(
    (value) => value.createNewNotebook || Boolean(value.targetNotebookId),
    "A target notebook is required when not creating a new one",
  );

const UpdateScheduleSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  prompt: z.string().trim().min(3).max(2000).optional(),
  cron: z
    .string()
    .trim()
    .min(5)
    .max(60)
    .refine((value) => isValidCron(value), "Invalid cron expression")
    .optional(),
  timezone: z
    .string()
    .trim()
    .refine((value) => isValidTimeZone(value), "Unknown timezone")
    .optional(),
  createNewNotebook: z.boolean().optional(),
  targetNotebookId: z.string().min(1).max(80).nullable().optional(),
  browserEnabled: z.boolean().optional(),
  language: z.enum(["bn", "en", "mixed"]).optional(),
});

const PatchScheduleSchema = z.object({
  id: z.string().min(1),
  action: z.enum(["pause", "resume", "run_now", "update"]),
  data: UpdateScheduleSchema.optional(),
});

const ProviderScheduleIdSchema = z.object({ id: z.string().min(1) });
const ProviderScheduleEnvelopeSchema = z.object({
  schedule: ProviderScheduleIdSchema,
});

function jobsBaseUrl(): string | null {
  const env = getEnv();
  return env.JOBS_API_URL ? env.JOBS_API_URL.replace(/\/$/, "") : null;
}

function jobsAuthHeader(): string | null {
  const env = getEnv();
  return env.JOBS_API_KEY ? `Bearer ${env.JOBS_API_KEY}` : null;
}

/**
 * Best-effort registration with CloudHike Jobs. Failure never blocks schedule
 * creation: the in-app `/api/cron` sweep remains the fallback runner.
 */
async function registerProviderSchedule(task: {
  id: string;
  title: string;
  cron: string;
  timezone: string;
}): Promise<string | null> {
  const base = jobsBaseUrl();
  const authorization = jobsAuthHeader();
  const env = getEnv();
  if (!base || !authorization) return null;

  try {
    const response = await fetch(`${base}/schedules`, {
      method: "POST",
      headers: { authorization, "content-type": "application/json" },
      body: JSON.stringify({
        name: task.title,
        cron: task.cron,
        timezone: task.timezone,
        url: `${env.APP_URL.replace(/\/$/, "")}/api/cron/run-task`,
        method: "POST",
        headers: env.CRON_SECRET
          ? { authorization: `Bearer ${env.CRON_SECRET}` }
          : undefined,
        body: { taskId: task.id },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return null;
    const data: unknown = await response.json();
    const direct = ProviderScheduleIdSchema.safeParse(data);
    if (direct.success) return direct.data.id;
    const envelope = ProviderScheduleEnvelopeSchema.safeParse(data);
    return envelope.success ? envelope.data.schedule.id : null;
  } catch (err) {
    log.warn("CloudHike Jobs schedule registration failed", {
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

async function deleteProviderSchedule(providerScheduleId: string): Promise<void> {
  const base = jobsBaseUrl();
  const authorization = jobsAuthHeader();
  if (!base || !authorization) return;
  try {
    await fetch(`${base}/schedules/${encodeURIComponent(providerScheduleId)}`, {
      method: "DELETE",
      headers: { authorization },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
  } catch (err) {
    log.warn("CloudHike Jobs schedule delete failed", {
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

async function getOwnedTask(userId: string, id: string) {
  const [task] = await getDb()
    .select()
    .from(scheduledTasks)
    .where(and(eq(scheduledTasks.id, id), eq(scheduledTasks.userId, userId)))
    .limit(1);

  if (!task) {
    throw new AppError({
      code: "SCHEDULE_NOT_FOUND",
      status: 404,
      messageBn: "শিডিউলটি পাওয়া যায়নি।",
      messageEn: "Scheduled task not found.",
    });
  }
  return task;
}

export async function GET() {
  try {
    const { user } = await requireUser();
    const db = getDb();

    const [tasks, runs] = await Promise.all([
      db
        .select()
        .from(scheduledTasks)
        .where(eq(scheduledTasks.userId, user.id))
        .orderBy(desc(scheduledTasks.createdAt)),
      db
        .select()
        .from(taskRuns)
        .where(eq(taskRuns.userId, user.id))
        .orderBy(desc(taskRuns.startedAt))
        .limit(60),
    ]);

    return NextResponse.json({ tasks, runs });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user } = await requireUser();
    const body: unknown = await req.json();
    const input = CreateScheduleSchema.parse(body);

    const quota = await assertPlanAllows(user.id, "schedule");
    const maxSchedules = quota.byo ? Number.POSITIVE_INFINITY : quota.limits.maxSchedules;

    const db = getDb();
    const existing = await db
      .select({ id: scheduledTasks.id })
      .from(scheduledTasks)
      .where(
        and(eq(scheduledTasks.userId, user.id), eq(scheduledTasks.status, "active")),
      );

    if (existing.length >= maxSchedules) {
      throw new AppError({
        code: "SCHEDULE_LIMIT",
        status: 402,
        messageBn:
          maxSchedules === 0
            ? "ফ্রি প্ল্যানে শিডিউল তৈরি করা যায় না। Pro প্ল্যানে ৫টি (বাৎসরিক ১০টি) শিডিউল চালু রাখা যায়, অথবা CloudHike Connect দিয়ে নিজের ব্যাকএন্ড যুক্ত করুন।"
            : `আপনার প্ল্যানে সর্বোচ্চ ${maxSchedules}টি সক্রিয় শিডিউল রাখা যায়।`,
        messageEn:
          maxSchedules === 0
            ? "Scheduled agent tasks require a Pro plan (or a connected CloudHike backend)."
            : `Your plan allows ${maxSchedules} active schedules.`,
      });
    }

    if (input.targetNotebookId) {
      await getNotebookOrThrow(user.id, input.targetNotebookId);
    }

    const taskId = crypto.randomUUID();
    const next = nextRunAt(input.cron, input.timezone);
    const providerScheduleId = await registerProviderSchedule({
      id: taskId,
      title: input.title,
      cron: input.cron,
      timezone: input.timezone,
    });

    const [created] = await db
      .insert(scheduledTasks)
      .values({
        id: taskId,
        userId: user.id,
        title: input.title,
        prompt: input.prompt,
        cron: input.cron,
        timezone: input.timezone,
        targetNotebookId: input.targetNotebookId ?? null,
        createNewNotebook: input.createNewNotebook,
        browserEnabled: input.browserEnabled,
        language: input.language,
        status: "active",
        nextRunAt: next,
        providerScheduleId,
      })
      .returning();

    return NextResponse.json({ task: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const { user } = await requireUser();
    const body: unknown = await req.json();
    const input = PatchScheduleSchema.parse(body);
    const task = await getOwnedTask(user.id, input.id);
    const db = getDb();

    if (input.action === "run_now") {
      const run = await runScheduledTask(task.id, { trigger: "manual" });
      const [refreshed] = await db
        .select()
        .from(scheduledTasks)
        .where(eq(scheduledTasks.id, task.id))
        .limit(1);
      return NextResponse.json({ ok: run.ok, run, task: refreshed });
    }

    if (input.action === "update") {
      const data = input.data ?? {};
      if (data.targetNotebookId) {
        await getNotebookOrThrow(user.id, data.targetNotebookId);
      }
      const cron = data.cron ?? task.cron;
      const timezone = data.timezone ?? task.timezone;
      assertTimeZone(timezone);

      const [updated] = await db
        .update(scheduledTasks)
        .set({
          ...data,
          nextRunAt: nextRunAt(cron, timezone),
          updatedAt: new Date(),
        })
        .where(eq(scheduledTasks.id, task.id))
        .returning();

      return NextResponse.json({ task: updated });
    }

    const nextStatus = input.action === "pause" ? "paused" : "active";
    const [updated] = await db
      .update(scheduledTasks)
      .set({
        status: nextStatus,
        nextRunAt:
          nextStatus === "active" ? nextRunAt(task.cron, task.timezone) : task.nextRunAt,
        updatedAt: new Date(),
      })
      .where(eq(scheduledTasks.id, task.id))
      .returning();

    return NextResponse.json({ task: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const { user } = await requireUser();
    const id = new URL(req.url).searchParams.get("id");
    if (!id) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        status: 400,
        messageBn: "শিডিউল আইডি প্রয়োজন।",
        messageEn: "Schedule id is required.",
      });
    }

    const task = await getOwnedTask(user.id, id);
    if (task.providerScheduleId) {
      await deleteProviderSchedule(task.providerScheduleId);
    }

    await getDb()
      .delete(scheduledTasks)
      .where(and(eq(scheduledTasks.id, task.id), eq(scheduledTasks.userId, user.id)));

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

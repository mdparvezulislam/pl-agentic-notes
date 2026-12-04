import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { scheduledTasks, taskRuns } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { assertPlanAllows, PLAN_LIMITS } from "@/lib/quotas";
import { handleApiError } from "@/lib/api-response";
import { AppError } from "@/lib/errors";
import { executeScheduledTask } from "@/lib/cron/run-scheduled";

const CreateScheduleSchema = z.object({
  title: z.string().trim().min(1).max(120),
  prompt: z.string().trim().min(3).max(2000),
  cron: z.string().trim().min(5).max(60).default("0 2 * * *"),
  browserEnabled: z.boolean().default(true),
  language: z.enum(["bn", "en", "mixed"]).default("mixed"),
});

const PatchScheduleSchema = z.object({
  id: z.string().min(1),
  action: z.enum(["pause", "resume", "run_now"]),
});

export async function GET() {
  try {
    const { user } = await requireUser();
    const db = getDb();

    const tasks = await db
      .select()
      .from(scheduledTasks)
      .where(eq(scheduledTasks.userId, user.id))
      .orderBy(desc(scheduledTasks.createdAt));

    const runs = await db
      .select()
      .from(taskRuns)
      .where(eq(taskRuns.userId, user.id))
      .orderBy(desc(taskRuns.startedAt))
      .limit(30);

    return NextResponse.json({ tasks, runs });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user } = await requireUser();
    const { isPro } = await assertPlanAllows(user.id, "schedule");

    const db = getDb();
    const existing = await db
      .select()
      .from(scheduledTasks)
      .where(and(eq(scheduledTasks.userId, user.id), eq(scheduledTasks.status, "active")));

    const maxAllowed = isPro ? PLAN_LIMITS.monthly.maxSchedules : PLAN_LIMITS.free.maxSchedules;
    if (existing.length >= maxAllowed) {
      throw new AppError({
        code: "SCHEDULE_LIMIT",
        status: 402,
        messageBn:
          maxAllowed === 0
            ? "ফ্রি প্ল্যানে শিডিউল তৈরি করা যায় না। Pro প্ল্যানে ৫টি শিডিউল চালু রাখা যায়।"
            : `আপনার প্ল্যানে সর্বোচ্চ ${maxAllowed}টি শিডিউল চালু রাখা যায়।`,
        messageEn: `Active schedule limit (${maxAllowed}) reached. Upgrade to Pro for more.`,
      });
    }

    const body = await req.json();
    const input = CreateScheduleSchema.parse(body);

    const [created] = await db
      .insert(scheduledTasks)
      .values({
        id: crypto.randomUUID(),
        userId: user.id,
        title: input.title,
        prompt: input.prompt,
        cron: input.cron,
        browserEnabled: input.browserEnabled,
        language: input.language,
        status: "active",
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
    const body = await req.json();
    const input = PatchScheduleSchema.parse(body);

    const db = getDb();
    const [task] = await db
      .select()
      .from(scheduledTasks)
      .where(and(eq(scheduledTasks.id, input.id), eq(scheduledTasks.userId, user.id)))
      .limit(1);

    if (!task) {
      throw new AppError({
        code: "NOT_FOUND",
        status: 404,
        messageBn: "শিডিউলটি পাওয়া যায়নি।",
        messageEn: "Scheduled task not found.",
      });
    }

    if (input.action === "run_now") {
      const result = await executeScheduledTask(task.id);
      return NextResponse.json(result);
    }

    const nextStatus = input.action === "pause" ? "paused" : "active";
    const [updated] = await db
      .update(scheduledTasks)
      .set({ status: nextStatus, updatedAt: new Date() })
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
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: { message: "id required" } }, { status: 400 });
    }

    const db = getDb();
    await db
      .delete(scheduledTasks)
      .where(and(eq(scheduledTasks.id, id), eq(scheduledTasks.userId, user.id)));

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

import { NextResponse } from "next/server";
import { count, desc, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import {
  auditLogs,
  bkashPayments,
  connections,
  notebooks,
  scheduledTasks,
  taskRuns,
  users,
} from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { handleApiError } from "@/lib/api-response";
import { getPlanPricing } from "@/lib/env";
import { PLAN_LIMITS } from "@/lib/quotas";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin();
    const db = getDb();

    const [
      [totalUsersRow],
      [monthlyUsersRow],
      [yearlyUsersRow],
      [totalNotebooksRow],
      [pendingBkashRow],
      [activeSchedulesRow],
      [byoUsersRow],
      recentAuditLogs,
      recentTaskRuns,
    ] = await Promise.all([
      db.select({ value: count() }).from(users),
      db.select({ value: count() }).from(users).where(eq(users.plan, "monthly")),
      db.select({ value: count() }).from(users).where(eq(users.plan, "yearly")),
      db.select({ value: count() }).from(notebooks).where(isNull(notebooks.archivedAt)),
      db.select({ value: count() }).from(bkashPayments).where(eq(bkashPayments.status, "pending")),
      db.select({ value: count() }).from(scheduledTasks).where(eq(scheduledTasks.status, "active")),
      db.select({ value: count() }).from(connections).where(eq(connections.status, "active")),
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(25),
      db
        .select({
          id: taskRuns.id,
          status: taskRuns.status,
          startedAt: taskRuns.startedAt,
          finishedAt: taskRuns.finishedAt,
          error: taskRuns.error,
          taskTitle: scheduledTasks.title,
        })
        .from(taskRuns)
        .leftJoin(scheduledTasks, eq(taskRuns.taskId, scheduledTasks.id))
        .orderBy(desc(taskRuns.startedAt))
        .limit(15),
    ]);

    const totalUsers = Number(totalUsersRow?.value ?? 0);
    const monthlyUsers = Number(monthlyUsersRow?.value ?? 0);
    const yearlyUsers = Number(yearlyUsersRow?.value ?? 0);

    return NextResponse.json({
      metrics: {
        totalUsers,
        freeUsers: Math.max(0, totalUsers - monthlyUsers - yearlyUsers),
        monthlyUsers,
        yearlyUsers,
        totalNotebooks: Number(totalNotebooksRow?.value ?? 0),
        pendingBkash: Number(pendingBkashRow?.value ?? 0),
        activeSchedules: Number(activeSchedulesRow?.value ?? 0),
        byoUsers: Number(byoUsersRow?.value ?? 0),
      },
      planLimits: PLAN_LIMITS,
      pricing: getPlanPricing(),
      recentAuditLogs,
      recentTaskRuns,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

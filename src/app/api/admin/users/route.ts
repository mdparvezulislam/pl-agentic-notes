import { NextResponse } from "next/server";
import { and, count, desc, eq, ilike, inArray, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  auditLogs,
  connections,
  notebooks,
  subscriptions,
  usageCounters,
  users,
} from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { handleApiError } from "@/lib/api-response";
import { grantPlanManually } from "@/lib/billing/entitlements";
import { AppError } from "@/lib/errors";
import { getUsagePeriod } from "@/lib/quotas";

export const dynamic = "force-dynamic";

const UpdateUserSchema = z.object({
  userId: z.string().min(1),
  plan: z.enum(["free", "monthly", "yearly"]).optional(),
  role: z.enum(["user", "admin"]).optional(),
  expiresAt: z.string().datetime().nullable().optional(),
  resetUsage: z.boolean().optional(),
  note: z.string().max(240).optional(),
});

export async function GET(req: Request) {
  try {
    await requireAdmin();
    const url = new URL(req.url);
    const q = url.searchParams.get("q")?.trim() ?? "";
    const planFilter = url.searchParams.get("plan") ?? "all";
    const roleFilter = url.searchParams.get("role") ?? "all";

    const conditions = [];
    if (q) {
      conditions.push(or(ilike(users.name, `%${q}%`), ilike(users.email, `%${q}%`)));
    }
    if (planFilter === "free" || planFilter === "monthly" || planFilter === "yearly") {
      conditions.push(eq(users.plan, planFilter));
    }
    if (roleFilter === "user" || roleFilter === "admin") {
      conditions.push(eq(users.role, roleFilter));
    }

    const db = getDb();
    const userRows = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        plan: users.plan,
        planExpiresAt: users.planExpiresAt,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(users.createdAt))
      .limit(50);

    const userIds = userRows.map((u) => u.id);
    const period = getUsagePeriod();

    const [nbCounts, counterRows, connRows] =
      userIds.length > 0
        ? await Promise.all([
            db
              .select({ userId: notebooks.userId, value: count() })
              .from(notebooks)
              .where(and(inArray(notebooks.userId, userIds), isNull(notebooks.archivedAt)))
              .groupBy(notebooks.userId),
            db
              .select()
              .from(usageCounters)
              .where(and(inArray(usageCounters.userId, userIds), eq(usageCounters.period, period))),
            db
              .select({ userId: connections.userId, status: connections.status })
              .from(connections)
              .where(and(inArray(connections.userId, userIds), eq(connections.status, "active"))),
          ])
        : [[], [], []];

    const nbMap = new Map(nbCounts.map((r) => [r.userId, Number(r.value)]));
    const byoSet = new Set(connRows.map((r) => r.userId));
    const usageMap = new Map<string, { aiChat: number; aiPage: number }>();
    for (const c of counterRows) {
      const current = usageMap.get(c.userId) ?? { aiChat: 0, aiPage: 0 };
      if (c.kind === "ai_chat") current.aiChat = Number(c.used);
      if (c.kind === "ai_page") current.aiPage = Number(c.used);
      usageMap.set(c.userId, current);
    }

    return NextResponse.json({
      period,
      users: userRows.map((u) => ({
        ...u,
        notebookCount: nbMap.get(u.id) ?? 0,
        byoActive: byoSet.has(u.id),
        usage: usageMap.get(u.id) ?? { aiChat: 0, aiPage: 0 },
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();
    const input = UpdateUserSchema.parse(body);

    if (input.userId === admin.user.id && input.role === "user") {
      throw new AppError({
        code: "CANNOT_DEMOTE_SELF",
        status: 400,
        messageBn: "আপনি নিজের অ্যাডমিন রোল সরাতে পারবেন না।",
        messageEn: "You cannot remove your own admin role.",
      });
    }

    const db = getDb();
    const [target] = await db
      .select({ id: users.id, email: users.email, plan: users.plan, role: users.role })
      .from(users)
      .where(eq(users.id, input.userId))
      .limit(1);

    if (!target) {
      throw new AppError({
        code: "NOT_FOUND",
        status: 404,
        messageBn: "ইউজার খুঁজে পাওয়া যায়নি।",
        messageEn: "User not found.",
      });
    }

    if (input.plan === "monthly" || input.plan === "yearly") {
      await grantPlanManually(input.userId, input.plan);
      if (input.expiresAt !== undefined) {
        await db
          .update(users)
          .set({
            planExpiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
            updatedAt: new Date(),
          })
          .where(eq(users.id, input.userId));
      }
    } else if (input.plan === "free") {
      await db
        .update(users)
        .set({ plan: "free", planExpiresAt: null, updatedAt: new Date() })
        .where(eq(users.id, input.userId));
      await db
        .update(subscriptions)
        .set({ status: "canceled", cancelAtPeriodEnd: false, updatedAt: new Date() })
        .where(eq(subscriptions.userId, input.userId));
    } else if (input.expiresAt !== undefined) {
      await db
        .update(users)
        .set({
          planExpiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
          updatedAt: new Date(),
        })
        .where(eq(users.id, input.userId));
    }

    if (input.role) {
      await db
        .update(users)
        .set({ role: input.role, updatedAt: new Date() })
        .where(eq(users.id, input.userId));
    }

    if (input.resetUsage) {
      await db
        .delete(usageCounters)
        .where(
          and(
            eq(usageCounters.userId, input.userId),
            eq(usageCounters.period, getUsagePeriod()),
          ),
        );
    }

    await db.insert(auditLogs).values({
      id: crypto.randomUUID(),
      actorId: admin.user.id,
      action: "admin.user.updated",
      targetType: "user",
      targetId: input.userId,
      meta: {
        email: target.email,
        plan: input.plan ?? null,
        role: input.role ?? null,
        expiresAt: input.expiresAt ?? null,
        resetUsage: Boolean(input.resetUsage),
        note: input.note ?? null,
      },
    });

    const [updated] = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        plan: users.plan,
        planExpiresAt: users.planExpiresAt,
      })
      .from(users)
      .where(eq(users.id, input.userId))
      .limit(1);

    return NextResponse.json({ user: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

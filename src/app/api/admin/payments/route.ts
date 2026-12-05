import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { auditLogs, bkashPayments, users } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { handleApiError } from "@/lib/api-response";
import { AppError } from "@/lib/errors";
import { grantPlanManually } from "@/lib/billing/entitlements";

const AdminActionSchema = z.object({
  paymentId: z.string().min(1),
  action: z.enum(["approve", "reject"]),
  adminNote: z.string().max(240).optional(),
});

export async function GET() {
  try {
    await requireAdmin();
    const db = getDb();
    const rows = await db
      .select({
        payment: bkashPayments,
        userName: users.name,
        userEmail: users.email,
      })
      .from(bkashPayments)
      .innerJoin(users, eq(bkashPayments.userId, users.id))
      .orderBy(desc(bkashPayments.createdAt));

    return NextResponse.json({ payments: rows });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();
    const input = AdminActionSchema.parse(body);

    const db = getDb();
    const [payment] = await db
      .select()
      .from(bkashPayments)
      .where(eq(bkashPayments.id, input.paymentId))
      .limit(1);

    if (!payment) {
      throw new AppError({
        code: "NOT_FOUND",
        status: 404,
        messageBn: "পেমেন্ট রেকর্ড পাওয়া যায়নি।",
        messageEn: "Payment record not found.",
      });
    }

    const nextStatus = input.action === "approve" ? "approved" : "rejected";
    const [updated] = await db
      .update(bkashPayments)
      .set({
        status: nextStatus,
        adminNote: input.adminNote ?? null,
        verifiedAt: new Date(),
      })
      .where(eq(bkashPayments.id, payment.id))
      .returning();

    if (input.action === "approve") {
      // Reconciles users.plan + the subscriptions row in one place so the
      // billing page always has consistent history (provider = "bkash").
      const planType = payment.planType === "yearly" ? "yearly" : "monthly";
      await grantPlanManually(payment.userId, planType);
    }

    await db.insert(auditLogs).values({
      id: crypto.randomUUID(),
      actorId: admin.user.id,
      action: `admin.bkash.${nextStatus}`,
      targetType: "bkash_payment",
      targetId: payment.id,
      meta: {
        userId: payment.userId,
        planType: payment.planType,
        amountBdt: payment.amountBdt,
        trxId: payment.trxId,
        adminNote: input.adminNote ?? null,
      },
    });

    return NextResponse.json({ payment: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

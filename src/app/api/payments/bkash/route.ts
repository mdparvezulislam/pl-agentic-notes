import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { bkashPayments } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { getEnv } from "@/lib/env";
import { handleApiError } from "@/lib/api-response";
import { AppError } from "@/lib/errors";

const SubmitBkashSchema = z.object({
  planType: z.enum(["monthly", "yearly"]),
  senderNumber: z
    .string()
    .trim()
    .regex(/^01[3-9]\d{8}$/, "সঠিক ১১ ডিজিটের বিকাশ নম্বর লিখুন (যেমন 017XXXXXXXX)"),
  trxId: z.string().trim().min(6, "সঠিক Transaction ID লিখুন").max(32),
});

export async function GET() {
  try {
    const { user } = await requireUser();
    const db = getDb();
    const payments = await db
      .select()
      .from(bkashPayments)
      .where(eq(bkashPayments.userId, user.id))
      .orderBy(desc(bkashPayments.createdAt));

    return NextResponse.json({ payments });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user } = await requireUser();
    const body = await req.json();
    const input = SubmitBkashSchema.parse(body);

    const env = getEnv();
    const amountBdt =
      input.planType === "yearly"
        ? env.NEXT_PUBLIC_PRO_YEARLY_BDT
        : env.NEXT_PUBLIC_PRO_MONTHLY_BDT;

    const db = getDb();
    const normalizedTrx = input.trxId.toUpperCase();
    const [existing] = await db
      .select()
      .from(bkashPayments)
      .where(eq(bkashPayments.trxId, normalizedTrx))
      .limit(1);

    if (existing) {
      throw new AppError({
        code: "DUPLICATE_TRX_ID",
        status: 409,
        messageBn: "এই Transaction ID টি আগেই সাবমিট করা হয়েছে।",
        messageEn: "This Transaction ID has already been submitted.",
      });
    }

    const [created] = await db
      .insert(bkashPayments)
      .values({
        id: crypto.randomUUID(),
        userId: user.id,
        planType: input.planType,
        amountBdt,
        senderNumber: input.senderNumber,
        trxId: normalizedTrx,
        status: "pending",
      })
      .returning();

    return NextResponse.json({ payment: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

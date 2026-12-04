import "server-only";
import { desc, eq, or } from "drizzle-orm";
import { getDb } from "@/db";
import { subscriptions, users } from "@/db/schema";
import { computePlanExpiry } from "@/lib/billing/plan";
import { isProActive } from "@/lib/billing/plans";
import { log } from "@/lib/log";

export { isProActive };

/** Statuses that keep access (past_due gets a grace period until period end). */
const ENTITLED_STATUSES = new Set(["active", "trialing", "past_due"]);

export type SubscriptionStatus =
  | "active"
  | "trialing"
  | "past_due"
  | "canceled"
  | "incomplete"
  | "incomplete_expired"
  | "unpaid"
  | "paused";

export interface SubscriptionSyncInput {
  userId: string;
  customerId: string | null;
  subscriptionId: string | null;
  priceId: string | null;
  plan: "monthly" | "yearly";
  status: SubscriptionStatus;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  /** Provider defaults to "stripe"; manual bKash approvals use "bkash". */
  provider?: "stripe" | "bkash";
}

function entitledUntil(input: SubscriptionSyncInput): Date | null {
  if (input.currentPeriodEnd) return input.currentPeriodEnd;
  return input.status === "active" || input.status === "trialing"
    ? computePlanExpiry(input.plan)
    : null;
}

/**
 * Reconciles our `subscriptions` + `users.plan` rows with the payment
 * provider's view. Idempotent: replaying the same webhook event produces the
 * same rows. The client is never consulted.
 */
export async function syncUserPlanFromSubscription(
  input: SubscriptionSyncInput,
): Promise<void> {
  const db = getDb();

  const [existing] = await db
    .select()
    .from(subscriptions)
    .where(
      input.subscriptionId
        ? or(
            eq(subscriptions.userId, input.userId),
            eq(subscriptions.subscriptionId, input.subscriptionId),
          )
        : eq(subscriptions.userId, input.userId),
    )
    .orderBy(desc(subscriptions.updatedAt))
    .limit(1);

  const periodEnd = entitledUntil(input);
  const isEntitled = ENTITLED_STATUSES.has(input.status);
  // Past-due / canceled subscriptions keep access until the paid period ends.
  const keepAccess =
    isEntitled || (periodEnd !== null && periodEnd.getTime() > Date.now());

  const row = {
    userId: input.userId,
    provider: input.provider ?? "stripe",
    customerId: input.customerId,
    subscriptionId: input.subscriptionId,
    priceId: input.priceId,
    plan: input.plan,
    status: input.status,
    currentPeriodEnd: periodEnd,
    cancelAtPeriodEnd: input.cancelAtPeriodEnd,
    updatedAt: new Date(),
  };

  if (existing) {
    await db.update(subscriptions).set(row).where(eq(subscriptions.id, existing.id));
  } else {
    await db.insert(subscriptions).values({
      id: crypto.randomUUID(),
      ...row,
      createdAt: new Date(),
    });
  }

  if (keepAccess) {
    await db
      .update(users)
      .set({
        plan: input.plan,
        planExpiresAt: periodEnd ?? computePlanExpiry(input.plan),
        updatedAt: new Date(),
      })
      .where(eq(users.id, input.userId));
  } else {
    await downgradeUser(input.userId);
  }

  log.info("Subscription reconciled", {
    userId: input.userId,
    plan: input.plan,
    status: input.status,
    entitled: keepAccess,
  });
}

/** Sets the user back to the free plan without deleting billing history. */
export async function downgradeUser(userId: string): Promise<void> {
  await getDb()
    .update(users)
    .set({ plan: "free", planExpiresAt: null, updatedAt: new Date() })
    .where(eq(users.id, userId));
}

/** Used by the manual bKash admin approval flow (no Stripe involved). */
export async function grantPlanManually(
  userId: string,
  plan: "monthly" | "yearly",
): Promise<void> {
  const expiresAt = computePlanExpiry(plan);
  const db = getDb();

  const [existing] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.userId, userId))
    .limit(1);

  const row = {
    userId,
    provider: "bkash",
    customerId: existing?.customerId ?? null,
    subscriptionId: existing?.subscriptionId ?? null,
    priceId: null,
    plan,
    status: "active",
    currentPeriodEnd: expiresAt,
    cancelAtPeriodEnd: false,
    updatedAt: new Date(),
  };

  if (existing) {
    await db.update(subscriptions).set(row).where(eq(subscriptions.id, existing.id));
  } else {
    await db.insert(subscriptions).values({
      id: crypto.randomUUID(),
      ...row,
      createdAt: new Date(),
    });
  }

  await db
    .update(users)
    .set({ plan, planExpiresAt: expiresAt, updatedAt: new Date() })
    .where(eq(users.id, userId));
}

export async function getSubscriptionForUser(userId: string) {
  const [row] = await getDb()
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.userId, userId))
    .limit(1);
  return row ?? null;
}

export async function findSubscriptionByCustomer(customerId: string) {
  const [row] = await getDb()
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.customerId, customerId))
    .limit(1);
  return row ?? null;
}

export async function findSubscriptionByProviderId(subscriptionId: string) {
  const [row] = await getDb()
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.subscriptionId, subscriptionId))
    .limit(1);
  return row ?? null;
}

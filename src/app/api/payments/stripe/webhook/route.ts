import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { handleApiError } from "@/lib/api-response";
import {
  getStripe,
  planFromPriceId,
  subscriptionPeriodEnd,
  subscriptionPriceId,
  verifyWebhook,
} from "@/lib/billing/stripe";
import {
  findSubscriptionByCustomer,
  findSubscriptionByProviderId,
  syncUserPlanFromSubscription,
  type SubscriptionStatus,
} from "@/lib/billing/entitlements";
import { computePlanExpiry } from "@/lib/billing/plan";
import { log } from "@/lib/log";

const STATUS_MAP: Record<string, SubscriptionStatus> = {
  active: "active",
  trialing: "trialing",
  past_due: "past_due",
  canceled: "canceled",
  incomplete: "incomplete",
  incomplete_expired: "incomplete_expired",
  unpaid: "unpaid",
  paused: "paused",
};

/** Maps Stripe's subscription status strings onto our narrower union. */
function mapStatus(status: Stripe.Subscription.Status): SubscriptionStatus {
  return STATUS_MAP[String(status)] ?? "incomplete";
}

function customerIdOf(subscription: Stripe.Subscription): string | null {
  return typeof subscription.customer === "string"
    ? subscription.customer
    : subscription.customer.id;
}

function planFromSubscription(
  subscription: Stripe.Subscription,
  fallback: "monthly" | "yearly" | null,
): "monthly" | "yearly" {
  const metadataPlan = subscription.metadata.plan;
  if (metadataPlan === "monthly" || metadataPlan === "yearly") return metadataPlan;
  return planFromPriceId(subscriptionPriceId(subscription)) ?? fallback ?? "monthly";
}

async function resolveUserId(subscription: Stripe.Subscription): Promise<string | null> {
  const metadataUserId = subscription.metadata.userId;
  if (metadataUserId) return metadataUserId;

  const byId = await findSubscriptionByProviderId(subscription.id);
  if (byId) return byId.userId;

  const customerId = customerIdOf(subscription);
  if (customerId) {
    const byCustomer = await findSubscriptionByCustomer(customerId);
    if (byCustomer) return byCustomer.userId;
  }
  return null;
}

async function syncFromStripeSubscription(
  subscription: Stripe.Subscription,
  statusOverride?: SubscriptionStatus,
): Promise<void> {
  const userId = await resolveUserId(subscription);
  if (!userId) {
    log.warn("Stripe webhook: subscription has no matching user", {
      subscriptionId: subscription.id,
    });
    return;
  }

  const existing = await findSubscriptionByProviderId(subscription.id);
  const priceId = subscriptionPriceId(subscription);
  const periodEnd = subscriptionPeriodEnd(subscription);
  const fallbackPlan =
    existing?.plan === "monthly" || existing?.plan === "yearly" ? existing.plan : null;

  await syncUserPlanFromSubscription({
    userId,
    customerId: customerIdOf(subscription),
    subscriptionId: subscription.id,
    priceId,
    plan: planFromSubscription(subscription, fallbackPlan),
    status: statusOverride ?? mapStatus(subscription.status),
    currentPeriodEnd:
      periodEnd ?? (statusOverride === "canceled" ? existing?.currentPeriodEnd ?? null : null),
    cancelAtPeriodEnd: subscription.cancel_at_period_end,
  });
}

async function retrieveSubscription(subscriptionId: string): Promise<Stripe.Subscription | null> {
  try {
    return await getStripe().subscriptions.retrieve(subscriptionId);
  } catch (err) {
    log.warn("Stripe webhook: subscription retrieve failed", {
      subscriptionId,
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

async function handleCheckoutCompleted(session: Stripe.Checkout.Session): Promise<void> {
  const userId = session.metadata?.userId ?? session.client_reference_id ?? null;
  const planKey = session.metadata?.plan;
  const plan: "monthly" | "yearly" = planKey === "yearly" ? "yearly" : "monthly";
  if (!userId) {
    log.warn("Stripe webhook: checkout session without userId metadata", { sessionId: session.id });
    return;
  }

  const subscriptionId =
    typeof session.subscription === "string" ? session.subscription : session.subscription?.id ?? null;
  const customerId =
    typeof session.customer === "string" ? session.customer : session.customer?.id ?? null;

  if (subscriptionId) {
    const subscription = await retrieveSubscription(subscriptionId);
    if (subscription) {
      const existing = await findSubscriptionByProviderId(subscription.id);
      const fallbackPlan =
        existing?.plan === "monthly" || existing?.plan === "yearly" ? existing.plan : plan;
      await syncUserPlanFromSubscription({
        userId,
        customerId: customerIdOf(subscription) ?? customerId,
        subscriptionId: subscription.id,
        priceId: subscriptionPriceId(subscription),
        plan: planFromSubscription(subscription, fallbackPlan),
        status: mapStatus(subscription.status),
        currentPeriodEnd: subscriptionPeriodEnd(subscription),
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
      });
      return;
    }
  }

  // Fallback when the subscription cannot be retrieved (e.g. API hiccup):
  // grant the plan for one billing period; a later subscription event corrects it.
  await syncUserPlanFromSubscription({
    userId,
    customerId,
    subscriptionId,
    priceId: null,
    plan,
    status: "active",
    currentPeriodEnd: computePlanExpiry(plan),
    cancelAtPeriodEnd: false,
  });
}

async function handleInvoiceEvent(invoice: Stripe.Invoice, isPaymentFailed: boolean): Promise<void> {
  const customerId =
    typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id ?? null;
  const parentSubscription = invoice.parent?.subscription_details?.subscription ?? null;
  const subscriptionId =
    typeof parentSubscription === "string" ? parentSubscription : parentSubscription?.id ?? null;

  if (subscriptionId) {
    const subscription = await retrieveSubscription(subscriptionId);
    if (subscription) {
      await syncFromStripeSubscription(
        subscription,
        isPaymentFailed ? "past_due" : undefined,
      );
      return;
    }
  }

  if (!customerId) return;
  const existing = await findSubscriptionByCustomer(customerId);
  if (!existing) return;

  if (isPaymentFailed) {
    await syncUserPlanFromSubscription({
      userId: existing.userId,
      customerId: existing.customerId,
      subscriptionId: existing.subscriptionId,
      priceId: existing.priceId,
      plan: existing.plan === "yearly" ? "yearly" : "monthly",
      status: "past_due",
      currentPeriodEnd: existing.currentPeriodEnd,
      cancelAtPeriodEnd: existing.cancelAtPeriodEnd,
    });
    return;
  }

  await syncUserPlanFromSubscription({
    userId: existing.userId,
    customerId: existing.customerId,
    subscriptionId: existing.subscriptionId,
    priceId: existing.priceId,
    plan: existing.plan === "yearly" ? "yearly" : "monthly",
    status: "active",
    currentPeriodEnd: existing.currentPeriodEnd,
    cancelAtPeriodEnd: existing.cancelAtPeriodEnd,
  });
}

async function dispatch(event: Stripe.Event): Promise<void> {
  switch (event.type) {
    case "checkout.session.completed":
      await handleCheckoutCompleted(event.data.object);
      return;
    case "customer.subscription.created":
    case "customer.subscription.updated":
      await syncFromStripeSubscription(event.data.object);
      return;
    case "customer.subscription.deleted":
      await syncFromStripeSubscription(event.data.object, "canceled");
      return;
    case "invoice.paid":
      await handleInvoiceEvent(event.data.object, false);
      return;
    case "invoice.payment_failed":
      await handleInvoiceEvent(event.data.object, true);
      return;
    default:
      // Unhandled events are acknowledged so Stripe stops retrying.
      return;
  }
}

/**
 * Stripe webhook. Raw body + signature verification; entitlement changes are
 * applied exclusively here (the client can never set a plan).
 */
export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const event = verifyWebhook(rawBody, req.headers.get("stripe-signature"));
    await dispatch(event);
    return NextResponse.json({ received: true, type: event.type });
  } catch (err) {
    return handleApiError(err);
  }
}

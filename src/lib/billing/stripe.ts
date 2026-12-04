import "server-only";
import Stripe from "stripe";
import { AppError } from "@/lib/errors";
import { getEnv, isStripeConfigured } from "@/lib/env";

export type StripePlan = "monthly" | "yearly";

/** Lazily created Stripe client. Never created at module scope (builds have no keys). */
let client: Stripe | null = null;

export function getStripe(): Stripe {
  const env = getEnv();
  if (!env.STRIPE_SECRET_KEY) {
    throw new AppError({
      code: "BILLING_NOT_CONFIGURED",
      status: 503,
      messageBn: "Stripe এখনো কনফিগার করা হয়নি। বিকাশ দিয়ে পেমেন্ট করতে পারেন।",
      messageEn: "Stripe is not configured.",
    });
  }
  if (!client) {
    client = new Stripe(env.STRIPE_SECRET_KEY, {
      maxNetworkRetries: 2,
      appInfo: { name: "pl-agentic-notebook" },
    });
  }
  return client;
}

export function assertStripeConfigured(): void {
  if (!isStripeConfigured()) {
    throw new AppError({
      code: "BILLING_NOT_CONFIGURED",
      status: 503,
      messageBn: "Stripe এখনো কনফিগার করা হয়নি। বিকাশ দিয়ে পেমেন্ট করতে পারেন।",
      messageEn: "Stripe is not configured.",
    });
  }
}

const PRICE_ENV: Record<StripePlan, "STRIPE_PRICE_MONTHLY" | "STRIPE_PRICE_YEARLY"> = {
  monthly: "STRIPE_PRICE_MONTHLY",
  yearly: "STRIPE_PRICE_YEARLY",
};

export function priceIdForPlan(plan: StripePlan): string {
  const env = getEnv();
  const priceId = env[PRICE_ENV[plan]];
  if (!priceId) {
    throw new AppError({
      code: "BILLING_NOT_CONFIGURED",
      status: 503,
      messageBn: "এই প্ল্যানের Stripe প্রাইস আইডি সেট করা নেই।",
      messageEn: `Stripe price id for the ${plan} plan is not configured.`,
    });
  }
  return priceId;
}

/** Maps a Stripe price id back to our plan id (webhook reconciliation). */
export function planFromPriceId(priceId: string | null | undefined): StripePlan | null {
  if (!priceId) return null;
  const env = getEnv();
  if (priceId === env.STRIPE_PRICE_MONTHLY) return "monthly";
  if (priceId === env.STRIPE_PRICE_YEARLY) return "yearly";
  return null;
}

export function appUrl(): string {
  return getEnv().APP_URL.replace(/\/$/, "");
}

export interface CreateCheckoutResult {
  sessionId: string;
  url: string;
}

/**
 * Creates a Stripe Checkout session for the given plan.
 * The client never chooses an amount or a price id: only the plan key.
 */
export async function createCheckoutSession(
  userId: string,
  email: string,
  plan: StripePlan,
  opts: { customerId?: string | null } = {},
): Promise<CreateCheckoutResult> {
  assertStripeConfigured();
  const stripe = getStripe();
  const base = appUrl();

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price: priceIdForPlan(plan), quantity: 1 }],
    success_url: `${base}/dashboard/billing?success=1&plan=${plan}`,
    cancel_url: `${base}/dashboard/billing?canceled=1`,
    allow_promotion_codes: true,
    billing_address_collection: "auto",
    client_reference_id: userId,
    ...(opts.customerId ? { customer: opts.customerId } : { customer_email: email }),
    metadata: { userId, plan },
    subscription_data: { metadata: { userId, plan } },
  });

  if (!session.url) {
    throw new AppError({
      code: "CHECKOUT_FAILED",
      status: 502,
      messageBn: "Stripe চেকআউট লিংক তৈরি করা যায়নি। আবার চেষ্টা করুন।",
      messageEn: "Stripe did not return a checkout URL.",
    });
  }

  return { sessionId: session.id, url: session.url };
}

export async function createPortalSession(
  customerId: string,
  returnUrl: string,
): Promise<{ url: string }> {
  assertStripeConfigured();
  const stripe = getStripe();
  const session = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: returnUrl,
  });
  return { url: session.url };
}

/** Verifies a webhook payload against `STRIPE_WEBHOOK_SECRET`. */
export function verifyWebhook(rawBody: string, signature: string | null): Stripe.Event {
  assertStripeConfigured();
  const env = getEnv();
  if (!env.STRIPE_WEBHOOK_SECRET) {
    throw new AppError({
      code: "BILLING_NOT_CONFIGURED",
      status: 503,
      messageBn: "Stripe ওয়েবহুক সিক্রেট সেট করা নেই।",
      messageEn: "Stripe webhook secret is not configured.",
    });
  }
  if (!signature) {
    throw new AppError({
      code: "WEBHOOK_SIGNATURE_MISSING",
      status: 400,
      messageBn: "ওয়েবহুক সিগনেচার পাওয়া যায়নি।",
      messageEn: "Missing Stripe signature header.",
    });
  }

  try {
    return getStripe().webhooks.constructEvent(
      rawBody,
      signature,
      env.STRIPE_WEBHOOK_SECRET,
    );
  } catch {
    throw new AppError({
      code: "WEBHOOK_SIGNATURE_INVALID",
      status: 400,
      messageBn: "ওয়েবহুক সিগনেচার যাচাই করা যায়নি।",
      messageEn: "Invalid Stripe webhook signature.",
    });
  }
}

/** Convenience narrowers for event payloads. */
export function asCheckoutSession(
  event: Stripe.Event,
): Stripe.Checkout.Session | null {
  if (event.type !== "checkout.session.completed") return null;
  return event.data.object;
}

export function subscriptionPriceId(subscription: Stripe.Subscription): string | null {
  return subscription.items.data[0]?.price?.id ?? null;
}

export function subscriptionPeriodEnd(subscription: Stripe.Subscription): Date | null {
  const seconds = subscription.items.data[0]?.current_period_end;
  return typeof seconds === "number" ? new Date(seconds * 1000) : null;
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-response";
import { createCheckoutSession } from "@/lib/billing/stripe";
import { getSubscriptionForUser } from "@/lib/billing/entitlements";

const CheckoutBodySchema = z.object({
  plan: z.enum(["monthly", "yearly"]),
});

/**
 * Creates a Stripe Checkout session for the signed-in user.
 * The plan is the only client input; price ids and metadata stay server-side.
 */
export async function POST(req: Request) {
  try {
    const { user } = await requireUser();
    const body: unknown = await req.json();
    const input = CheckoutBodySchema.parse(body);

    const subscription = await getSubscriptionForUser(user.id);
    const session = await createCheckoutSession(user.id, user.email, input.plan, {
      customerId: subscription?.customerId,
    });

    return NextResponse.json({ url: session.url, sessionId: session.sessionId });
  } catch (err) {
    return handleApiError(err);
  }
}

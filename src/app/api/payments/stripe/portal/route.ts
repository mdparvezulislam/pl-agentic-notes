import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-response";
import { AppError } from "@/lib/errors";
import { createPortalSession, appUrl } from "@/lib/billing/stripe";
import { getSubscriptionForUser } from "@/lib/billing/entitlements";

/** Opens the Stripe billing portal for Pro subscribers (cancel / payment method). */
export async function POST() {
  try {
    const { user } = await requireUser();
    const subscription = await getSubscriptionForUser(user.id);

    if (!subscription?.customerId) {
      throw new AppError({
        code: "BILLING_NO_CUSTOMER",
        status: 400,
        messageBn: "আপনার কোনো Stripe সাবস্ক্রিপশন পাওয়া যায়নি। প্রথমে একটি প্ল্যান নিন।",
        messageEn: "No Stripe customer found for this account.",
      });
    }

    const session = await createPortalSession(
      subscription.customerId,
      `${appUrl()}/dashboard/billing`,
    );

    return NextResponse.json({ url: session.url });
  } catch (err) {
    return handleApiError(err);
  }
}

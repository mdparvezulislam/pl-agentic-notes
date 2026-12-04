/**
 * Plan matrix and pricing-page copy.
 *
 * This module is intentionally isomorphic (no `server-only`): the public
 * pricing page, the dashboard billing page and the upgrade dialog all read the
 * same definitions. Real numeric limits are owned by `src/lib/quotas.ts` and
 * are passed in from the server, so there is exactly one source of truth.
 */

export type PlanId = "free" | "monthly" | "yearly";

export interface PlanPricing {
  /** USD prices from `getPlanPricing()` (server-side, never NEXT_PUBLIC). */
  free: number;
  monthly: number;
  yearly: number;
  currency: "USD";
  /** Local bKash equivalents for the fallback flow. */
  monthlyBdt: number;
  yearlyBdt: number;
}

/** Structural subset of `PlanLimits` (avoids importing the server-only module). */
export interface PlanLimitsLike {
  maxNotebooks: number;
  monthlyAiActions: number;
  monthlyAiPages: number;
  maxSchedules: number;
  monthlyVoiceSeconds: number;
  monthlyBrowserSeconds: number;
}

export interface PlanCard {
  id: PlanId;
  name: string;
  nameBn: string;
  priceUsd: number;
  priceBdt: number;
  interval: "forever" | "month" | "year";
  tagline: string;
  taglineBn: string;
  features: string[];
  featuresBn: string[];
  highlighted: boolean;
  badge: string | null;
  /** Percentage saved versus paying monthly for 12 months. */
  savingsPct: number;
}

/** True when a user's stored plan is currently entitled. Mirror of quotas.isPlanActive. */
export function isProActive(user: { plan: string; planExpiresAt: Date | null }): boolean {
  if (user.plan !== "monthly" && user.plan !== "yearly") return false;
  return !user.planExpiresAt || user.planExpiresAt.getTime() > Date.now();
}

/** Kept for legacy call sites that only have a plan string + expiry timestamp. */
export function isPlanEntitled(plan: string, planExpiresAt: string | Date | null): boolean {
  if (plan !== "monthly" && plan !== "yearly") return false;
  if (!planExpiresAt) return true;
  const expiry = planExpiresAt instanceof Date ? planExpiresAt : new Date(planExpiresAt);
  return Number.isFinite(expiry.getTime()) && expiry.getTime() > Date.now();
}

function formatMinutes(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  return `${minutes} min`;
}

function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return "Unlimited";
  return new Intl.NumberFormat("en-US").format(value);
}

const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

/** Convert ASCII digits in a string to Bangla digits, leaving other chars alone. */
export function toBanglaDigits(value: string | number): string {
  return String(value).replace(/[0-9]/g, (digit) => BN_DIGITS[Number(digit)] ?? digit);
}

/** USD amount, dropping trailing `.00` for whole-dollar prices. */
export function formatUsd(amount: number): string {
  return `$${amount % 1 === 0 ? amount.toFixed(0) : amount.toFixed(2)}`;
}

export function formatBdt(amount: number): string {
  return `৳${new Intl.NumberFormat("en-US").format(amount)}`;
}

/**
 * Builds the three pricing cards (Free / Monthly / Yearly) from server pricing
 * and the quota matrix. Used by `/pricing`, `/dashboard/billing` and the
 * upgrade dialog so marketing copy can never drift from enforcement.
 */
export function buildPlanCards(
  pricing: PlanPricing,
  limits: Record<PlanId, PlanLimitsLike>,
): PlanCard[] {
  const free = limits.free;
  const monthly = limits.monthly;
  const yearly = limits.yearly;

  const monthlyYearCost = pricing.monthly * 12;
  const savingsPct =
    monthlyYearCost > 0
      ? Math.max(0, Math.round(((monthlyYearCost - pricing.yearly) / monthlyYearCost) * 100))
      : 0;

  return [
    {
      id: "free",
      name: "Free",
      nameBn: "ফ্রি",
      priceUsd: pricing.free,
      priceBdt: 0,
      interval: "forever",
      tagline: "Start writing with the essentials",
      taglineBn: "শুরু করুন বিনামূল্যে — নোট, ড্রয়িং আর ক্যানভাস সবসময় ফ্রি",
      features: [
        `${formatNumber(free.maxNotebooks)} notebooks`,
        `${formatNumber(free.monthlyAiActions)} AI actions / month`,
        "All page templates & drawing tools",
        `${formatMinutes(free.monthlyVoiceSeconds)} voice notes / month`,
        "Manual notes, export & share",
      ],
      featuresBn: [
        `সর্বোচ্চ ${toBanglaDigits(free.maxNotebooks)}টি নোটবুক`,
        `মাসে ${toBanglaDigits(free.monthlyAiActions)}টি AI অ্যাকশন`,
        "সব পেজ টেমপ্লেট ও ড্রয়িং টুল",
        `মাসে ${toBanglaDigits(formatMinutes(free.monthlyVoiceSeconds))} ভয়েস নোট`,
        "ম্যানুয়াল নোট, এক্সপোর্ট ও শেয়ার",
      ],
      highlighted: false,
      badge: null,
      savingsPct: 0,
    },
    {
      id: "monthly",
      name: "Monthly Pro",
      nameBn: "মাসিক প্রো",
      priceUsd: pricing.monthly,
      priceBdt: pricing.monthlyBdt,
      interval: "month",
      tagline: "For daily study & research",
      taglineBn: "প্রতিদিনের পড়াশোনা ও রিসার্চের জন্য",
      features: [
        "Unlimited notebooks",
        `${formatNumber(monthly.monthlyAiActions)} AI actions / month (fair use)`,
        `${formatNumber(monthly.monthlyAiPages)} AI-generated pages / month`,
        `${formatNumber(monthly.maxSchedules)} scheduled agent tasks`,
        `${formatMinutes(monthly.monthlyVoiceSeconds)} voice · ${formatMinutes(
          monthly.monthlyBrowserSeconds,
        )} browser / month`,
        "Stripe billing portal & invoices",
      ],
      featuresBn: [
        "আনলিমিটেড নোটবুক",
        `মাসে ${toBanglaDigits(formatNumber(monthly.monthlyAiActions))}টি AI অ্যাকশন (ফেয়ার ইউজ)`,
        `মাসে ${toBanglaDigits(monthly.monthlyAiPages)}টি AI-জেনারেটেড পেজ`,
        `${toBanglaDigits(monthly.maxSchedules)}টি অটোমেটেড শিডিউল টাস্ক`,
        `মাসে ${toBanglaDigits(formatMinutes(monthly.monthlyVoiceSeconds))} ভয়েস · ${toBanglaDigits(
          formatMinutes(monthly.monthlyBrowserSeconds),
        )} ব্রাউজার`,
        "Stripe বিলিং পোর্টাল ও ইনভয়েস",
      ],
      highlighted: false,
      badge: null,
      savingsPct: 0,
    },
    {
      id: "yearly",
      name: "Yearly Pro",
      nameBn: "বাৎসরিক প্রো",
      priceUsd: pricing.yearly,
      priceBdt: pricing.yearlyBdt,
      interval: "year",
      tagline: "Best value — two months free",
      taglineBn: "সবচেয়ে সাশ্রয়ী — প্রায় দুই মাস ফ্রি",
      features: [
        "Unlimited notebooks",
        `${formatNumber(yearly.monthlyAiActions)} AI actions / month (fair use)`,
        `${formatNumber(yearly.monthlyAiPages)} AI-generated pages / month`,
        `${formatNumber(yearly.maxSchedules)} scheduled agent tasks`,
        `${formatMinutes(yearly.monthlyVoiceSeconds)} voice · ${formatMinutes(
          yearly.monthlyBrowserSeconds,
        )} browser / month`,
        "Priority AI model & support",
      ],
      featuresBn: [
        "আনলিমিটেড নোটবুক",
        `মাসে ${toBanglaDigits(formatNumber(yearly.monthlyAiActions))}টি AI অ্যাকশন (ফেয়ার ইউজ)`,
        `মাসে ${toBanglaDigits(yearly.monthlyAiPages)}টি AI-জেনারেটেড পেজ`,
        `${toBanglaDigits(yearly.maxSchedules)}টি অটোমেটেড শিডিউল টাস্ক`,
        `মাসে ${toBanglaDigits(formatMinutes(yearly.monthlyVoiceSeconds))} ভয়েস · ${toBanglaDigits(
          formatMinutes(yearly.monthlyBrowserSeconds),
        )} ব্রাউজার`,
        "প্রায়োরিটি AI মডেল ও সাপোর্ট",
      ],
      highlighted: true,
      badge: "Best Value",
      savingsPct,
    },
  ];
}

/** Frequently asked questions for the pricing pages (bilingual). */
export const PRICING_FAQ: Array<{ q: string; qBn: string; a: string; aBn: string }> = [
  {
    q: "What counts as an AI action?",
    qBn: "কোনটা AI অ্যাকশন হিসেবে গণ্য হয়?",
    a: "One request to the AI agent, AI cursor, PDF Q&A or scheduled research run counts as one action. Manual typing, drawing and export never use AI quota.",
    aBn: "AI এজেন্ট, AI কার্সর, PDF প্রশ্নোত্তর বা শিডিউলড রিসার্চের প্রতিটি রিকোয়েস্ট একবার গণ্য হয়। হাতে লেখা, ড্রয়িং ও এক্সপোর্টে কোনো AI কোটা খরচ হয় না।",
  },
  {
    q: "What is an AI-generated page?",
    qBn: "AI-জেনারেটেড পেজ কী?",
    a: "When the agent writes a fresh notebook page for you (research digests, notes, diagrams), it uses one AI page. Free plan does not include AI page generation.",
    aBn: "এজেন্ট যখন আপনার জন্য নতুন নোটবুক পেজ লেখে (রিসার্চ, নোট, ডায়াগ্রাম), তখন একটি AI পেজ খরচ হয়। ফ্রি প্ল্যানে AI পেজ তৈরি নেই।",
  },
  {
    q: "Can I pay with bKash?",
    qBn: "বিকাশে পেমেন্ট করা যাবে?",
    a: "Yes. If Stripe is not available for your country, use the manual bKash option and an admin will activate your plan after verification.",
    aBn: "হ্যাঁ। আপনার দেশে Stripe না থাকলে ম্যানুয়াল বিকাশ অপশন ব্যবহার করুন — ভেরিফাই করে অ্যাডমিন আপনার প্ল্যান চালু করবে।",
  },
  {
    q: "What does CloudHike Connect do?",
    qBn: "CloudHike Connect কী করে?",
    a: "Connect your own CloudHike workspace to run this app on your own Postgres, storage, AI and jobs. Your CloudHike usage is billed to you and platform plan limits no longer apply.",
    aBn: "নিজের CloudHike ওয়ার্কস্পেস যুক্ত করলে অ্যাপটি আপনার নিজের Postgres, স্টোরেজ, AI ও জবসে চলে। আপনার CloudHike ব্যবহার আপনার নিজের বিলে যাবে এবং প্ল্যাটফর্মের প্ল্যান লিমিট আর প্রযোজ্য হবে না।",
  },
  {
    q: "Refund policy?",
    qBn: "রিফান্ড নীতি কী?",
    a: "Cancel any time from the billing portal. Subscriptions stay active until the end of the paid period; contact support within 7 days for a refund request.",
    aBn: "বিলিং পোর্টাল থেকে যেকোনো সময় ক্যান্সেল করুন। পেইড পিরিয়ড শেষ পর্যন্ত সাবস্ক্রিপশন চালু থাকে; ৭ দিনের মধ্যে সাপোর্টে রিফান্ডের আবেদন করুন।",
  },
];

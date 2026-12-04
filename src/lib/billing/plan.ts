export function computePlanExpiry(planType: "monthly" | "yearly", from = new Date()): Date {
  const days = planType === "yearly" ? 365 : 30;
  return new Date(from.getTime() + days * 24 * 60 * 60 * 1000);
}

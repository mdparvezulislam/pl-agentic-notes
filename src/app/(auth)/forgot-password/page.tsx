import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthIdentity, isPasswordResetEnabled } from "@/lib/auth";
import { ForgotPasswordScreen } from "@/components/auth/auth-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Reset your password",
  description: "Request a password reset link for your Porjukti Agentic Notes account.",
  robots: { index: false, follow: false },
};

export default async function ForgotPasswordPage() {
  const ctx = await getAuthIdentity().catch(() => null);
  if (ctx) redirect("/dashboard");

  return <ForgotPasswordScreen emailConfigured={isPasswordResetEnabled()} />;
}

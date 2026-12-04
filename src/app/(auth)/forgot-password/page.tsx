import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession, isPasswordResetEnabled } from "@/lib/auth";
import { ForgotPasswordScreen } from "@/components/auth/auth-form";

export const metadata: Metadata = {
  title: "Reset your password — PL Agentic Notebook",
  description: "Request a password reset link for your PL Agentic Notebook account.",
  robots: { index: false, follow: false },
};

export default async function ForgotPasswordPage() {
  const ctx = await getSession().catch(() => null);
  if (ctx) redirect("/dashboard");

  return <ForgotPasswordScreen emailConfigured={isPasswordResetEnabled()} />;
}

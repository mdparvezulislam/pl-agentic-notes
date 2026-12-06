import type { Metadata } from "next";
import { ResetPasswordScreen } from "@/components/auth/auth-form";

export const metadata: Metadata = {
  title: "Choose a new password",
  description: "Set a new password for your Porjukti Agentic Notes account.",
  robots: { index: false, follow: false },
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token.trim() : "";
  // Better Auth reset tokens are long random ids; short/garbage tokens are
  // rejected before we render a form that cannot succeed.
  const invalidToken = params.error === "INVALID_TOKEN" || token.length < 16;

  return <ResetPasswordScreen token={token} invalidToken={invalidToken} />;
}

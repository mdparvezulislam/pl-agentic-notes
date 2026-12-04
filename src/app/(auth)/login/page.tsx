import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession, isGoogleAuthEnabled } from "@/lib/auth";
import { resolveNextPath } from "@/lib/auth/validation";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = {
  title: "Sign in — PL Agentic Notebook",
  description:
    "Sign in to PL Agentic Notebook to open your Bangla-first AI notebooks, canvas drawings and research notes.",
  robots: { index: false, follow: true },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reset?: string }>;
}) {
  const params = await searchParams;
  const next = resolveNextPath(params.next);

  const ctx = await getSession().catch(() => null);
  if (ctx) redirect(next);

  return (
    <AuthForm
      mode="login"
      next={next}
      googleEnabled={isGoogleAuthEnabled()}
      notice={params.reset === "1" ? "Your password was updated. Sign in with the new password." : undefined}
    />
  );
}

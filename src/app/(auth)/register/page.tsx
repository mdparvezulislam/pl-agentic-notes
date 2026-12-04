import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession, isGoogleAuthEnabled } from "@/lib/auth";
import { resolveNextPath } from "@/lib/auth/validation";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = {
  title: "Create your free account — PL Agentic Notebook",
  description:
    "Create a free PL Agentic Notebook account: Bangla-English AI notes, paper templates, canvas tools and a study assistant.",
  robots: { index: false, follow: true },
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const next = resolveNextPath(params.next);

  const ctx = await getSession().catch(() => null);
  if (ctx) redirect(next);

  return <AuthForm mode="register" next={next} googleEnabled={isGoogleAuthEnabled()} />;
}

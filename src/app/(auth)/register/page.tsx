import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthIdentity, isGoogleAuthEnabled } from "@/lib/auth";
import { resolveNextPath } from "@/lib/auth/validation";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = {
  title: "Create your free account",
  description:
    "Create a free Porjukti Agentic Notes account: Bangla-English AI notes, 42 A4 templates, canvas tools and study assistant.",
  robots: { index: false, follow: true },
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const next = resolveNextPath(params.next);

  const ctx = await getAuthIdentity().catch(() => null);
  if (ctx) redirect(next);

  return <AuthForm mode="register" next={next} googleEnabled={isGoogleAuthEnabled()} />;
}

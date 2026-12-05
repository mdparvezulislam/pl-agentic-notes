import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AdminConsole } from "@/components/admin/admin-console";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const ctx = await getSession();
  if (!ctx) {
    redirect("/login?next=/admin");
  }

  if (ctx.user.role !== "admin") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-paper p-6 text-ink">
        <div className="max-w-md rounded-[var(--radius-xl)] border border-line bg-surface p-6 text-center shadow-paper">
          <h1 className="text-lg font-semibold">Admin Access Required</h1>
          <p className="mt-2 text-sm text-muted" lang="bn">
            এই অ্যাডমিন প্যানেলটি শুধুমাত্র অনুমোদিত অ্যাডমিনদের জন্য। আপনার ইমেইল{" "}
            <code className="rounded bg-paper-deep px-1.5 py-0.5 text-xs">{ctx.user.email}</code>{" "}
            অ্যাডমিন তালিকায় নেই।
          </p>
          <Link
            href="/dashboard"
            className="mt-5 inline-flex rounded-[var(--radius-md)] bg-accent px-4 py-2 text-xs font-medium text-white hover:opacity-95"
          >
            Back to Dashboard
          </Link>
        </div>
      </main>
    );
  }

  return (
    <AdminConsole
      adminUser={{
        id: ctx.user.id,
        name: ctx.user.name,
        email: ctx.user.email,
      }}
    />
  );
}

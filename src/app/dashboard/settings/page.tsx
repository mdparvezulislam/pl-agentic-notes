"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ThemeToggle } from "@/components/common/theme-toggle";

export default function SettingsPage() {
  const [name, setName] = useState("");
  const [locale, setLocale] = useState<"hybrid" | "en">("hybrid");
  const [banglaDigits, setBanglaDigits] = useState(false);
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(name.trim() ? { name: name.trim() } : {}),
          locale,
          banglaDigits,
        }),
      });
      if (!res.ok) {
        toast.error("সেটিংস সেভ করা যায়নি।");
        return;
      }
      toast.success("সেটিংস আপডেট হয়েছে!");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="border-b border-line bg-surface px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="rounded-[var(--radius-sm)] border border-line px-2.5 py-1.5 text-xs font-medium text-ink-soft hover:bg-paper-deep"
            >
              ← Dashboard
            </Link>
            <h1 className="text-base font-semibold">Settings</h1>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <form
          onSubmit={handleSave}
          className="space-y-5 rounded-[var(--radius-lg)] border border-line bg-surface p-6 shadow-paper"
        >
          <div>
            <label htmlFor="set-name" className="block text-sm font-medium text-ink">
              Display Name
            </label>
            <input
              id="set-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Update your name..."
              className="mt-1.5 h-10 w-full rounded-[var(--radius-md)] border border-line-strong bg-paper px-3 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="set-locale" className="block text-sm font-medium text-ink">
              Interface Language Mode
            </label>
            <select
              id="set-locale"
              value={locale}
              onChange={(e) => setLocale(e.target.value as "hybrid" | "en")}
              className="mt-1.5 h-10 w-full rounded-[var(--radius-md)] border border-line-strong bg-paper px-3 text-sm text-ink"
            >
              <option value="hybrid">Bangla-English Hybrid (EN Buttons + বাংলা গাইড)</option>
              <option value="en">English Only</option>
            </select>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-ink">
            <input
              type="checkbox"
              checked={banglaDigits}
              onChange={(e) => setBanglaDigits(e.target.checked)}
            />
            <span lang="bn">তারিখ ও সংখ্যায় বাংলা ডিজিট (০১-৯) দেখান</span>
          </label>

          <div className="flex items-center justify-between border-t border-line pt-4">
            <Link href="/dashboard/billing" className="text-xs font-medium text-accent hover:underline">
              Manage Plan &amp; bKash Billing →
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="h-10 rounded-[var(--radius-md)] bg-accent px-5 text-sm font-medium text-white hover:opacity-95 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}

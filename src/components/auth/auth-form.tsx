"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight01Icon, Loading03Icon } from "@hugeicons/core-free-icons";
import { authClient } from "@/lib/auth-client";
import { STRINGS } from "@/lib/i18n/strings";
import { ThemeToggle } from "@/components/common/theme-toggle";

interface AuthFormProps {
  mode: "login" | "register";
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const isRegister = mode === "register";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorBn, setErrorBn] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorBn(null);

    if (isRegister && name.trim().length < 2) {
      setErrorBn("অনুগ্রহ করে আপনার নাম লিখুন (কমপক্ষে ২ অক্ষর)।");
      return;
    }
    if (!email.includes("@")) {
      setErrorBn("সঠিক ইমেইল ঠিকানা লিখুন।");
      return;
    }
    if (password.length < 8) {
      setErrorBn("পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।");
      return;
    }

    setPending(true);
    try {
      if (isRegister) {
        const res = await authClient.signUp.email({
          name: name.trim(),
          email: email.trim(),
          password,
        });
        if (res.error) {
          setErrorBn(
            res.error.message?.toLowerCase().includes("exist")
              ? "এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা হয়েছে।"
              : res.error.message || "রেজিস্ট্রেশন করা যায়নি।",
          );
          return;
        }
      } else {
        const res = await authClient.signIn.email({
          email: email.trim(),
          password,
        });
        if (res.error) {
          setErrorBn("ইমেইল বা পাসওয়ার্ড সঠিক নয়। আবার চেষ্টা করুন।");
          return;
        }
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setErrorBn("নেটওয়ার্ক সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।");
    } finally {
      setPending(false);
    }
  }

  async function handleGoogle() {
    setErrorBn(null);
    setPending(true);
    try {
      await authClient.signIn.social({
        provider: "google",
        callbackURL: "/dashboard",
      });
    } catch {
      setErrorBn("Google লগইন চালু করা যায়নি।");
      setPending(false);
    }
  }

  return (
    <div className="grid min-h-screen grid-cols-1 bg-paper text-ink lg:grid-cols-2">
      <div className="flex flex-col justify-between px-5 py-8 sm:px-10">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] bg-accent text-sm font-semibold text-white">
              PL
            </span>
            <span className="text-base font-semibold tracking-tight">{STRINGS.brandName}</span>
          </Link>
          <ThemeToggle />
        </div>

        <div className="mx-auto w-full max-w-[400px] py-10">
          <h1 className="text-2xl font-semibold tracking-tight">
            {isRegister ? STRINGS.auth.signUpTitle : STRINGS.auth.signInTitle}
          </h1>
          <p lang="bn" className="mt-1.5 text-sm text-ink-soft">
            {isRegister ? STRINGS.auth.signUpBn : STRINGS.auth.signInBn}
          </p>

          <button
            type="button"
            disabled={pending}
            onClick={handleGoogle}
            className="mt-6 flex h-11 w-full items-center justify-center gap-2.5 rounded-[var(--radius-md)] border border-line-strong bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-paper-deep disabled:opacity-60"
          >
            <span>{STRINGS.auth.googleBtn}</span>
          </button>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-line" />
            <span className="text-xs text-muted">OR</span>
            <div className="h-px flex-1 bg-line" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {isRegister && (
              <div>
                <label htmlFor="auth-name" className="block text-sm font-medium text-ink">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="আপনার নাম লিখুন"
                  className="mt-1.5 h-11 w-full rounded-[var(--radius-md)] border border-line-strong bg-surface px-3.5 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-sm font-medium text-ink">
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 h-11 w-full rounded-[var(--radius-md)] border border-line-strong bg-surface px-3.5 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-sm font-medium text-ink">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                autoComplete={isRegister ? "new-password" : "current-password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="কমপক্ষে ৮ অক্ষর"
                className="mt-1.5 h-11 w-full rounded-[var(--radius-md)] border border-line-strong bg-surface px-3.5 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none"
              />
              {isRegister && (
                <p lang="bn" className="mt-1 text-xs text-muted">
                  নিরাপত্তার জন্য কমপক্ষে ৮ অক্ষরের পাসওয়ার্ড ব্যবহার করুন।
                </p>
              )}
            </div>

            {errorBn && (
              <p
                lang="bn"
                role="alert"
                className="rounded-[var(--radius-sm)] border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
              >
                {errorBn}
              </p>
            )}

            <button
              type="submit"
              disabled={pending}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-[var(--radius-md)] bg-accent px-4 text-sm font-medium text-white transition-opacity hover:opacity-95 disabled:opacity-60"
            >
              {pending ? (
                <HugeiconsIcon icon={Loading03Icon} size={18} className="animate-spin" />
              ) : (
                <>
                  <span>{isRegister ? "Create Account" : "Sign In"}</span>
                  <HugeiconsIcon icon={ArrowRight01Icon} size={18} />
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-ink-soft">
            {isRegister ? "Already have an account? " : "New to PL Agentic Notebook? "}
            <Link
              href={isRegister ? "/login" : "/register"}
              className="font-medium text-accent underline-offset-4 hover:underline"
            >
              {isRegister ? "Sign in" : "Create free account"}
            </Link>
          </p>
        </div>

        <p className="text-xs text-muted">Projukti Labs · Paper &amp; Ink Smart Notebook</p>
      </div>

      {/* Right paper preview */}
      <aside className="hidden items-center justify-center border-l border-line bg-paper-deep p-12 lg:flex">
        <div className="w-full max-w-md rounded-[var(--radius-lg)] border border-line bg-surface p-8 shadow-paper">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <span className="text-xs font-medium text-muted">Physics · Lecture 04</span>
            <span className="rounded-full bg-ai-tint px-2.5 py-0.5 text-xs font-medium text-ai">
              AI Note
            </span>
          </div>
          <div className="mt-5 space-y-4">
            <h2 className="font-[family-name:var(--font-hand-bn)] text-2xl text-ink" lang="bn">
              সালোকসংশ্লেষণ (Photosynthesis)
            </h2>
            <p lang="bn" className="text-sm text-ink-soft">
              যে জৈব রাসায়নিক প্রক্রিয়ায় সবুজ উদ্ভিদ সূর্যালোকের উপস্থিতিতে শর্করা জাতীয় খাদ্য তৈরি
              করে, তাকে সালোকসংশ্লেষণ বলে।
            </p>
            <div className="rounded-[var(--radius-md)] bg-[var(--sticky-yellow)] p-3.5 text-sm text-[var(--sticky-yellow-ink)]">
              <p className="font-semibold">Quick Formula</p>
              <p className="mt-1 font-mono text-xs">6CO₂ + 12H₂O → C₆H₁₂O₆ + 6O₂ + 6H₂O</p>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}

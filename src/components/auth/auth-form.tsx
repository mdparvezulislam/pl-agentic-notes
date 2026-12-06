"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Alert02Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  CheckmarkCircle02Icon,
  GoogleIcon,
  Loading03Icon,
  LockPasswordIcon,
  Mail01Icon,
  SparklesIcon,
  UserIcon,
  ViewIcon,
  ViewOffIcon,
} from "@hugeicons/core-free-icons";
import { authClient } from "@/lib/auth-client";
import { BrandLogo } from "@/components/common/brand-logo";
import { STRINGS } from "@/lib/i18n/strings";
import { ThemeToggle } from "@/components/common/theme-toggle";
import {
  resolveNextPath,
  validateEmailValue,
  validateNameValue,
  validatePasswordValue,
  type FieldErrors,
} from "@/lib/auth/client-validation";

export interface AuthFormProps {
  mode: "login" | "register";
  /** Server-computed: Google OAuth is only offered when both keys exist. */
  googleEnabled?: boolean;
  /** Safe, same-origin path to land on after auth. */
  next?: string;
  /** Optional one-line notice (e.g. after a password reset). */
  notice?: string;
}

interface FieldProps {
  id: string;
  label: string;
  helper?: string;
  error?: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}

function Field({ id, label, helper, error, icon, children }: FieldProps) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-ink">
        {label}
      </label>
      <div className="relative mt-1.5">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true">
          {icon}
        </span>
        {children}
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 flex items-start gap-1.5 text-xs text-danger">
          <HugeiconsIcon icon={Alert02Icon} size={13} strokeWidth={1.8} className="mt-0.5 shrink-0" />
          {error}
        </p>
      ) : (
        helper && (
          <p lang="bn" className="mt-1.5 text-xs text-muted">
            {helper}
          </p>
        )
      )}
    </div>
  );
}

function inputClass(hasError: boolean): string {
  return `h-12 w-full rounded-[var(--radius-md)] border bg-surface pl-10 pr-3.5 text-base text-ink placeholder:text-muted focus:outline-none sm:h-11 sm:text-sm ${
    hasError ? "border-danger focus:border-danger" : "border-line-strong focus:border-accent"
  }`;
}

function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-app grid-cols-1 bg-paper text-ink lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col justify-between px-5 pb-8 pt-safe sm:px-10 sm:py-8">
        <div className="flex items-center justify-between pt-4 sm:pt-0">
          <BrandLogo href="/" />
          <ThemeToggle />
        </div>

        <div className="mx-auto w-full max-w-[420px] py-8 sm:py-10">{children}</div>

        <p className="text-app-xs text-muted">Projukti Labs · Paper &amp; Ink Smart Notebook</p>
      </div>

      {/* Right: a ruled notebook sheet with one AI note on it — desktop only. */}
      <aside className="relative hidden items-center justify-center overflow-hidden border-l border-line bg-paper-deep p-12 lg:flex">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-90"
          style={{
            background:
              "radial-gradient(60% 50% at 20% 10%, var(--accent-tint) 0%, transparent 70%), radial-gradient(55% 45% at 85% 85%, var(--ai-tint) 0%, transparent 72%), linear-gradient(160deg, var(--paper-deep) 0%, var(--paper) 100%)",
          }}
        />
        {/* Ruled paper + red margin line, drawn with gradients (no image payload). */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            backgroundImage:
              "repeating-linear-gradient(to bottom, transparent 0 31px, var(--line) 31px 32px), linear-gradient(to right, transparent 0 63px, color-mix(in oklab, var(--danger) 35%, transparent) 63px 64px, transparent 64px)",
            backgroundPosition: "center",
            maskImage: "radial-gradient(80% 70% at 50% 50%, black 30%, transparent 100%)",
            WebkitMaskImage: "radial-gradient(80% 70% at 50% 50%, black 30%, transparent 100%)",
          }}
        />
        <div className="relative w-full max-w-md rotate-[-1.2deg] rounded-[var(--radius-lg)] border border-line bg-surface p-8 shadow-lift">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <span className="text-xs font-medium text-muted">Physics · Lecture 04</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-ai-tint px-2.5 py-0.5 text-xs font-medium text-ai">
              <HugeiconsIcon icon={SparklesIcon} size={12} strokeWidth={2} />
              AI note
            </span>
          </div>
          <div className="mt-5 space-y-4">
            <h2 className="font-[family-name:var(--font-hand-bn)] text-2xl text-ink" lang="bn">
              সালোকসংশ্লেষণ (Photosynthesis)
            </h2>
            <p lang="bn" className="text-sm text-ink-soft" style={{ lineHeight: 1.8 }}>
              যে জৈব রাসায়নিক প্রক্রিয়ায় সবুজ উদ্ভিদ সূর্যালোকের উপস্থিতিতে শর্করা জাতীয় খাদ্য তৈরি
              করে, তাকে সালোকসংশ্লেষণ বলে।
            </p>
            <div className="rounded-[var(--radius-md)] bg-[var(--sticky-yellow)] p-3.5 text-sm text-[var(--sticky-yellow-ink)]">
              <p className="font-semibold">Quick formula</p>
              <p className="mt-1 font-mono text-xs">6CO₂ + 12H₂O → C₆H₁₂O₆ + 6O₂ + 6H₂O</p>
            </div>
            <div className="flex items-center gap-2 rounded-[var(--radius-md)] border border-line bg-paper px-3 py-2 text-xs text-ink-soft">
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={15} strokeWidth={1.8} className="text-success" />
              Written by the agent · placement checked
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}

export function AuthForm({ mode, googleEnabled = false, next, notice }: AuthFormProps) {
  const router = useRouter();
  const isRegister = mode === "register";
  const nextTarget = resolveNextPath(next);

  useEffect(() => {
    router.prefetch(nextTarget);
  }, [router, nextTarget]);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [googlePending, setGooglePending] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (pending || googlePending) return;
    setServerError(null);

    if (isRegister) {
      const nextErrors: FieldErrors = {};
      const nameRes = validateNameValue(name);
      if (!nameRes.ok) nextErrors.name = nameRes.error;
      const emailRes = validateEmailValue(email);
      if (!emailRes.ok) nextErrors.email = emailRes.error;
      const pwErr = validatePasswordValue(password);
      if (pwErr) nextErrors.password = pwErr;
      if (Object.keys(nextErrors).length > 0) {
        setErrors(nextErrors);
        return;
      }
      setErrors({});
      setPending(true);
      try {
        const result = await authClient.signUp.email({
          name: nameRes.ok ? nameRes.value : name.trim(),
          email: emailRes.ok ? emailRes.value : email.trim(),
          password,
        });
        if (result.error) {
          const message = result.error.message?.toLowerCase() ?? "";
          if (result.error.status && result.error.status >= 500) {
            setServerError(
              "Server error while creating account. Please try again. / সার্ভার সমস্যার কারণে অ্যাকাউন্ট তৈরি করা যায়নি।",
            );
          } else if (result.error.status === 429) {
            setServerError(
              "Too many attempts. Please wait a minute and try again. / অনেকবার চেষ্টা করা হয়েছে, কিছুক্ষণ পর আবার চেষ্টা করুন।",
            );
          } else if (message.includes("exist")) {
            setErrors({ email: "An account with this email already exists." });
          } else {
            setServerError(result.error.message || "Could not create your account. Try again.");
          }
          return;
        }
        router.replace(nextTarget);
        router.refresh();
      } catch {
        setServerError("Network problem. Check your connection and try again.");
      } finally {
        setPending(false);
      }
      return;
    }

    const loginErrors: FieldErrors = {};
    const emailRes = validateEmailValue(email);
    if (!emailRes.ok) loginErrors.email = emailRes.error;
    const pwErr = validatePasswordValue(password);
    if (pwErr) loginErrors.password = pwErr;
    if (Object.keys(loginErrors).length > 0) {
      setErrors(loginErrors);
      return;
    }
    setErrors({});
    setPending(true);
    try {
      const result = await authClient.signIn.email({
        email: emailRes.ok ? emailRes.value : email.trim(),
        password,
        rememberMe: true,
      });
      if (result.error) {
        if (result.error.status && result.error.status >= 500) {
          setServerError(
            "Server error while signing in. Please try again. / সার্ভার সমস্যার কারণে লগইন করা যায়নি।",
          );
        } else if (result.error.status === 429) {
          setServerError(
            "Too many login attempts. Please wait a minute. / অনেকবার চেষ্টা করা হয়েছে, কিছুক্ষণ পর আবার চেষ্টা করুন।",
          );
        } else if (result.error.code === "EMAIL_NOT_VERIFIED") {
          setServerError(
            "Please verify your email before signing in. / লগইন করার আগে ইমেইল ভেরিফাই করুন।",
          );
        } else {
          setServerError("Email or password is incorrect. / ইমেইল বা পাসওয়ার্ড সঠিক নয়।");
        }
        return;
      }
      router.replace(nextTarget);
      router.refresh();
    } catch {
      setServerError("Network problem. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  async function handleGoogle() {
    if (pending || googlePending) return;
    setServerError(null);
    setErrors({});
    setGooglePending(true);
    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: nextTarget,
        errorCallbackURL: "/login",
      });
      // On success the auth client redirects the browser. Only an explicit
      // error keeps the user here — and it must never leave a stuck spinner.
      if (result?.error) {
        setServerError(result.error.message || "Google sign-in could not start. Try email instead.");
        setGooglePending(false);
      }
    } catch {
      setServerError("Google sign-in could not start. Try email instead.");
      setGooglePending(false);
    }
  }

  return (
    <AuthShell>
      <h1 className="text-app-2xl font-semibold tracking-tight sm:text-app-3xl">
        {isRegister ? STRINGS.auth.signUpTitle : STRINGS.auth.signInTitle}
      </h1>
      <p lang="bn" className="mt-1.5 text-app-base leading-[1.7] text-ink-soft">
        {isRegister ? STRINGS.auth.signUpBn : STRINGS.auth.signInBn}
      </p>

      {notice && (
        <p
          role="status"
          className="mt-4 flex items-start gap-2 rounded-[var(--radius-md)] border border-success/30 bg-success/10 px-3 py-2 text-sm text-ink"
        >
          <HugeiconsIcon icon={CheckmarkCircle02Icon} size={16} strokeWidth={1.8} className="mt-0.5 shrink-0 text-success" />
          {notice}
        </p>
      )}

      {googleEnabled && (
        <>
          <button
            type="button"
            disabled={pending || googlePending}
            onClick={() => void handleGoogle()}
            className="mt-6 flex h-11 w-full items-center justify-center gap-2.5 rounded-[var(--radius-md)] border border-line-strong bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-paper-deep focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-60"
          >
            {googlePending ? (
              <HugeiconsIcon icon={Loading03Icon} size={18} className="animate-spin" />
            ) : (
              <HugeiconsIcon icon={GoogleIcon} size={18} strokeWidth={1.8} />
            )}
            <span>{STRINGS.auth.googleBtn}</span>
          </button>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-line" />
            <span className="text-xs text-muted">OR</span>
            <div className="h-px flex-1 bg-line" />
          </div>
        </>
      )}

      <form onSubmit={(event) => void handleSubmit(event)} className={googleEnabled ? "space-y-4" : "mt-6 space-y-4"} noValidate>
        {isRegister && (
          <Field
            id="auth-name"
            label="Full name"
            helper="আপনার পুরো নাম লিখুন (কমপক্ষে ২ অক্ষর)।"
            error={errors.name}
            icon={<HugeiconsIcon icon={UserIcon} size={17} strokeWidth={1.8} />}
          >
            <input
              id="auth-name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
              }}
              placeholder="আপনার নাম"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "auth-name-error" : undefined}
              className={inputClass(Boolean(errors.name))}
            />
          </Field>
        )}

        <Field
          id="auth-email"
          label="Email"
          helper="যে ইমেইলে অ্যাকাউন্ট খুলেছেন সেটি দিন।"
          error={errors.email}
          icon={<HugeiconsIcon icon={Mail01Icon} size={17} strokeWidth={1.8} />}
        >
          <input
            id="auth-email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
            }}
            placeholder="you@example.com"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "auth-email-error" : undefined}
            className={inputClass(Boolean(errors.email))}
          />
        </Field>

        <Field
          id="auth-password"
          label="Password"
          helper={isRegister ? "নিরাপত্তার জন্য কমপক্ষে ৮ অক্ষরের পাসওয়ার্ড ব্যবহার করুন।" : undefined}
          error={errors.password}
          icon={<HugeiconsIcon icon={LockPasswordIcon} size={17} strokeWidth={1.8} />}
        >
          <input
            id="auth-password"
            type={showPassword ? "text" : "password"}
            autoComplete={isRegister ? "new-password" : "current-password"}
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
            }}
            placeholder={isRegister ? "কমপক্ষে ৮ অক্ষর" : "••••••••"}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? "auth-password-error" : undefined}
            className={`${inputClass(Boolean(errors.password))} pr-11`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            className="absolute right-0.5 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-[var(--radius-sm)] text-muted hover:bg-paper-deep hover:text-ink sm:right-1.5 sm:h-8 sm:w-8"
          >
            <HugeiconsIcon icon={showPassword ? ViewOffIcon : ViewIcon} size={18} strokeWidth={1.8} />
          </button>
        </Field>

        {!isRegister && (
          <div className="flex justify-end">
            <Link href="/forgot-password" className="inline-flex min-h-[44px] items-center text-xs font-medium text-accent underline-offset-4 hover:underline sm:min-h-0 sm:py-1.5">
              Forgot password?
            </Link>
          </div>
        )}

        {serverError && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-[var(--radius-sm)] border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
          >
            <HugeiconsIcon icon={Alert02Icon} size={15} strokeWidth={1.8} className="mt-0.5 shrink-0" />
            {serverError}
          </p>
        )}

        <button
          type="submit"
          disabled={pending || googlePending}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-[var(--radius-md)] bg-accent px-4 text-sm font-semibold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60 sm:h-11"
        >
          {pending ? (
            <HugeiconsIcon icon={Loading03Icon} size={18} className="animate-spin" />
          ) : (
            <>
              <span>{isRegister ? "Create account" : "Sign in"}</span>
              <HugeiconsIcon icon={ArrowRight01Icon} size={18} strokeWidth={1.8} />
            </>
          )}
        </button>

        <p lang="bn" className="text-center text-[11px] text-muted">
          একবার লগইন করলে ৯০ দিন পর্যন্ত সেভ থাকবে — বারবার লগইন করতে হবে না।
        </p>
      </form>

      <p className="mt-6 text-center text-sm text-ink-soft">
        {isRegister ? "Already have an account? " : "New to Porjukti Agentic Notes? "}
        <Link
          href={isRegister ? "/login" : "/register"}
          className="inline-flex min-h-[44px] items-center font-medium text-accent underline-offset-4 hover:underline sm:min-h-0 sm:py-1.5"
        >
          {isRegister ? "Sign in" : "Create a free account"}
        </Link>
      </p>
    </AuthShell>
  );
}

export interface ForgotPasswordScreenProps {
  /** False when no transactional email provider is configured. */
  emailConfigured: boolean;
}

export function ForgotPasswordScreen({ emailConfigured }: ForgotPasswordScreenProps) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    const emailRes = validateEmailValue(email);
    if (!emailRes.ok) {
      setError(emailRes.error);
      return;
    }
    setError(null);
    setPending(true);
    try {
      const result = await authClient.requestPasswordReset({
        email: emailRes.value,
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (result.error) {
        setError(result.error.message || "Could not send the reset email. Try again.");
        return;
      }
      // Neutral confirmation — never reveal whether the account exists.
      setSent(true);
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthShell>
      <Link
        href="/login"
        className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-medium text-ink-soft hover:text-ink sm:min-h-0 sm:py-1.5"
      >
        <HugeiconsIcon icon={ArrowLeft01Icon} size={15} strokeWidth={1.8} />
        Back to sign in
      </Link>

      <h1 className="mt-4 text-app-2xl font-semibold tracking-tight">Reset your password</h1>
      <p lang="bn" className="mt-1.5 text-app-base leading-[1.7] text-ink-soft">
        আপনার অ্যাকাউন্টের ইমেইল দিন — আমরা একটি রিসেট লিংক পাঠাব।
      </p>

      {!emailConfigured ? (
        <div className="mt-6 space-y-3 rounded-[var(--radius-md)] border border-line bg-surface p-4">
          <p className="text-sm font-medium text-ink">Password reset email is not configured yet.</p>
          <p lang="bn" className="text-sm text-ink-soft">
            এই সার্ভারে ইমেইল সার্ভিস কনফিগার করা নেই, তাই স্বয়ংক্রিয় রিসেট লিংক পাঠানো যাচ্ছে না।
          </p>
          <p className="text-xs text-muted">
            Self-hosted admins: set <code className="rounded bg-paper-deep px-1 py-0.5">EMAIL_API_URL</code> +{" "}
            <code className="rounded bg-paper-deep px-1 py-0.5">EMAIL_API_KEY</code> (or{" "}
            <code className="rounded bg-paper-deep px-1 py-0.5">RESEND_API_KEY</code>) and{" "}
            <code className="rounded bg-paper-deep px-1 py-0.5">EMAIL_FROM</code>, then restart the app.
          </p>
          <a
            href="mailto:support@projuktilabs.com"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-[var(--radius-md)] border border-line bg-paper px-4 text-sm font-medium text-ink hover:bg-paper-deep"
          >
            <HugeiconsIcon icon={Mail01Icon} size={16} strokeWidth={1.8} />
            Contact support
          </a>
        </div>
      ) : sent ? (
        <div role="status" className="mt-6 flex items-start gap-2 rounded-[var(--radius-md)] border border-success/30 bg-success/10 px-4 py-3 text-sm text-ink">
          <HugeiconsIcon icon={CheckmarkCircle02Icon} size={17} strokeWidth={1.8} className="mt-0.5 shrink-0 text-success" />
          <span>
            If this email is registered, a reset link is on its way. It expires in one hour.
            <span lang="bn" className="mt-1 block text-xs text-ink-soft">
              এই ইমেইল নিবন্ধিত থাকলে একটি রিসেট লিংক পাঠানো হয়েছে (এক ঘণ্টা পর্যন্ত বৈধ)।
            </span>
          </span>
        </div>
      ) : (
        <form onSubmit={(event) => void handleSubmit(event)} className="mt-6 space-y-4" noValidate>
          <Field
            id="forgot-email"
            label="Email"
            error={error ?? undefined}
            icon={<HugeiconsIcon icon={Mail01Icon} size={17} strokeWidth={1.8} />}
          >
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (error) setError(null);
              }}
              placeholder="you@example.com"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "forgot-email-error" : undefined}
              className={inputClass(Boolean(error))}
            />
          </Field>

          <button
            type="submit"
            disabled={pending}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-[var(--radius-md)] bg-accent px-4 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60 sm:h-11"
          >
            {pending ? (
              <HugeiconsIcon icon={Loading03Icon} size={18} className="animate-spin" />
            ) : (
              <>
                <span>Send reset link</span>
                <HugeiconsIcon icon={ArrowRight01Icon} size={18} strokeWidth={1.8} />
              </>
            )}
          </button>
        </form>
      )}
    </AuthShell>
  );
}

export interface ResetPasswordScreenProps {
  token: string;
  /** Set when the reset link is missing/expired (query `error=INVALID_TOKEN`). */
  invalidToken?: boolean;
}

export function ResetPasswordScreen({ token, invalidToken = false }: ResetPasswordScreenProps) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  const unusable = invalidToken || token.trim().length === 0;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (pending || unusable) return;
    const nextErrors: FieldErrors = {};
    const pwErr = validatePasswordValue(password);
    if (pwErr) nextErrors.password = pwErr;
    if (!confirmPassword) nextErrors.confirmPassword = "Confirm your new password.";
    else if (password !== confirmPassword) nextErrors.confirmPassword = "Passwords do not match.";
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    setPending(true);
    try {
      const result = await authClient.resetPassword({
        newPassword: password,
        token,
      });
      if (result.error) {
        setErrors({ form: result.error.message || "This reset link is invalid or has expired." });
        return;
      }
      setDone(true);
      window.setTimeout(() => {
        router.push("/login?reset=1");
        router.refresh();
      }, 900);
    } catch {
      setErrors({ form: "Network problem. Check your connection and try again." });
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthShell>
      <Link
        href="/login"
        className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-medium text-ink-soft hover:text-ink sm:min-h-0 sm:py-1.5"
      >
        <HugeiconsIcon icon={ArrowLeft01Icon} size={15} strokeWidth={1.8} />
        Back to sign in
      </Link>

      <h1 className="mt-4 text-app-2xl font-semibold tracking-tight">Choose a new password</h1>
      <p lang="bn" className="mt-1.5 text-app-base leading-[1.7] text-ink-soft">
        নতুন পাসওয়ার্ড দিন (কমপক্ষে ৮ অক্ষর)। রিসেট করার পর আবার লগইন করতে হবে।
      </p>

      {unusable ? (
        <div className="mt-6 space-y-3 rounded-[var(--radius-md)] border border-danger/30 bg-danger/10 p-4">
          <p className="text-sm font-medium text-danger">This reset link is invalid or has expired.</p>
          <p lang="bn" className="text-sm text-ink-soft">
            লিংকটির মেয়াদ শেষ হয়ে থাকতে পারে। অনুগ্রহ করে আবার রিসেট লিংক চান।
          </p>
          <Link
            href="/forgot-password"
            className="inline-flex h-10 items-center justify-center rounded-[var(--radius-md)] bg-accent px-4 text-sm font-semibold text-white hover:opacity-95"
          >
            Request a new link
          </Link>
        </div>
      ) : done ? (
        <div role="status" className="mt-6 flex items-start gap-2 rounded-[var(--radius-md)] border border-success/30 bg-success/10 px-4 py-3 text-sm text-ink">
          <HugeiconsIcon icon={CheckmarkCircle02Icon} size={17} strokeWidth={1.8} className="mt-0.5 shrink-0 text-success" />
          <span>
            Password updated. Redirecting to sign in…
            <span lang="bn" className="mt-1 block text-xs text-ink-soft">
              পাসওয়ার্ড আপডেট হয়েছে। লগইন পেজে নিয়ে যাওয়া হচ্ছে…
            </span>
          </span>
        </div>
      ) : (
        <form onSubmit={(event) => void handleSubmit(event)} className="mt-6 space-y-4" noValidate>
          <Field
            id="reset-password"
            label="New password"
            helper="কমপক্ষে ৮ অক্ষরের শক্ত পাসওয়ার্ড ব্যবহার করুন।"
            error={errors.password}
            icon={<HugeiconsIcon icon={LockPasswordIcon} size={17} strokeWidth={1.8} />}
          >
            <input
              id="reset-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
              }}
              placeholder="কমপক্ষে ৮ অক্ষর"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? "reset-password-error" : undefined}
              className={`${inputClass(Boolean(errors.password))} pr-11`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-[var(--radius-sm)] text-muted hover:bg-paper-deep hover:text-ink"
            >
              <HugeiconsIcon icon={showPassword ? ViewOffIcon : ViewIcon} size={17} strokeWidth={1.8} />
            </button>
          </Field>

          <Field
            id="reset-confirm"
            label="Confirm new password"
            error={errors.confirmPassword}
            icon={<HugeiconsIcon icon={LockPasswordIcon} size={17} strokeWidth={1.8} />}
          >
            <input
              id="reset-confirm"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                if (errors.confirmPassword) {
                  setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                }
              }}
              placeholder="আবার পাসওয়ার্ড লিখুন"
              aria-invalid={Boolean(errors.confirmPassword)}
              aria-describedby={errors.confirmPassword ? "reset-confirm-error" : undefined}
              className={inputClass(Boolean(errors.confirmPassword))}
            />
          </Field>

          {errors.form && (
            <p role="alert" className="rounded-[var(--radius-sm)] border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
              {errors.form}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-[var(--radius-md)] bg-accent px-4 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60 sm:h-11"
          >
            {pending ? (
              <HugeiconsIcon icon={Loading03Icon} size={18} className="animate-spin" />
            ) : (
              <>
                <span>Update password</span>
                <HugeiconsIcon icon={ArrowRight01Icon} size={18} strokeWidth={1.8} />
              </>
            )}
          </button>
        </form>
      )}
    </AuthShell>
  );
}

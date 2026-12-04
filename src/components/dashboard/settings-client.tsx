"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Alert02Icon,
  ArrowRight01Icon,
  BellIcon,
  CheckmarkCircle02Icon,
  CloudServerIcon,
  CreditCardIcon,
  Delete02Icon,
  LockIcon,
  Moon02Icon,
  PaintBoardIcon,
  Sun03Icon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { ConnectDialog } from "@/components/dashboard/connect-dialog";
import { StripePortalButton } from "@/components/billing/stripe-buttons";
import { formatBdt, toBanglaDigits, type PlanCard, type PlanId } from "@/lib/billing/plans";
import type { ServiceRow, ServiceStatus } from "@/lib/connect/service-status";

type TabKey =
  | "profile"
  | "account"
  | "appearance"
  | "notifications"
  | "billing"
  | "connections"
  | "danger";

interface UserSettings {
  theme?: "light" | "dark" | "system";
  locale?: "hybrid" | "en";
  banglaDigits?: boolean;
  reduceMotion?: boolean;
  notifications?: {
    product?: boolean;
    ai?: boolean;
    billing?: boolean;
    weeklyDigest?: boolean;
  };
}

interface ConnectInfo {
  configured: boolean;
  connected: boolean;
  projectName: string | null;
  accountEmail: string | null;
  connectedAt: string | null;
  services: ServiceRow[];
  overall: ServiceStatus;
  byoUnlocked: boolean;
}

interface SettingsClientProps {
  user: {
    id: string;
    name: string;
    email: string;
    image: string | null;
    role: string;
    plan: string;
    createdAt: string | Date;
    settings: UserSettings;
  };
  usage: {
    aiActionsUsed: number;
    aiActionsLimit: number;
    aiPagesUsed: number;
    aiPagesLimit: number;
    isPro: boolean;
    byo: boolean;
  };
  subscription: {
    provider: string;
    status: string;
    plan: string;
    currentPeriodEnd: string | Date | null;
    cancelAtPeriodEnd: boolean;
    hasCustomer: boolean;
  } | null;
  connect: ConnectInfo;
  plans: PlanCard[];
  stripeConfigured: boolean;
  bkashNumber: string;
  googleEnabled: boolean;
}

async function parseError(response: Response): Promise<string> {
  try {
    const data: unknown = await response.json();
    if (typeof data === "object" && data !== null && "error" in data) {
      const error = (data as { error?: unknown }).error;
      if (typeof error === "object" && error !== null) {
        const record = error as Record<string, unknown>;
        if (typeof record.messageBn === "string") return record.messageBn;
        if (typeof record.message === "string") return record.message;
      }
    }
  } catch {
    // fall through
  }
  return "সেটিংস আপডেট করা যায়নি।";
}

function formatDate(value: string | Date | null): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
  }).format(date);
}

const TABS: Array<{ key: TabKey; label: string; icon: typeof UserIcon }> = [
  { key: "profile", label: "Profile", icon: UserIcon },
  { key: "account", label: "Account", icon: LockIcon },
  { key: "appearance", label: "Appearance", icon: PaintBoardIcon },
  { key: "notifications", label: "Notifications", icon: BellIcon },
  { key: "billing", label: "Subscription", icon: CreditCardIcon },
  { key: "connections", label: "CloudHike", icon: CloudServerIcon },
  { key: "danger", label: "Danger zone", icon: Alert02Icon },
];

/** Full settings surface: profile, appearance, notifications, billing, connections, danger. */
export function SettingsClient({
  user,
  usage,
  subscription,
  connect,
  plans,
  stripeConfigured,
  bkashNumber,
  googleEnabled,
}: SettingsClientProps) {
  const router = useRouter();
  const { setTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<TabKey>("profile");
  const [name, setName] = useState(user.name);
  const [locale, setLocale] = useState<"hybrid" | "en">(user.settings.locale ?? "hybrid");
  const [theme, setThemeChoice] = useState<"light" | "dark" | "system">(
    user.settings.theme ?? "system",
  );
  const [banglaDigits, setBanglaDigits] = useState(user.settings.banglaDigits ?? false);
  const [reduceMotion, setReduceMotion] = useState(user.settings.reduceMotion ?? false);
  const [notifications, setNotifications] = useState({
    product: user.settings.notifications?.product ?? true,
    ai: user.settings.notifications?.ai ?? true,
    billing: user.settings.notifications?.billing ?? true,
    weeklyDigest: user.settings.notifications?.weeklyDigest ?? false,
  });
  const [saving, setSaving] = useState<string | null>(null);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [connectOpen, setConnectOpen] = useState(false);
  const [connectInfo, setConnectInfo] = useState<ConnectInfo>(connect);
  const [deleteText, setDeleteText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const tabId = useId();
  const themeApplied = useRef(false);

  const currentPlan: PlanId = usage.isPro && (user.plan === "monthly" || user.plan === "yearly")
    ? user.plan
    : "free";
  const planCard = plans.find((plan) => plan.id === currentPlan);
  const initials = user.name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  useEffect(() => {
    if (themeApplied.current) return;
    themeApplied.current = true;
    if (user.settings.theme) setTheme(user.settings.theme);
  }, [user.settings.theme, setTheme]);

  useEffect(() => {
    document.documentElement.dataset.reduceMotion = reduceMotion ? "true" : "false";
  }, [reduceMotion]);

  async function save(patch: Record<string, unknown>, options: { key: string; success?: string }) {
    setSaving(options.key);
    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!response.ok) {
        toast.error(await parseError(response));
        return false;
      }
      if (options.success) toast.success(options.success);
      return true;
    } catch {
      toast.error("নেটওয়ার্ক সমস্যা হয়েছে।");
      return false;
    } finally {
      setSaving(null);
    }
  }

  async function handleSaveProfile(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setProfileMessage("নাম অন্তত ২ অক্ষরের হতে হবে।");
      return;
    }
    setProfileMessage(null);
    const ok = await save({ name: trimmed }, { key: "profile", success: "প্রোফাইল আপডেট হয়েছে!" });
    if (!ok) return;
    router.refresh();
  }

  async function handleTheme(next: "light" | "dark" | "system") {
    setThemeChoice(next);
    setTheme(next);
    await save({ theme: next }, { key: "theme" });
  }

  async function handleNotificationToggle(key: keyof typeof notifications, value: boolean) {
    const next = { ...notifications, [key]: value };
    setNotifications(next);
    await save({ notifications: next }, { key: `notif-${key}`, success: "নোটিফিকেশন সেটিংস সেভ হয়েছে।" });
  }

  async function handleDeleteAccount() {
    setDeleting(true);
    try {
      const response = await fetch("/api/settings", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: "DELETE" }),
      });
      if (!response.ok) {
        toast.error(await parseError(response));
        return;
      }
      await authClient.signOut().catch(() => undefined);
      toast.success("আপনার অ্যাকাউন্ট এবং সব ডেটা ডিলিট হয়েছে।");
      router.push("/");
      router.refresh();
    } catch {
      toast.error("নেটওয়ার্ক সমস্যা হয়েছে।");
    } finally {
      setDeleting(false);
    }
  }

  async function refreshConnectStatus() {
    try {
      const response = await fetch("/api/connect/status");
      if (!response.ok) return;
      const data: unknown = await response.json();
      if (typeof data !== "object" || data === null) return;
      const record = data as Partial<ConnectInfo>;
      setConnectInfo((previous) => ({ ...previous, ...record }));
    } catch {
      // keep current info
    }
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 lg:flex-row">
      <nav
        aria-label="Settings sections"
        className="flex shrink-0 gap-1 overflow-x-auto pb-1 lg:w-56 lg:flex-col lg:pb-0"
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              id={`${tabId}-${tab.key}`}
              aria-selected={active}
              aria-controls={`${tabId}-${tab.key}-panel`}
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-[var(--radius-md)] px-3 py-2 text-xs font-medium transition-colors ${
                active
                  ? "bg-accent-tint text-accent-ink"
                  : "text-ink-soft hover:bg-paper-deep"
              } ${tab.key === "danger" ? "lg:mt-2 lg:text-danger" : ""}`}
            >
              <HugeiconsIcon icon={tab.icon} size={15} />
              {tab.label}
            </button>
          );
        })}
      </nav>

      <div className="min-w-0 flex-1">
        {activeTab === "profile" ? (
          <section
            role="tabpanel"
            id={`${tabId}-profile-panel`}
            aria-labelledby={`${tabId}-profile`}
            className="rounded-[var(--radius-lg)] border border-line bg-surface p-5 shadow-paper"
          >
            <h2 className="text-base font-semibold text-ink">Profile</h2>
            <p lang="bn" className="mt-0.5 text-xs leading-relaxed text-muted">
              আপনার নাম ও অ্যাকাউন্ট তথ্য আপডেট করুন।
            </p>

            <div className="mt-4 flex items-center gap-3">
              {user.image ? (
                <img
                  src={user.image}
                  alt=""
                  className="h-14 w-14 rounded-full border border-line object-cover"
                />
              ) : (
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent-tint text-base font-semibold text-accent-ink">
                  {initials}
                </span>
              )}
              <div>
                <p className="text-sm font-medium text-ink">{user.name}</p>
                <p className="text-xs text-muted">{user.email}</p>
                <p className="text-[11px] text-muted">Member since {formatDate(user.createdAt)}</p>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
              <div>
                <label htmlFor="settings-name" className="block text-sm font-medium text-ink">
                  Display name
                </label>
                <input
                  id="settings-name"
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={80}
                  className="mt-1.5 h-10 w-full max-w-md rounded-[var(--radius-md)] border border-line-strong bg-paper px-3 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="settings-email" className="block text-sm font-medium text-ink">
                  Email (read-only)
                </label>
                <input
                  id="settings-email"
                  type="email"
                  value={user.email}
                  readOnly
                  disabled
                  className="mt-1.5 h-10 w-full max-w-md rounded-[var(--radius-md)] border border-line bg-paper-deep px-3 text-sm text-muted"
                />
              </div>
              {profileMessage ? (
                <p role="alert" className="text-xs text-danger">
                  {profileMessage}
                </p>
              ) : null}
              <button
                type="submit"
                disabled={saving === "profile"}
                className="h-10 rounded-[var(--radius-md)] bg-accent px-5 text-sm font-medium text-white transition-opacity hover:opacity-95 disabled:opacity-60"
              >
                {saving === "profile" ? "Saving…" : "Save changes"}
              </button>
            </form>
          </section>
        ) : null}

        {activeTab === "account" ? (
          <section
            role="tabpanel"
            id={`${tabId}-account-panel`}
            aria-labelledby={`${tabId}-account`}
            className="space-y-4"
          >
            <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-5 shadow-paper">
              <h2 className="text-base font-semibold text-ink">Account &amp; sign-in</h2>
              <p lang="bn" className="mt-0.5 text-xs leading-relaxed text-muted">
                আপনার অ্যাকাউন্টে যে উপায়ে লগইন করা যায়।
              </p>
              <ul className="mt-4 space-y-2 text-sm">
                <li className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-line bg-paper px-3 py-2.5">
                  <span className="flex items-center gap-2">
                    <HugeiconsIcon icon={LockIcon} size={16} className="text-muted" />
                    Email &amp; password
                  </span>
                  <span className="rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-medium text-success">
                    Enabled
                  </span>
                </li>
                <li className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-line bg-paper px-3 py-2.5">
                  <span className="flex items-center gap-2">
                    <HugeiconsIcon icon={UserIcon} size={16} className="text-muted" />
                    Google
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      googleEnabled
                        ? "bg-success/15 text-success"
                        : "bg-paper-deep text-muted"
                    }`}
                  >
                    {googleEnabled ? "Enabled" : "Not configured"}
                  </span>
                </li>
              </ul>
              <p className="mt-3 text-[11px] text-muted">
                Role: <span className="capitalize">{user.role}</span> · User id:{" "}
                <span className="font-mono">{user.id.slice(0, 8)}…</span>
              </p>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-danger/30 bg-danger/5 p-3">
              <div>
                <p className="text-xs font-semibold text-danger">Delete account</p>
                <p lang="bn" className="text-[11px] leading-relaxed text-ink-soft">
                  অ্যাকাউন্ট ও সব ডেটা স্থায়ীভাবে মুছে ফেলুন — নিচের ডেঞ্জার জোনে নিশ্চিত করুন।
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("danger")}
                className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-danger/40 px-3 text-xs font-medium text-danger hover:bg-danger/10"
              >
                <HugeiconsIcon icon={Alert02Icon} size={14} />
                Open danger zone
              </button>
            </div>
          </section>
        ) : null}

        {activeTab === "appearance" ? (
          <section
            role="tabpanel"
            id={`${tabId}-appearance-panel`}
            aria-labelledby={`${tabId}-appearance`}
            className="rounded-[var(--radius-lg)] border border-line bg-surface p-5 shadow-paper"
          >
            <h2 className="text-base font-semibold text-ink">Appearance</h2>
            <p lang="bn" className="mt-0.5 text-xs leading-relaxed text-muted">
              থিম, অ্যানিমেশন ও ভাষার ধরন বেছে নিন।
            </p>

            <fieldset className="mt-4">
              <legend className="text-sm font-medium text-ink">Theme</legend>
              <div className="mt-2 grid grid-cols-3 gap-2 sm:max-w-md">
                {(
                  [
                    ["light", "Light", Sun03Icon],
                    ["dark", "Dark", Moon02Icon],
                    ["system", "System", PaintBoardIcon],
                  ] as const
                ).map(([value, label, icon]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => void handleTheme(value)}
                    aria-pressed={theme === value}
                    className={`flex flex-col items-center gap-1.5 rounded-[var(--radius-md)] border p-3 text-xs font-medium transition-colors ${
                      theme === value
                        ? "border-accent bg-accent-tint/50 text-accent-ink"
                        : "border-line bg-paper text-ink-soft hover:bg-paper-deep"
                    }`}
                  >
                    <HugeiconsIcon icon={icon} size={18} />
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="mt-5 space-y-3">
              <label className="flex items-start gap-2.5 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={reduceMotion}
                  onChange={(event) => {
                    const value = event.target.checked;
                    setReduceMotion(value);
                    void save(
                      { reduceMotion: value },
                      { key: "motion", success: "মোশন সেটিংস সেভ হয়েছে।" },
                    );
                  }}
                  className="mt-0.5 accent-[var(--accent)]"
                />
                <span>
                  Reduce motion
                  <span lang="bn" className="block text-[11px] leading-relaxed text-muted">
                    অ্যানিমেশন ও ট্রানজিশন কমান (prefers-reduced-motion)
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={banglaDigits}
                  onChange={(event) => {
                    const value = event.target.checked;
                    setBanglaDigits(value);
                    void save(
                      { banglaDigits: value },
                      { key: "digits", success: "সংখ্যা সেটিংস সেভ হয়েছে।" },
                    );
                  }}
                  className="mt-0.5 accent-[var(--accent)]"
                />
                <span>
                  Bangla digits (০-৯)
                  <span lang="bn" className="block text-[11px] leading-relaxed text-muted">
                    তারিখ ও সংখ্যায় বাংলা অঙ্ক দেখান
                  </span>
                </span>
              </label>

              <div>
                <label htmlFor="settings-locale" className="block text-sm font-medium text-ink">
                  Interface mode
                </label>
                <select
                  id="settings-locale"
                  value={locale}
                  onChange={(event) => {
                    const value = event.target.value === "en" ? "en" : "hybrid";
                    setLocale(value);
                    void save({ locale: value }, { key: "locale", success: "ভাষা সেটিংস সেভ হয়েছে।" });
                  }}
                  className="mt-1.5 h-10 w-full max-w-md rounded-[var(--radius-md)] border border-line-strong bg-paper px-3 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  <option value="hybrid">English labels + বাংলা helper text</option>
                  <option value="en">English only</option>
                </select>
              </div>
            </div>
          </section>
        ) : null}

        {activeTab === "notifications" ? (
          <section
            role="tabpanel"
            id={`${tabId}-notifications-panel`}
            aria-labelledby={`${tabId}-notifications`}
            className="rounded-[var(--radius-lg)] border border-line bg-surface p-5 shadow-paper"
          >
            <h2 className="text-base font-semibold text-ink">Notifications</h2>
            <p lang="bn" className="mt-0.5 text-xs leading-relaxed text-muted">
              কোন ধরনের ইমেইল/আপডেট পেতে চান তা বেছে নিন।
            </p>

            <div className="mt-4 space-y-3">
              {(
                [
                  ["product", "Product updates", "নতুন ফিচার ও আপডেট"],
                  ["ai", "AI task finished", "AI রিসার্চ/শিডিউল শেষ হলে"],
                  ["billing", "Billing & receipts", "পেমেন্ট, ইনভয়েস ও রিনিউয়াল"],
                  ["weeklyDigest", "Weekly study digest", "সাপ্তাহিক পড়াশোনার সারসংক্ষেপ"],
                ] as const
              ).map(([key, label, labelBn]) => (
                <label key={key} className="flex items-start gap-2.5 text-sm text-ink">
                  <input
                    type="checkbox"
                    checked={notifications[key]}
                    onChange={(event) => void handleNotificationToggle(key, event.target.checked)}
                    className="mt-0.5 accent-[var(--accent)]"
                  />
                  <span>
                    {label}
                    <span lang="bn" className="block text-[11px] leading-relaxed text-muted">
                      {labelBn}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </section>
        ) : null}

        {activeTab === "billing" ? (
          <section
            role="tabpanel"
            id={`${tabId}-billing-panel`}
            aria-labelledby={`${tabId}-billing`}
            className="space-y-4"
          >
            <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-5 shadow-paper">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-ink">Subscription &amp; billing</h2>
                  <p className="mt-1 text-sm text-ink-soft">
                    {planCard?.name ?? "Free"} ·{" "}
                    {currentPlan === "free"
                      ? "no renewal"
                      : subscription?.cancelAtPeriodEnd
                        ? `cancels ${formatDate(subscription.currentPeriodEnd)}`
                        : `renews ${formatDate(subscription?.currentPeriodEnd ?? null)}`}
                  </p>
                  <p lang="bn" className="mt-0.5 text-xs leading-relaxed text-muted">
                    {currentPlan === "free"
                      ? `ফ্রি প্ল্যানে ${toBanglaDigits(usage.aiActionsLimit)}টি AI অ্যাকশন। Pro প্ল্যানে বেশি AI, AI পেজ ও শিডিউল।`
                      : `মাসিক ${toBanglaDigits(usage.aiActionsLimit)} AI অ্যাকশন · AI পেজ ${toBanglaDigits(usage.aiPagesLimit)}`}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/dashboard/billing"
                    className="inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-md)] bg-accent px-3.5 text-sm font-medium text-white"
                  >
                    {currentPlan === "free" ? "Upgrade plan" : "Manage plan"}
                    <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
                  </Link>
                  {currentPlan !== "free" ? (
                    <StripePortalButton
                      disabled={!stripeConfigured || !subscription?.hasCustomer}
                      disabledReason={
                        stripeConfigured
                          ? "No Stripe customer found."
                          : "Stripe not configured — use bKash from the billing page."
                      }
                    />
                  ) : null}
                </div>
              </div>

              <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                <div className="rounded-[var(--radius-md)] border border-line bg-paper p-3">
                  <dt className="text-muted">AI actions</dt>
                  <dd className="mt-0.5 font-semibold text-ink">
                    {toBanglaDigits(usage.aiActionsUsed)} / {toBanglaDigits(usage.aiActionsLimit)}
                  </dd>
                </div>
                <div className="rounded-[var(--radius-md)] border border-line bg-paper p-3">
                  <dt className="text-muted">AI pages</dt>
                  <dd className="mt-0.5 font-semibold text-ink">
                    {toBanglaDigits(usage.aiPagesUsed)} / {toBanglaDigits(usage.aiPagesLimit)}
                  </dd>
                </div>
                <div className="rounded-[var(--radius-md)] border border-line bg-paper p-3">
                  <dt className="text-muted">bKash monthly</dt>
                  <dd className="mt-0.5 font-semibold text-ink">
                    {formatBdt(plans.find((plan) => plan.id === "monthly")?.priceBdt ?? 149)}
                  </dd>
                  <dd className="mt-0.5 font-mono text-[10px] text-muted">{bkashNumber}</dd>
                </div>
              </dl>
            </div>
          </section>
        ) : null}

        {activeTab === "connections" ? (
          <section
            role="tabpanel"
            id={`${tabId}-connections-panel`}
            aria-labelledby={`${tabId}-connections`}
            className="rounded-[var(--radius-lg)] border border-line bg-surface p-5 shadow-paper"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-ink">CloudHike Connect</h2>
                <p lang="bn" className="mt-0.5 text-xs leading-relaxed text-muted">
                  নিজের CloudHike ব্যাকএন্ড যুক্ত করুন — প্ল্যাটফর্মের প্ল্যান লিমিট আর প্রযোজ্য হবে না।
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConnectOpen(true)}
                className="inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-md)] bg-ai px-3.5 text-sm font-medium text-white"
              >
                <HugeiconsIcon icon={CloudServerIcon} size={16} />
                {connectInfo.connected ? "Manage connection" : "Connect CloudHike"}
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              <span
                className={`rounded-full px-2.5 py-0.5 font-medium ${
                  connectInfo.connected
                    ? "bg-success/15 text-success"
                    : connectInfo.configured
                      ? "bg-paper-deep text-muted"
                      : "bg-warning/15 text-warning"
                }`}
              >
                {connectInfo.connected
                  ? "Connected"
                  : connectInfo.configured
                    ? "Not connected"
                    : "Not configured on this deployment"}
              </span>
              {connectInfo.projectName ? (
                <span className="text-ink-soft">Project: {connectInfo.projectName}</span>
              ) : null}
              {connectInfo.accountEmail ? (
                <span className="text-muted">{connectInfo.accountEmail}</span>
              ) : null}
              {connectInfo.connectedAt ? (
                <span className="text-muted">Since {formatDate(connectInfo.connectedAt)}</span>
              ) : null}
            </div>

            <ul className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {connectInfo.services.map((service) => (
                <li
                  key={service.id}
                  className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-line bg-paper px-3 py-2 text-xs"
                >
                  <span className="text-ink">{service.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      service.status === "ready"
                        ? "bg-success/15 text-success"
                        : service.status === "deploying"
                          ? "bg-warning/15 text-warning"
                          : service.status === "error"
                            ? "bg-danger/15 text-danger"
                            : "bg-paper-deep text-muted"
                    }`}
                  >
                    {service.status}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {activeTab === "danger" ? (
          <section
            role="tabpanel"
            id={`${tabId}-danger-panel`}
            aria-labelledby={`${tabId}-danger`}
            className="rounded-[var(--radius-lg)] border border-danger/40 bg-danger/5 p-5"
          >
            <h2 className="flex items-center gap-2 text-base font-semibold text-danger">
              <HugeiconsIcon icon={Alert02Icon} size={18} />
              Danger zone
            </h2>
            <p className="mt-1 text-sm text-ink">
              Deleting your account removes every notebook, upload, schedule and usage record. This
              cannot be undone.
            </p>
            <p lang="bn" className="mt-1 text-xs leading-relaxed text-ink-soft">
              অ্যাকাউন্ট ডিলিট করলে সব নোটবুক, আপলোড, শিডিউল ও ব্যবহারের রেকর্ড স্থায়ীভাবে মুছে যাবে।
            </p>

            <div className="mt-4 rounded-[var(--radius-md)] border border-line bg-surface p-4">
              <label htmlFor="delete-confirm" className="block text-xs font-medium text-ink">
                Type your email <span className="font-mono">{user.email}</span> to confirm
              </label>
              <input
                id="delete-confirm"
                type="text"
                value={deleteText}
                onChange={(event) => setDeleteText(event.target.value)}
                autoComplete="off"
                className="mt-1.5 h-10 w-full max-w-md rounded-[var(--radius-md)] border border-line-strong bg-paper px-3 text-sm text-ink focus:border-danger focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleDeleteAccount()}
                disabled={deleting || deleteText.trim().toLowerCase() !== user.email.toLowerCase()}
                className="mt-3 inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-md)] bg-danger px-4 text-sm font-medium text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <HugeiconsIcon icon={Delete02Icon} size={16} />
                {deleting ? "Deleting…" : "Delete account permanently"}
              </button>
              <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted">
                <HugeiconsIcon icon={CheckmarkCircle02Icon} size={13} />
                You will be signed out immediately after deletion.
              </p>
            </div>
          </section>
        ) : null}
      </div>

      <ConnectDialog
        open={connectOpen}
        onClose={() => {
          setConnectOpen(false);
          void refreshConnectStatus();
        }}
        onStatusChange={(status) =>
          setConnectInfo((previous) => ({
            ...previous,
            configured: status.configured,
            connected: status.connected,
            projectName: status.projectName,
            accountEmail: status.accountEmail,
            connectedAt: status.connectedAt,
            services: status.services,
            overall: status.overall,
            byoUnlocked: status.byoUnlocked,
          }))
        }
      />
    </div>
  );
}

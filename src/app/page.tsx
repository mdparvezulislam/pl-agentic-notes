import type { Metadata } from "next";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  Calendar03Icon,
  CheckmarkCircle02Icon,
  Download01Icon,
  File01Icon,
  Grid02Icon,
  PaintBrush01Icon,
  SparklesIcon,
} from "@hugeicons/core-free-icons";
import { BrandLogo, BrandMarkSvg } from "@/components/common/brand-logo";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { SiteFooter } from "@/components/common/site-footer";
import {
  AgentWorkflowDiagram,
  HeroAnimatedDiagramSvg,
} from "@/components/landing/workflow-diagram";
import { LandingTemplateShowcase } from "@/components/landing/template-showcase";
import { getEnv, getPlanPricing } from "@/lib/env";
import { getAuthIdentity } from "@/lib/auth";
import { PAGE_TEMPLATES, type PageTemplateDef } from "@/lib/notebooks/templates";
import { INSERT_LAYOUT_PRESETS } from "@/lib/notebooks/insert-layouts";
import { PLAN_LIMITS } from "@/lib/quotas";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const FEATURES = [
  {
    icon: SparklesIcon,
    title: "Guided AI Smart Fill",
    description: "Answer 2–4 Bangla questions or tap Demo — 100% bracket-free A4 pages.",
    helperBn: "কোনো [ফাঁকা ব্র্যাকেট] ছাড়াই পূর্ণাঙ্গ ডকুমেন্ট।",
  },
  {
    icon: Grid02Icon,
    title: "42 BD & Pro A4 Layouts",
    description: "CV, Bio-Data, Bangla Applications, Cash Memo, Payslip, Notice & CQ/MCQ.",
    helperBn: "ক্যারিয়ার, অফিস ও পড়াশোনার ৪২টি ইউনিক টেমপ্লেট।",
  },
  {
    icon: PaintBrush01Icon,
    title: "Inline Text & Voice Edit",
    description: "Dictate Bangla into any slot, or select individual words to resize and recolor.",
    helperBn: "বাংলা ভয়েস ইনপুট ও সিলেক্টেড টেক্সট এডিট।",
  },
  {
    icon: Download01Icon,
    title: "A4 Vector Print & Export",
    description: "Selectable White A4 Vector printing, compressed multi-page PDF and ZIP PNG.",
    helperBn: "সাদা কাগজে ভেক্টর প্রিন্ট ও কম্প্রেসড পিডিএফ।",
  },
  {
    icon: File01Icon,
    title: "PDF Study & Autofill Profile",
    description: "Chat with attached PDFs by page citation and auto-fill saved name & institution.",
    helperBn: "পিডিএফ প্রশ্নোত্তর ও প্রোফাইল থেকে অটো-ফিল।",
  },
  {
    icon: Calendar03Icon,
    title: "Canvas, Browser & Schedules",
    description: "Freehand ink, KaTeX, Cloud Browser research, cron digests & live share links.",
    helperBn: "হাতে লেখা, ওয়েব রিসার্চ, অটো শিডিউল ও শেয়ার।",
  },
] as const;

const FAQ = [
  {
    q: "Is it really free to start?",
    a: `Yes. The Free plan includes ${PLAN_LIMITS.free.maxNotebooks} notebooks, unlimited pages, all ${PAGE_TEMPLATES.length} paper styles, all ${INSERT_LAYOUT_PRESETS.length} layout templates and ${PLAN_LIMITS.free.monthlyAiActions} AI actions each month — no card required.`,
    bn: "হ্যাঁ। ফ্রি প্ল্যানে ২টি নোটবুক, ১৭টি পেজ স্টাইল, ৪২টি টেমপ্লেট ও প্রতি মাসে ফ্রি AI অ্যাকশন পাবেন — কার্ড লাগবে না।",
  },
  {
    q: "How does Guided AI Smart Fill work?",
    a: "Click any template in the AI Agent drawer to answer a few short questions (pre-filled from your Settings profile). The AI fills every box, table and signature block cleanly with today's Asia/Dhaka date and zero [...] placeholders.",
    bn: "যেকোনো টেমপ্লেটে ক্লিক করে আপনার নাম, প্রতিষ্ঠান বা বিষয় লিখুন অথবা ডেমো বাটনে চাপ দিন — AI সঠিক বক্সে পূর্ণাঙ্গ বাংলা/ইংরেজি ডকুমেন্ট বসিয়ে দেবে।",
  },
  {
    q: "Can I print or export multi-page notebooks as A4 PDF?",
    a: "Yes. Choose Print A4 / Save Vector PDF for selectable white-paper text, export any single page or all pages as compressed A4 PDF, or download every page as a PNG ZIP archive.",
    bn: "হ্যাঁ। সিলেক্টেবল সাদা A4 ভেক্টর PDF প্রিন্ট অথবা কম্প্রেসড মাল্টি-পেজ A4 PDF ও ZIP ছবি হিসেবে এক্সপোর্ট করা যায়।",
  },
  {
    q: "Does it work well on mobile phones?",
    a: "Yes. Every notebook automatically scales to fit mobile, tablet and desktop screens cleanly, supports Bangla/English Web Speech dictation, and lets you switch tools without horizontal overflow.",
    bn: "হ্যাঁ। মোবাইল, ট্যাবলেট ও ডেস্কটপে পেজ অটো-ফিট হয় এবং সরাসরি বাংলা ভয়েস ডিক্টেশন সাপোর্ট করে।",
  },
  {
    q: "Where is my data stored and how does sharing work?",
    a: "Notes and your optional autofill profile live securely in your authenticated Postgres database. Shared read-only links never expose edit access, and disabling a link revokes it immediately.",
    bn: "আপনার সব নোট ও প্রোফাইল নিরাপদ Postgres-এ থাকে; শেয়ার লিংক বন্ধ করলেই তাৎক্ষণিক অ্যাক্সেস বাতিল হয়।",
  },
] as const;

function templatePatternStyle(pattern: PageTemplateDef["pattern"]): React.CSSProperties {
  switch (pattern) {
    case "lined":
      return {
        backgroundImage: "repeating-linear-gradient(to bottom, transparent 0 10px, var(--line) 10px 11px)",
      };
    case "grid":
      return {
        backgroundImage:
          "repeating-linear-gradient(to right, var(--line) 0 1px, transparent 1px 12px), repeating-linear-gradient(to bottom, var(--line) 0 1px, transparent 1px 12px)",
      };
    case "dotted":
      return {
        backgroundImage: "radial-gradient(var(--line-strong) 1px, transparent 1px)",
        backgroundSize: "10px 10px",
      };
    case "cornell":
      return {
        backgroundImage:
          "linear-gradient(to right, transparent 0 26%, var(--line-strong) 26% 27%, transparent 27%), linear-gradient(to bottom, transparent 0 22%, var(--line-strong) 22% 23%, transparent 23% 82%, var(--line-strong) 82% 83%, transparent 83%)",
      };
    case "planner":
      return {
        backgroundImage:
          "linear-gradient(to right, transparent 0 49%, var(--line) 49% 51%, transparent 51%), linear-gradient(to bottom, transparent 0 49%, var(--line) 49% 51%, transparent 51%)",
        backgroundSize: "100% 100%",
      };
    case "cq":
      return {
        backgroundImage:
          "linear-gradient(to bottom, var(--accent-tint) 0 26%, transparent 26%), linear-gradient(to right, transparent 0 49%, var(--line) 49% 51%, transparent 51%)",
      };
    case "kanban":
      return {
        backgroundImage:
          "linear-gradient(to right, transparent 0 31%, var(--line) 31% 32%, transparent 32% 65%, var(--line) 65% 66%, transparent 66%)",
      };
    default:
      return {};
  }
}

function TemplateThumb({ template }: { template: PageTemplateDef }) {
  return (
    <li className="shrink-0">
      <div className="w-24 sm:w-28">
        <div
          className="page-tint relative aspect-[794/1123] overflow-hidden rounded-[var(--radius-sm)] border border-line shadow-paper transition-transform duration-150 hover:-translate-y-0.5 motion-reduce:transform-none"
          style={
            {
              "--page-tint": template.paperTint,
            } as React.CSSProperties
          }
        >
          <div className="absolute inset-0 opacity-85" style={templatePatternStyle(template.pattern)} />
        </div>
        <p className="mt-1.5 truncate text-xs font-medium text-ink">{template.name}</p>
        <p lang="bn" className="truncate text-[11px] text-muted">
          {template.nameBn}
        </p>
      </div>
    </li>
  );
}

function HeroMockup() {
  return (
    <div className="relative mx-auto w-full max-w-md">
      <div
        aria-hidden="true"
        className="absolute -inset-6 rounded-[calc(var(--radius-xl)+12px)] opacity-70 blur-2xl"
        style={{
          background:
            "radial-gradient(60% 60% at 30% 20%, var(--accent-tint) 0%, transparent 70%), radial-gradient(60% 60% at 80% 80%, var(--ai-tint) 0%, transparent 72%)",
        }}
      />
      <div className="relative rounded-[var(--radius-lg)] border border-line bg-surface p-4 shadow-lift sm:p-5">
        <div className="flex items-center justify-between gap-2 border-b border-line pb-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <BrandMarkSvg className="h-6 w-6 shrink-0" />
            <span className="truncate text-xs font-semibold text-ink">
              Smart A4 Workspace
            </span>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ai-tint px-2.5 py-0.5 text-xs font-semibold text-ai">
            <span aria-hidden="true" className="pan-pulse h-1.5 w-1.5 rounded-full bg-ai" />
            Smart Fill Ready
          </span>
        </div>

        <div className="mt-3.5 space-y-3">
          <div>
            <p lang="bn" className="text-xs font-semibold text-ai">
              আনুষ্ঠানিক আবেদনপত্র — ঢাকা সিটি কলেজ
            </p>
            <p lang="bn" className="mt-1 text-xs leading-[1.7] text-ink-soft">
              তারিখ অনুযায়ী বরাবর,{" "}
              <span className="rounded bg-[var(--sticky-yellow)] px-1 font-medium text-[var(--sticky-yellow-ink)]">
                অধ্যক্ষ মহোদয়
              </span>{" "}
              — সম্পূর্ণ প্রমিত বাংলা ও ইংরেজি ফরম্যাটে প্রিন্ট-রেডি।
            </p>
          </div>

          <HeroAnimatedDiagramSvg />

          <div className="flex gap-2.5">
            <div className="flex-1 rounded-[var(--radius-sm)] border border-line bg-paper p-2.5">
              <p className="text-[11px] font-semibold text-muted">Equation · Formula</p>
              <p className="mt-0.5 font-mono text-xs text-ink">v² = u² + 2as</p>
            </div>
            <div className="w-32 rounded-[var(--radius-sm)] bg-[var(--sticky-green)] p-2.5 text-[var(--sticky-green-ink)] shadow-paper">
              <p className="text-[11px] font-semibold">White A4 PDF</p>
              <p className="mt-0.5 text-[11px] leading-snug">0 overlap · 0 [...]</p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3 hidden grid-cols-2 gap-3 sm:grid">
        <div className="pan-float-card rounded-[var(--radius-md)] border border-line bg-surface px-3 py-2 shadow-paper">
          <p className="text-xs font-semibold text-ink">Bangla Voice + AI</p>
          <p lang="bn" className="text-xs text-muted">
            “আবেদন ও সিভি সাজিয়ে দাও”
          </p>
        </div>
        <div className="pan-float-card rounded-[var(--radius-md)] border border-line bg-surface px-3 py-2 shadow-paper">
          <p className="text-xs font-semibold text-ink">
            {INSERT_LAYOUT_PRESETS.length} A4 Templates
          </p>
          <p className="text-xs text-muted">Career · Office · Study</p>
        </div>
      </div>
    </div>
  );
}

export default async function HomePage() {
  const pricing = getPlanPricing(getEnv());
  // Only a yes/no is needed here, so this stays a cookie read with no
  // database round trip — the landing page is the most visited route.
  const ctx = await getAuthIdentity().catch(() => null);
  const templates = PAGE_TEMPLATES.slice(0, 12);

  return (
    <div className="min-h-screen bg-paper text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-[var(--radius-sm)] focus:bg-accent focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-line bg-surface/85 pt-safe backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6">
          <BrandLogo href="/" />

          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            <a
              href="#workflow"
              className="rounded-[var(--radius-sm)] px-3 py-2 text-sm font-medium text-ink-soft hover:bg-paper-deep hover:text-ink"
            >
              Workflow
            </a>
            <a
              href="#features"
              className="rounded-[var(--radius-sm)] px-3 py-2 text-sm font-medium text-ink-soft hover:bg-paper-deep hover:text-ink"
            >
              Features
            </a>
            <a
              href="#templates"
              className="rounded-[var(--radius-sm)] px-3 py-2 text-sm font-medium text-ink-soft hover:bg-paper-deep hover:text-ink"
            >
              Templates
            </a>
            <Link
              href="/pricing"
              className="rounded-[var(--radius-sm)] px-3 py-2 text-sm font-medium text-ink-soft hover:bg-paper-deep hover:text-ink"
            >
              Pricing
            </Link>
            <a
              href="#faq"
              className="rounded-[var(--radius-sm)] px-3 py-2 text-sm font-medium text-ink-soft hover:bg-paper-deep hover:text-ink"
            >
              FAQ
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <ThemeToggle />
            {ctx ? (
              <Link
                href="/dashboard"
                className="inline-flex h-11 items-center gap-1.5 rounded-[var(--radius-md)] bg-accent px-3.5 text-sm font-semibold text-white transition-opacity hover:opacity-95 sm:h-9 sm:px-4"
              >
                <span>Dashboard</span>
                <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={1.8} />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="hidden h-9 items-center rounded-[var(--radius-md)] px-3.5 text-sm font-medium text-ink-soft hover:bg-paper-deep hover:text-ink sm:inline-flex"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="inline-flex h-11 items-center gap-1.5 rounded-[var(--radius-md)] bg-accent px-3.5 text-sm font-semibold text-white transition-opacity hover:opacity-95 sm:h-9 sm:px-4"
                >
                  <span className="hidden sm:inline">Get started</span>
                  <span className="sm:hidden">Start free</span>
                  <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={1.8} />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="main">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-line">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(55% 45% at 12% 8%, var(--accent-tint) 0%, transparent 68%), radial-gradient(50% 45% at 92% 70%, var(--ai-tint) 0%, transparent 70%)",
            }}
          />
          <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-8 px-4 py-8 sm:gap-10 sm:px-6 sm:py-16 lg:grid-cols-[1.06fr_0.94fr] lg:gap-14 lg:py-20">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-ink-soft">
                <span aria-hidden="true" className="pan-pulse h-1.5 w-1.5 rounded-full bg-ai" />
                Bangla-first · Smart Agentic Paper Notebook
              </p>
              <h1 className="mt-3 text-[2rem] font-semibold leading-[1.1] tracking-tight text-ink sm:mt-4 sm:text-5xl">
                The paper notebook that <span className="text-accent">thinks, writes &amp; prints</span> with you.
              </h1>
              <p
                lang="bn"
                className="mt-3 max-w-xl text-app-lg leading-[1.75] text-ink-soft sm:text-lg sm:leading-[1.8]"
              >
                বাংলা ও ইংরেজিতে নোট, ভয়েস ডিক্টেশন, ৪২টি প্রিন্ট-রেডি A4 টেমপ্লেট, PDF স্টাডি অ্যাসিস্ট্যান্ট আর ওয়েব রিসার্চ — সব এক কাগজের ক্যানভাসে।
              </p>
              <p className="mt-2 hidden max-w-xl text-app-base text-ink-soft sm:block">
                Answer guided questions or dictate by voice — AI populates exact template slots with zero placeholders, ready for White A4 Vector printing.
              </p>

              <div className="mt-5 grid grid-cols-2 gap-2.5 sm:mt-6 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
                {ctx ? (
                  <Link
                    href="/dashboard"
                    className="col-span-2 inline-flex h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] bg-accent px-5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
                  >
                    Open Dashboard
                    <HugeiconsIcon icon={ArrowRight01Icon} size={18} strokeWidth={1.8} />
                  </Link>
                ) : (
                  <>
                    <Link
                      href="/register"
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] bg-accent px-4 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 sm:px-5"
                    >
                      Start free
                      <HugeiconsIcon icon={ArrowRight01Icon} size={18} strokeWidth={1.8} />
                    </Link>
                    <Link
                      href="/login"
                      className="inline-flex h-11 min-w-[44px] items-center justify-center rounded-[var(--radius-md)] border border-line-strong bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-paper-deep sm:px-5"
                    >
                      Sign in
                    </Link>
                  </>
                )}
                <a
                  href="#templates"
                  className="hidden h-11 items-center gap-1.5 px-2 text-sm font-medium text-ink-soft underline-offset-4 hover:text-ink hover:underline sm:inline-flex"
                >
                  Explore {INSERT_LAYOUT_PRESETS.length} templates
                </a>
              </div>

              <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-line pt-4 text-xs sm:mt-8 sm:flex sm:flex-wrap sm:gap-x-8 sm:gap-y-3 sm:pt-5 sm:text-sm">
                <div>
                  <dt className="text-xs text-muted">A4 Smart Templates</dt>
                  <dd className="tnum font-semibold text-ink">
                    {INSERT_LAYOUT_PRESETS.length} ready
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Paper Styles</dt>
                  <dd className="tnum font-semibold text-ink">
                    {PAGE_TEMPLATES.length} ruled &amp; grid
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Input Mode</dt>
                  <dd className="font-semibold text-ink">Bangla Voice · Form</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Export &amp; Print</dt>
                  <dd className="font-semibold text-ink">A4 Vector · ZIP</dd>
                </div>
              </dl>
            </div>

            <HeroMockup />
          </div>
        </section>

        {/* Animated Workflow Pipeline */}
        <section
          id="workflow"
          aria-labelledby="workflow-heading"
          className="border-b border-line bg-paper-deep/35"
        >
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wide text-ai">
                How It Works
              </p>
              <h2
                id="workflow-heading"
                className="mt-1 text-app-2xl font-semibold tracking-tight sm:text-app-3xl"
              >
                From voice note or quick form to print-ready A4 paper
              </h2>
              <p lang="bn" className="mt-1.5 text-app-base leading-[1.8] text-ink-soft">
                ভয়েস বা গাইডেড প্রশ্ন ফর্ম থেকে সরাসরি স্লট-ভিত্তিক A4 পেজ — কোনোরকম কাট-কপি বা ঝামেলা ছাড়াই।
              </p>
            </div>

            <AgentWorkflowDiagram />
          </div>
        </section>

        {/* Complete Feature Matrix */}
        <section
          id="features"
          aria-labelledby="features-heading"
          className="below-fold border-b border-line"
        >
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
            <div className="max-w-2xl">
              <h2
                id="features-heading"
                className="text-app-2xl font-semibold tracking-tight sm:text-app-3xl"
              >
                Every tool built for Bangladeshi students, teachers &amp; teams
              </h2>
              <p lang="bn" className="mt-2 text-app-lg leading-[1.8] text-ink-soft">
                পড়াশোনা, অফিসের কাগজপত্র, ক্লাউড রিসার্চ আর প্রিন্টিং — সবকিছু একটি সুপার-ফাস্ট ওয়ার্কস্পেসে।
              </p>
            </div>

            <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
              {FEATURES.map((feature) => (
                <li
                  key={feature.title}
                  className="group rounded-[var(--radius-lg)] border border-line bg-surface p-5 shadow-paper transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-lift motion-reduce:transform-none sm:p-6"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-accent-tint text-accent-ink transition-colors group-hover:bg-accent group-hover:text-white">
                    <HugeiconsIcon icon={feature.icon} size={20} strokeWidth={1.8} />
                  </span>
                  <h3 className="mt-3.5 text-base font-semibold text-ink">
                    {feature.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                    {feature.description}
                  </p>
                  <p lang="bn" className="mt-2 text-xs font-medium text-ai">
                    {feature.helperBn}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 17 Paper Styles + 42 Categorized A4 Templates */}
        <section
          id="templates"
          aria-labelledby="templates-heading"
          className="below-fold border-b border-line bg-paper-deep/40"
        >
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-2xl">
                <h2
                  id="templates-heading"
                  className="text-app-2xl font-semibold tracking-tight sm:text-app-3xl"
                >
                  {PAGE_TEMPLATES.length} real paper surfaces &amp;{" "}
                  {INSERT_LAYOUT_PRESETS.length} ready A4 layouts
                </h2>
                <p lang="bn" className="mt-2 text-app-base leading-[1.8] text-ink-soft">
                  রুল করা পেজ, কর্নেল নোটস, সৃজনশীল (CQ), বাংলা আবেদন, ক্যাশ মেমো ও কর্পোরেট CV — প্রতিটি পেজ A4 প্রিন্ট-রেডি।
                </p>
              </div>
              <Link
                href={ctx ? "/dashboard" : "/register"}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-line bg-surface px-4 text-sm font-medium text-ink hover:bg-paper-deep sm:h-10"
              >
                <HugeiconsIcon icon={Grid02Icon} size={16} strokeWidth={1.8} />
                Open workspace
              </Link>
            </div>

            <ul
              className="rail no-scrollbar -mx-4 mt-7 flex gap-3 px-4 pb-2 sm:-mx-6 sm:gap-4 sm:px-6"
              aria-label="Paper styles preview"
            >
              {templates.map((template) => (
                <TemplateThumb key={template.id} template={template} />
              ))}
            </ul>

            <LandingTemplateShowcase isSignedIn={Boolean(ctx)} />
          </div>
        </section>

        {/* Pricing */}
        <section
          id="pricing"
          aria-labelledby="pricing-heading"
          className="below-fold border-b border-line"
        >
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
            <div className="max-w-2xl">
              <h2
                id="pricing-heading"
                className="text-app-2xl font-semibold tracking-tight sm:text-app-3xl"
              >
                Start free, upgrade when the agent saves you hours
              </h2>
              <p lang="bn" className="mt-2 text-app-base leading-[1.8] text-ink-soft">
                সাধারণ নোট, ক্যানভাস ও টেমপ্লেট সবসময় ফ্রি। বেশি AI রাইট, PDF ও শিডিউলড অটোমেশনের জন্য Pro নিন।
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="flex flex-col rounded-[var(--radius-lg)] border border-line bg-surface p-5 shadow-paper">
                <h3 className="text-base font-semibold text-ink">Free</h3>
                <p className="tnum mt-2 text-3xl font-bold text-ink">
                  ৳0<span className="text-sm font-normal text-muted"> forever</span>
                </p>
                <ul className="mt-4 flex-1 space-y-2 text-sm text-ink-soft">
                  <li className="flex gap-2">
                    <HugeiconsIcon
                      icon={CheckmarkCircle02Icon}
                      size={16}
                      strokeWidth={1.8}
                      className="mt-0.5 shrink-0 text-success"
                    />
                    {PLAN_LIMITS.free.maxNotebooks} notebooks, unlimited pages
                  </li>
                  <li className="flex gap-2">
                    <HugeiconsIcon
                      icon={CheckmarkCircle02Icon}
                      size={16}
                      strokeWidth={1.8}
                      className="mt-0.5 shrink-0 text-success"
                    />
                    All {PAGE_TEMPLATES.length} paper styles &amp;{" "}
                    {INSERT_LAYOUT_PRESETS.length} A4 layouts
                  </li>
                  <li className="flex gap-2">
                    <HugeiconsIcon
                      icon={CheckmarkCircle02Icon}
                      size={16}
                      strokeWidth={1.8}
                      className="mt-0.5 shrink-0 text-success"
                    />
                    {PLAN_LIMITS.free.monthlyAiActions} AI actions / month
                  </li>
                  <li className="flex gap-2">
                    <HugeiconsIcon
                      icon={CheckmarkCircle02Icon}
                      size={16}
                      strokeWidth={1.8}
                      className="mt-0.5 shrink-0 text-success"
                    />
                    A4 Vector Print, PDF &amp; ZIP export
                  </li>
                </ul>
                <Link
                  href="/register"
                  className="mt-5 inline-flex h-11 items-center justify-center rounded-[var(--radius-md)] border border-line bg-paper text-sm font-medium text-ink hover:bg-paper-deep sm:h-10"
                >
                  Start free
                </Link>
              </div>

              <div className="flex flex-col rounded-[var(--radius-lg)] border border-line bg-surface p-5 shadow-paper">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-ink">Pro Monthly</h3>
                  <span className="rounded-full bg-paper-deep px-2.5 py-0.5 text-xs font-medium text-muted">
                    Flexible
                  </span>
                </div>
                <p className="tnum mt-2 text-3xl font-bold text-ink">
                  ৳{pricing.monthlyBdt}
                  <span className="text-sm font-normal text-muted">/month</span>
                </p>
                <p className="mt-1 text-xs text-muted">≈ ${pricing.monthly} USD</p>
                <ul className="mt-4 flex-1 space-y-2 text-sm text-ink-soft">
                  <li className="flex gap-2">
                    <HugeiconsIcon
                      icon={CheckmarkCircle02Icon}
                      size={16}
                      strokeWidth={1.8}
                      className="mt-0.5 shrink-0 text-success"
                    />
                    Unlimited notebooks &amp; pages
                  </li>
                  <li className="flex gap-2">
                    <HugeiconsIcon
                      icon={CheckmarkCircle02Icon}
                      size={16}
                      strokeWidth={1.8}
                      className="mt-0.5 shrink-0 text-success"
                    />
                    {PLAN_LIMITS.monthly.monthlyAiActions.toLocaleString("en-US")} AI actions / month
                  </li>
                  <li className="flex gap-2">
                    <HugeiconsIcon
                      icon={CheckmarkCircle02Icon}
                      size={16}
                      strokeWidth={1.8}
                      className="mt-0.5 shrink-0 text-success"
                    />
                    PDF study assistant + cloud browser
                  </li>
                  <li className="flex gap-2">
                    <HugeiconsIcon
                      icon={CheckmarkCircle02Icon}
                      size={16}
                      strokeWidth={1.8}
                      className="mt-0.5 shrink-0 text-success"
                    />
                    {PLAN_LIMITS.monthly.maxSchedules} scheduled agent tasks
                  </li>
                </ul>
                <Link
                  href="/register"
                  className="mt-5 inline-flex h-11 items-center justify-center rounded-[var(--radius-md)] border border-line bg-paper text-sm font-medium text-ink hover:bg-paper-deep sm:h-10"
                >
                  Choose monthly
                </Link>
              </div>

              <div className="relative flex flex-col rounded-[var(--radius-lg)] border-2 border-ai bg-surface p-5 shadow-paper">
                <span className="absolute -top-3 right-4 rounded-full bg-ai px-3 py-0.5 text-xs font-semibold text-white">
                  Best value · ৪৪% সাশ্রয়
                </span>
                <h3 className="text-base font-semibold text-ink">Pro Yearly</h3>
                <p className="tnum mt-2 text-3xl font-bold text-ink">
                  ৳{pricing.yearlyBdt}
                  <span className="text-sm font-normal text-muted">/year</span>
                </p>
                <p className="mt-1 text-xs text-muted">≈ ${pricing.yearly} USD</p>
                <ul className="mt-4 flex-1 space-y-2 text-sm text-ink-soft">
                  <li className="flex gap-2">
                    <HugeiconsIcon
                      icon={CheckmarkCircle02Icon}
                      size={16}
                      strokeWidth={1.8}
                      className="mt-0.5 shrink-0 text-success"
                    />
                    Everything in Pro Monthly
                  </li>
                  <li className="flex gap-2">
                    <HugeiconsIcon
                      icon={CheckmarkCircle02Icon}
                      size={16}
                      strokeWidth={1.8}
                      className="mt-0.5 shrink-0 text-success"
                    />
                    {PLAN_LIMITS.yearly.monthlyAiActions.toLocaleString("en-US")} AI actions / month
                  </li>
                  <li className="flex gap-2">
                    <HugeiconsIcon
                      icon={CheckmarkCircle02Icon}
                      size={16}
                      strokeWidth={1.8}
                      className="mt-0.5 shrink-0 text-success"
                    />
                    Priority models &amp; support
                  </li>
                  <li className="flex gap-2">
                    <HugeiconsIcon
                      icon={CheckmarkCircle02Icon}
                      size={16}
                      strokeWidth={1.8}
                      className="mt-0.5 shrink-0 text-success"
                    />
                    {PLAN_LIMITS.yearly.maxSchedules} scheduled agent tasks
                  </li>
                </ul>
                <Link
                  href="/register"
                  className="mt-5 inline-flex h-11 items-center justify-center rounded-[var(--radius-md)] bg-ai text-sm font-semibold text-white hover:opacity-95 sm:h-10"
                >
                  Get best value
                </Link>
              </div>
            </div>

            <p className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted">
              <span>
                Prices in BDT for Bangladesh; bKash and card checkout supported. Quotas are enforced server-side.
              </span>
              <Link
                href="/pricing"
                className="inline-flex min-h-[44px] items-center font-medium text-accent hover:underline sm:min-h-0 sm:py-1.5"
              >
                Compare all plans
              </Link>
            </p>
          </div>
        </section>

        {/* FAQ */}
        <section
          id="faq"
          aria-labelledby="faq-heading"
          className="below-fold border-b border-line bg-paper-deep/40"
        >
          <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 sm:py-20">
            <h2
              id="faq-heading"
              className="text-app-2xl font-semibold tracking-tight sm:text-app-3xl"
            >
              Frequently asked questions
            </h2>
            <p lang="bn" className="mt-2 text-sm text-ink-soft">
              সাধারণ কিছু প্রশ্নের উত্তর
            </p>
            <div className="mt-6 divide-y divide-line overflow-hidden rounded-[var(--radius-lg)] border border-line bg-surface">
              {FAQ.map((item) => (
                <details key={item.q} className="group px-4 py-3.5 sm:px-5">
                  <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-ink marker:hidden sm:min-h-0">
                    {item.q}
                    <span
                      aria-hidden="true"
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line text-muted transition-transform group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <p className="mt-2 text-app-base leading-[1.7] text-ink-soft">{item.a}</p>
                  <p lang="bn" className="mt-1.5 text-app-xs leading-[1.8] text-muted">
                    {item.bn}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section aria-labelledby="cta-heading" className="below-fold border-b border-line">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
            <div className="relative overflow-hidden rounded-[var(--radius-xl)] border border-line bg-surface p-6 shadow-paper sm:p-10">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "radial-gradient(50% 80% at 100% 0%, var(--accent-tint) 0%, transparent 70%), radial-gradient(45% 70% at 0% 100%, var(--ai-tint) 0%, transparent 70%)",
                }}
              />
              <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
                <div className="max-w-2xl">
                  <h2
                    id="cta-heading"
                    className="text-app-2xl font-semibold tracking-tight sm:text-app-3xl"
                  >
                    Ready for smarter notes, applications &amp; A4 printouts?
                  </h2>
                  <p lang="bn" className="mt-2 text-sm leading-[1.8] text-ink-soft">
                    আজই ফ্রি অ্যাকাউন্ট খুলুন — বাংলা ভয়েস, ৪২টি টেমপ্লেট, ডায়াগ্রাম আর AI এজেন্ট একসাথে।
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Link
                    href={ctx ? "/dashboard" : "/register"}
                    className="inline-flex h-11 items-center gap-2 rounded-[var(--radius-md)] bg-accent px-5 text-sm font-semibold text-white hover:opacity-95"
                  >
                    {ctx ? "Go to Dashboard" : "Create free account"}
                    <HugeiconsIcon icon={ArrowRight01Icon} size={18} strokeWidth={1.8} />
                  </Link>
                  {!ctx && (
                    <Link
                      href="/login"
                      className="inline-flex h-11 items-center rounded-[var(--radius-md)] border border-line-strong bg-surface px-5 text-sm font-medium text-ink hover:bg-paper-deep"
                    >
                      Sign in
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

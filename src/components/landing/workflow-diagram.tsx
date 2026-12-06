import { HugeiconsIcon } from "@hugeicons/react";
import {
  Grid02Icon,
  Mic01Icon,
  PrinterIcon,
  SparklesIcon,
} from "@hugeicons/core-free-icons";

const STEPS = [
  {
    step: "01",
    icon: Mic01Icon,
    accent: "accent" as const,
    title: "Speak or Pick",
    titleBn: "ভয়েস বা ৪২টি টেমপ্লেট",
    detail: "Choose CV, Application, Cash Memo or dictate Bangla.",
  },
  {
    step: "02",
    icon: SparklesIcon,
    accent: "ai" as const,
    title: "Guided Fill",
    titleBn: "প্রোফাইল অটো-ফিল",
    detail: "Answer quick prompts or auto-fill with one tap.",
  },
  {
    step: "03",
    icon: Grid02Icon,
    accent: "accent" as const,
    title: "Exact A4 Slots",
    titleBn: "জিরো-ওভারল্যাপ পেজ",
    detail: "Every table, signature & diagram lands cleanly.",
  },
  {
    step: "04",
    icon: PrinterIcon,
    accent: "ai" as const,
    title: "Print & Share",
    titleBn: "ভেক্টর PDF ও লিংক",
    detail: "Style words inline, print White A4 PDF or share.",
  },
] as const;

/**
 * Animated Paper & Ink workflow pipeline (pure CSS + SVG connectors, zero JS).
 */
export function AgentWorkflowDiagram() {
  return (
    <div className="relative mt-7">
      <svg
        aria-hidden="true"
        viewBox="0 0 1000 32"
        preserveAspectRatio="none"
        className="pointer-events-none absolute left-[12%] right-[12%] top-9 hidden h-8 w-[76%] lg:block"
      >
        <line x1="0" y1="16" x2="1000" y2="16" stroke="var(--line-strong)" strokeWidth="1.5" />
        <line
          x1="0"
          y1="16"
          x2="1000"
          y2="16"
          stroke="var(--ai)"
          strokeWidth="2"
          strokeLinecap="round"
          className="pan-dash-flow"
        />
        <circle cx="0" cy="16" r="4" fill="var(--accent)" />
        <circle cx="333" cy="16" r="4" fill="var(--ai)" />
        <circle cx="666" cy="16" r="4" fill="var(--accent)" />
        <circle cx="1000" cy="16" r="4" fill="var(--ai)" />
      </svg>

      <ol className="relative grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((item, idx) => {
          const isAi = item.accent === "ai";
          return (
            <li
              key={item.step}
              className="group relative flex flex-col rounded-[var(--radius-lg)] border border-line bg-surface p-5 shadow-paper transition-all duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lift motion-reduce:transform-none"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] transition-colors ${
                    isAi
                      ? "bg-ai-tint text-ai group-hover:bg-ai group-hover:text-white"
                      : "bg-accent-tint text-accent-ink group-hover:bg-accent group-hover:text-white"
                  }`}
                >
                  <HugeiconsIcon icon={item.icon} size={20} strokeWidth={1.8} />
                </span>
                <span className="tnum rounded-full border border-line bg-paper px-2.5 py-0.5 text-xs font-semibold text-muted">
                  {item.step}
                </span>
              </div>

              <h3 className="mt-4 text-base font-semibold text-ink">{item.title}</h3>
              <p lang="bn" className="mt-0.5 text-xs font-medium text-ai">
                {item.titleBn}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{item.detail}</p>

              {idx < STEPS.length - 1 && (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 20"
                  className="mx-auto mt-3 h-4 w-5 text-ai sm:hidden"
                >
                  <line
                    x1="12"
                    y1="0"
                    x2="12"
                    y2="16"
                    stroke="currentColor"
                    strokeWidth="2"
                    className="pan-dash-flow"
                  />
                  <path
                    d="M7 12 L12 18 L17 12"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/**
 * Editorial animated SVG diagram embedded in the Hero A4 workspace card.
 */
export function HeroAnimatedDiagramSvg() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 320 112"
      className="h-auto w-full rounded-[var(--radius-sm)] border border-line bg-paper/70 p-2"
    >
      <path
        d="M 88 32 C 118 32, 120 32, 146 32"
        fill="none"
        stroke="var(--ai)"
        strokeWidth="1.8"
        strokeLinecap="round"
        className="pan-dash-flow"
      />
      <path
        d="M 224 32 C 254 32, 256 68, 256 68"
        fill="none"
        stroke="var(--accent)"
        strokeWidth="1.8"
        strokeLinecap="round"
        className="pan-dash-flow"
      />
      <path
        d="M 16 96 C 68 78, 128 106, 198 88 C 232 80, 268 96, 304 86"
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2"
        strokeLinecap="round"
        className="pan-draw-stroke"
      />

      <rect
        x="10"
        y="12"
        width="78"
        height="40"
        rx="8"
        fill="var(--surface)"
        stroke="var(--line-strong)"
        strokeWidth="1.2"
      />
      <text x="49" y="29" textAnchor="middle" fontSize="9" fontWeight="600" fill="var(--ink)">
        Voice / Form
      </text>
      <text x="49" y="42" textAnchor="middle" fontSize="8" fill="var(--muted)">
        Bangla + Profile
      </text>

      <rect
        x="146"
        y="12"
        width="78"
        height="40"
        rx="8"
        fill="var(--ai-tint)"
        stroke="var(--ai)"
        strokeWidth="1.2"
      />
      <text x="185" y="29" textAnchor="middle" fontSize="9" fontWeight="600" fill="var(--ai)">
        Smart Slots
      </text>
      <text x="185" y="42" textAnchor="middle" fontSize="8" fill="var(--ink-soft)">
        42 A4 Layouts
      </text>

      <rect
        x="232"
        y="56"
        width="78"
        height="34"
        rx="8"
        fill="var(--accent-tint)"
        stroke="var(--accent)"
        strokeWidth="1.2"
      />
      <text
        x="271"
        y="72"
        textAnchor="middle"
        fontSize="9"
        fontWeight="600"
        fill="var(--accent-ink)"
      >
        A4 Print PDF
      </text>
      <text x="271" y="83" textAnchor="middle" fontSize="7.5" fill="var(--ink-soft)">
        Clean Vector
      </text>
    </svg>
  );
}

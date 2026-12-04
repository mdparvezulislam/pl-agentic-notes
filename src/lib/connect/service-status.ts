/**
 * CloudHike Connect service matrix.
 *
 * Pure function so it can be unit tested and reused by the status route and the
 * settings/dialog UI. The caller passes plain booleans (never secrets) derived
 * from env + the stored connection snapshot.
 */

export type ServiceRowId =
  | "postgres"
  | "auth"
  | "storage"
  | "ai"
  | "jobs"
  | "browserbase"
  | "stripe"
  | "google";

export type ServiceStatus = "ready" | "deploying" | "missing" | "error";
export type ServiceRequirement = "required" | "optional";

export interface ServiceRow {
  id: ServiceRowId;
  label: string;
  labelBn: string;
  status: ServiceStatus;
  requirement: ServiceRequirement;
  note: string;
  noteBn: string;
}

export interface ServiceFacts {
  /** Platform/workspace env snapshot (booleans only). */
  database: boolean;
  auth: boolean;
  storage: boolean;
  ai: boolean;
  jobs: boolean;
  browserbase: boolean;
  stripe: boolean;
  google: boolean;
  /** Per-service snapshot stored on the connection row after the last scan. */
  snapshot?: Record<string, { status?: string }> | null;
  /** True when the user's own CloudHike workspace is connected. */
  connected: boolean;
}

const SNAPSHOT_READY = new Set(["ready", "active", "deployed", "connected", "success"]);

function fromSnapshot(
  facts: ServiceFacts,
  id: ServiceRowId,
): ServiceStatus | null {
  const value = facts.snapshot?.[id]?.status?.toLowerCase();
  if (!value) return null;
  return SNAPSHOT_READY.has(value) ? "ready" : value === "deploying" ? "deploying" : "missing";
}

function statusFor(
  facts: ServiceFacts,
  id: ServiceRowId,
  fact: boolean,
  fallback: ServiceStatus = "missing",
): ServiceStatus {
  const snapshot = fromSnapshot(facts, id);
  if (snapshot) return snapshot;
  if (fact) return "ready";
  return fallback;
}

/**
 * Builds the 8-row status matrix shown in the Connect dialog and Settings.
 * Required rows are needed for the app to run on the user's own backend;
 * optional rows need third-party accounts the user supplies themselves.
 */
export function buildServiceRows(facts: ServiceFacts): ServiceRow[] {
  return [
    {
      id: "postgres",
      label: "Postgres database",
      labelBn: "পোস্টগ্রেস ডেটাবেস",
      status: statusFor(facts, "postgres", facts.database),
      requirement: "required",
      note: "Notebooks, schedules and settings live in your own database.",
      noteBn: "নোটবুক, শিডিউল ও সেটিংস আপনার নিজের ডেটাবেসে থাকবে।",
    },
    {
      id: "auth",
      label: "Auth",
      labelBn: "অথেন্টিকেশন",
      status: statusFor(facts, "auth", facts.auth),
      requirement: "required",
      note: "Sign-in and sessions for your workspace.",
      noteBn: "আপনার ওয়ার্কস্পেসের লগইন ও সেশন।",
    },
    {
      id: "storage",
      label: "Storage (S3)",
      labelBn: "স্টোরেজ (S3)",
      status: statusFor(facts, "storage", facts.storage),
      requirement: "required",
      note: "Needed for cover images, uploads and exports.",
      noteBn: "কভার ছবি, আপলোড ও এক্সপোর্টের জন্য প্রয়োজন।",
    },
    {
      id: "ai",
      label: "AI models",
      labelBn: "AI মডেল",
      status: statusFor(facts, "ai", facts.ai),
      requirement: "required",
      note: "Your CloudHike AI gateway key (AI_BASE_URL + AI_API_KEY).",
      noteBn: "আপনার CloudHike AI গেটওয়ে কী (AI_BASE_URL + AI_API_KEY)।",
    },
    {
      id: "jobs",
      label: "Jobs scheduler",
      labelBn: "জবস শিডিউলার",
      status: statusFor(facts, "jobs", facts.jobs, "deploying"),
      requirement: "required",
      note: "Runs scheduled agent tasks on time.",
      noteBn: "শিডিউলড এজেন্ট টাস্ক সময়মতো চালায়।",
    },
    {
      id: "browserbase",
      label: "Browserbase",
      labelBn: "ব্রাউজারবেস",
      status: statusFor(facts, "browserbase", facts.browserbase),
      requirement: "optional",
      note: "Needs a Browserbase account/API key from browserbase.com plus a project id.",
      noteBn: "browserbase.com থেকে অ্যাকাউন্ট/API key ও প্রজেক্ট আইডি লাগবে।",
    },
    {
      id: "stripe",
      label: "Stripe billing",
      labelBn: "Stripe বিলিং",
      status: statusFor(facts, "stripe", facts.stripe),
      requirement: "optional",
      note: "Needs a Stripe account, secret key and two price ids (monthly/yearly).",
      noteBn: "Stripe অ্যাকাউন্ট, সিক্রেট কী ও দুইটি প্রাইস আইডি লাগবে।",
    },
    {
      id: "google",
      label: "Google OAuth",
      labelBn: "গুগল লগইন",
      status: statusFor(facts, "google", facts.google),
      requirement: "optional",
      note: "Needs a Google Cloud OAuth client id/secret for one-tap sign-in.",
      noteBn: "গুগল ক্লাউড OAuth ক্লায়েন্ট আইডি/সিক্রেট লাগবে।",
    },
  ];
}

/** Overall readiness label used in the UI badge. */
export function summarizeServices(rows: ServiceRow[]): ServiceStatus {
  const required = rows.filter((row) => row.requirement === "required");
  if (required.some((row) => row.status === "error")) return "error";
  if (required.every((row) => row.status === "ready")) return "ready";
  if (required.some((row) => row.status === "deploying")) return "deploying";
  return "missing";
}

export const SERVICE_STATUS_LABEL: Record<ServiceStatus, { en: string; bn: string }> = {
  ready: { en: "Ready", bn: "চালু" },
  deploying: { en: "Deploying", bn: "ডিপ্লয় হচ্ছে" },
  missing: { en: "Missing", bn: "নেই" },
  error: { en: "Error", bn: "সমস্যা" },
};

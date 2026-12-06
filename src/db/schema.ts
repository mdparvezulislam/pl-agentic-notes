import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  doublePrecision,
  jsonb,
  index,
  uniqueIndex,
  primaryKey,
} from "drizzle-orm/pg-core";
import type { ElementContent, ElementStyle } from "@/lib/notebooks/elements";

const createdAtCol = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAtCol = () => timestamp("updated_at", { withTimezone: true }).defaultNow().notNull();

/* ─────────────────────────────── users ─────────────────────────────── */
export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(), // CloudHike Auth user id
    email: text("email").notNull(),
    name: text("name").notNull(),
    image: text("image"),
    emailVerified: boolean("email_verified").default(false).notNull(),
    role: text("role").default("user").notNull(), // user | admin
    plan: text("plan").default("free").notNull(), // free | monthly | yearly
    planExpiresAt: timestamp("plan_expires_at", { withTimezone: true }),
    onboardingDoneAt: timestamp("onboarding_done_at", { withTimezone: true }),
    settings: jsonb("settings")
      .$type<{
        theme?: "light" | "dark" | "system";
        locale?: "hybrid" | "en";
        banglaDigits?: boolean;
        reduceMotion?: boolean;
        defaultNotebookId?: string;
        browserContextId?: string;
        notifications?: {
          product?: boolean;
          ai?: boolean;
          billing?: boolean;
          weeklyDigest?: boolean;
        };
        toolSettings?: Record<string, { color?: string; strokeWidth?: number; opacity?: number }>;
        whatsNewSeenAt?: string;
        documentProfile?: {
          fullNameBn?: string;
          fullNameEn?: string;
          phone?: string;
          email?: string;
          address?: string;
          organization?: string;
          designation?: string;
          guardianName?: string;
        };
      }>()
      .default({})
      .notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    createdAt: createdAtCol(),
    updatedAt: updatedAtCol(),
  },
  (t) => [uniqueIndex("users_email_uq").on(t.email), index("users_plan_idx").on(t.plan)],
);

/* ───────────────────────────── notebooks ───────────────────────────── */
export const notebooks = pgTable(
  "notebooks",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    category: text("category").default("study").notNull(), // study | project | idea | personal
    coverUrl: text("cover_url"),
    coverKind: text("cover_kind").default("preset").notNull(), // preset | upload | gradient
    defaultTemplate: text("default_template").default("lined").notNull(),
    pageCount: integer("page_count").default(1).notNull(),
    elementCount: integer("element_count").default(0).notNull(),
    shareToken: text("share_token"),
    sharePermission: text("share_permission").default("private").notNull(), // private | view | edit
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    lastOpenedAt: timestamp("last_opened_at", { withTimezone: true }),
    createdAt: createdAtCol(),
    updatedAt: updatedAtCol(),
  },
  (t) => [
    index("notebooks_user_updated_idx").on(t.userId, t.updatedAt),
    uniqueIndex("notebooks_share_token_uq").on(t.shareToken),
  ],
);

/* ─────────────────────────────── pages ─────────────────────────────── */
export const pages = pgTable(
  "pages",
  {
    id: text("id").primaryKey(),
    notebookId: text("notebook_id")
      .notNull()
      .references(() => notebooks.id, { onDelete: "cascade" }),
    pageNumber: integer("page_number").notNull(),
    template: text("template").default("lined").notNull(),
    background: jsonb("background")
      .$type<{ color?: string; ruleColor?: string; columns?: number; header?: string }>()
      .default({})
      .notNull(),
    version: integer("version").default(0).notNull(),
    createdAt: createdAtCol(),
    updatedAt: updatedAtCol(),
  },
  (t) => [
    uniqueIndex("pages_notebook_number_uq").on(t.notebookId, t.pageNumber),
    index("pages_notebook_idx").on(t.notebookId),
  ],
);

/* ─────────────────────────── page elements ─────────────────────────── */
export const pageElements = pgTable(
  "page_elements",
  {
    id: text("id").primaryKey(),
    pageId: text("page_id")
      .notNull()
      .references(() => pages.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    x: doublePrecision("x").notNull(),
    y: doublePrecision("y").notNull(),
    width: doublePrecision("width").notNull(),
    height: doublePrecision("height").notNull(),
    rotation: doublePrecision("rotation").default(0).notNull(),
    zIndex: integer("z_index").default(1).notNull(),
    content: jsonb("content").$type<ElementContent>().notNull(),
    style: jsonb("style").$type<ElementStyle>().default({}).notNull(),
    locked: boolean("locked").default(false).notNull(),
    createdBy: text("created_by").default("user").notNull(), // user | agent | voice | import
    agentRunId: text("agent_run_id"),
    createdAt: createdAtCol(),
    updatedAt: updatedAtCol(),
  },
  (t) => [
    index("elements_page_z_idx").on(t.pageId, t.zIndex),
    index("elements_user_idx").on(t.userId),
    index("elements_type_idx").on(t.pageId, t.type),
  ],
);

/* ─────────────────────────────── assets ────────────────────────────── */
export const assets = pgTable(
  "assets",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    notebookId: text("notebook_id").references(() => notebooks.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(), // cover | image | pdf | audio | export
    storageKey: text("storage_key").notNull(),
    mime: text("mime").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    originalName: text("original_name"),
    width: integer("width"),
    height: integer("height"),
    pageCount: integer("page_count"),
    checksum: text("checksum"),
    createdAt: createdAtCol(),
  },
  (t) => [
    index("assets_user_idx").on(t.userId, t.createdAt),
    uniqueIndex("assets_key_uq").on(t.storageKey),
  ],
);

/* ───────────────────────────── documents ───────────────────────────── */
export const documents = pgTable(
  "documents",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    assetId: text("asset_id")
      .notNull()
      .references(() => assets.id, { onDelete: "cascade" }),
    notebookId: text("notebook_id").references(() => notebooks.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    status: text("status").default("uploaded").notNull(), // uploaded | extracting | needs_ocr | ready | failed
    pageCount: integer("page_count").default(0).notNull(),
    textChars: integer("text_chars").default(0).notNull(),
    language: text("language"), // bn | en | mixed
    summary: text("summary"),
    error: text("error"),
    createdAt: createdAtCol(),
    updatedAt: updatedAtCol(),
  },
  (t) => [
    index("documents_user_idx").on(t.userId, t.createdAt),
    index("documents_status_idx").on(t.status),
  ],
);

export const documentChunks = pgTable(
  "document_chunks",
  {
    id: text("id").primaryKey(),
    documentId: text("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    ord: integer("ord").notNull(),
    pageFrom: integer("page_from").notNull(),
    pageTo: integer("page_to").notNull(),
    content: text("content").notNull(),
    tokenCount: integer("token_count").default(0).notNull(),
  },
  (t) => [
    uniqueIndex("chunks_doc_ord_uq").on(t.documentId, t.ord),
    index("chunks_doc_pages_idx").on(t.documentId, t.pageFrom),
  ],
);

/* ──────────────────────────── agent threads ────────────────────────── */
export const agentThreads = pgTable(
  "agent_threads",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    notebookId: text("notebook_id").references(() => notebooks.id, { onDelete: "cascade" }),
    scope: text("scope").default("notebook").notNull(), // notebook | dashboard
    title: text("title"),
    mode: text("mode").default("chat").notNull(), // chat | write
    createdAt: createdAtCol(),
    updatedAt: updatedAtCol(),
  },
  (t) => [index("threads_user_updated_idx").on(t.userId, t.updatedAt)],
);

export const agentMessages = pgTable(
  "agent_messages",
  {
    id: text("id").primaryKey(),
    threadId: text("thread_id")
      .notNull()
      .references(() => agentThreads.id, { onDelete: "cascade" }),
    role: text("role").notNull(), // user | assistant | system | tool
    parts: jsonb("parts").notNull(),
    attachments: jsonb("attachments")
      .$type<
        Array<{
          kind: "document" | "element-selection" | "image";
          id: string;
          label?: string;
          pageFrom?: number;
          pageTo?: number;
        }>
      >()
      .default([])
      .notNull(),
    createdAt: createdAtCol(),
  },
  (t) => [index("messages_thread_idx").on(t.threadId, t.createdAt)],
);

export const agentRuns = pgTable(
  "agent_runs",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    threadId: text("thread_id").references(() => agentThreads.id, { onDelete: "set null" }),
    notebookId: text("notebook_id").references(() => notebooks.id, { onDelete: "set null" }),
    pageId: text("page_id").references(() => pages.id, { onDelete: "set null" }),
    taskRunId: text("task_run_id"),
    mode: text("mode").notNull(), // chat | write | explain | research | scheduled
    model: text("model").notNull(),
    status: text("status").default("running").notNull(), // running | success | failed | aborted | awaiting_user
    inputTokens: integer("input_tokens").default(0).notNull(),
    outputTokens: integer("output_tokens").default(0).notNull(),
    costUsd: doublePrecision("cost_usd").default(0).notNull(),
    toolCallCount: integer("tool_call_count").default(0).notNull(),
    pagesWritten: integer("pages_written").default(0).notNull(),
    error: text("error"),
    startedAt: createdAtCol(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [
    index("runs_user_started_idx").on(t.userId, t.startedAt),
    index("runs_status_idx").on(t.status),
  ],
);

/* ─────────────────────────── notebook shares ───────────────────────── */
export const notebookShares = pgTable(
  "notebook_shares",
  {
    id: text("id").primaryKey(),
    notebookId: text("notebook_id")
      .notNull()
      .references(() => notebooks.id, { onDelete: "cascade" }),
    invitedEmail: text("invited_email").notNull(),
    role: text("role").default("view").notNull(), // view | edit
    invitedBy: text("invited_by")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    acceptedByUserId: text("accepted_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: createdAtCol(),
    updatedAt: updatedAtCol(),
  },
  (t) => [
    uniqueIndex("shares_notebook_email_uq").on(t.notebookId, t.invitedEmail),
    index("shares_email_idx").on(t.invitedEmail),
  ],
);

/* ────────────────────────── browser sessions ───────────────────────── */
export const browserSessions = pgTable(
  "browser_sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    agentRunId: text("agent_run_id").references(() => agentRuns.id, { onDelete: "set null" }),
    provider: text("provider").default("browserbase").notNull(),
    providerSessionId: text("provider_session_id").notNull(),
    contextId: text("context_id"),
    liveUrl: text("live_url"),
    status: text("status").default("running").notNull(), // creating | running | awaiting_user | closed | error
    goal: text("goal"),
    lastActivityAt: timestamp("last_activity_at", { withTimezone: true }).defaultNow().notNull(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdAt: createdAtCol(),
  },
  (t) => [
    index("browser_user_created_idx").on(t.userId, t.createdAt),
    index("browser_status_idx").on(t.status),
  ],
);

/* ────────────────────────── scheduled tasks ────────────────────────── */
export const scheduledTasks = pgTable(
  "scheduled_tasks",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    prompt: text("prompt").notNull(),
    cron: text("cron").notNull(),
    timezone: text("timezone").default("Asia/Dhaka").notNull(),
    providerScheduleId: text("provider_schedule_id"),
    targetNotebookId: text("target_notebook_id").references(() => notebooks.id, {
      onDelete: "set null",
    }),
    createNewNotebook: boolean("create_new_notebook").default(true).notNull(),
    browserEnabled: boolean("browser_enabled").default(true).notNull(),
    language: text("language").default("mixed").notNull(), // bn | en | mixed
    status: text("status").default("active").notNull(), // active | paused | error
    nextRunAt: timestamp("next_run_at", { withTimezone: true }),
    lastRunAt: timestamp("last_run_at", { withTimezone: true }),
    lastStatus: text("last_status"), // success | failed | skipped
    lastError: text("last_error"),
    createdAt: createdAtCol(),
    updatedAt: updatedAtCol(),
  },
  (t) => [index("tasks_user_idx").on(t.userId, t.createdAt)],
);

export const taskRuns = pgTable(
  "task_runs",
  {
    id: text("id").primaryKey(),
    taskId: text("task_id")
      .notNull()
      .references(() => scheduledTasks.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: text("status").default("running").notNull(), // running | success | failed | skipped
    generatedNotebookId: text("generated_notebook_id").references(() => notebooks.id, {
      onDelete: "set null",
    }),
    agentRunId: text("agent_run_id").references(() => agentRuns.id, { onDelete: "set null" }),
    summary: text("summary"),
    error: text("error"),
    idempotencyKey: text("idempotency_key"),
    scheduledFor: timestamp("scheduled_for", { withTimezone: true }),
    startedAt: createdAtCol(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [
    index("task_runs_task_idx").on(t.taskId, t.startedAt),
    uniqueIndex("task_runs_idem_uq").on(t.idempotencyKey),
  ],
);

/* ──────────────────────────── subscriptions ────────────────────────── */
export const subscriptions = pgTable(
  "subscriptions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider").default("stripe").notNull(),
    customerId: text("customer_id"),
    subscriptionId: text("subscription_id"),
    priceId: text("price_id"),
    plan: text("plan").notNull(), // monthly | yearly
    status: text("status").notNull(), // active | trialing | past_due | canceled | incomplete
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").default(false).notNull(),
    createdAt: createdAtCol(),
    updatedAt: updatedAtCol(),
  },
  (t) => [
    uniqueIndex("subs_user_uq").on(t.userId),
    uniqueIndex("subs_provider_id_uq").on(t.subscriptionId),
  ],
);

/* ──────────────────────────── usage events ─────────────────────────── */
export const usageEvents = pgTable(
  "usage_events",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(), // ai_action | ai_page | document | browser_minute | voice_minute | storage
    quantity: doublePrecision("quantity").default(1).notNull(),
    source: text("source").default("platform").notNull(), // platform | byo
    agentRunId: text("agent_run_id").references(() => agentRuns.id, { onDelete: "set null" }),
    period: text("period").notNull(), // YYYY-MM (Asia/Dhaka)
    meta: jsonb("meta").$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: createdAtCol(),
  },
  (t) => [
    index("usage_user_period_idx").on(t.userId, t.period, t.kind),
    index("usage_period_idx").on(t.period),
  ],
);

export const usageCounters = pgTable(
  "usage_counters",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    period: text("period").notNull(),
    kind: text("kind").notNull(),
    used: doublePrecision("used").default(0).notNull(),
    updatedAt: updatedAtCol(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.period, t.kind] }), index("counters_period_idx").on(t.period)],
);

/* ────────────────────────── connect (BYO) ──────────────────────────── */
export const connections = pgTable(
  "connections",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider").default("cloudhike").notNull(),
    accessTokenEnc: text("access_token_enc").notNull(),
    projectId: text("project_id"),
    projectName: text("project_name"),
    accountEmail: text("account_email"),
    aiBaseUrl: text("ai_base_url"),
    aiKeyEnc: text("ai_key_enc"),
    services: jsonb("services")
      .$type<Record<string, { status: "ready" | "deploying" | "missing" | "error"; checkedAt: string }>>()
      .default({})
      .notNull(),
    status: text("status").default("active").notNull(), // active | revoked | error
    connectedAt: createdAtCol(),
    lastCheckedAt: timestamp("last_checked_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("connections_user_provider_uq").on(t.userId, t.provider)],
);

/* ──────────────────────────── audit logs ───────────────────────────── */
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: text("id").primaryKey(),
    actorId: text("actor_id"),
    action: text("action").notNull(),
    targetType: text("target_type"),
    targetId: text("target_id"),
    ip: text("ip"),
    meta: jsonb("meta").$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: createdAtCol(),
  },
  (t) => [index("audit_actor_idx").on(t.actorId, t.createdAt)],
);

/* ─────────────────── optional manual bKash (Phase 10) ──────────────── */
export const bkashPayments = pgTable(
  "bkash_payments",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    planType: text("plan_type").notNull(), // monthly | yearly
    amountBdt: integer("amount_bdt").notNull(),
    senderNumber: text("sender_number").notNull(),
    trxId: text("trx_id").notNull(),
    status: text("status").default("pending").notNull(), // pending | approved | rejected
    adminNote: text("admin_note"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    createdAt: createdAtCol(),
  },
  (t) => [
    uniqueIndex("bkash_trx_id_uq").on(t.trxId),
    index("bkash_user_idx").on(t.userId),
    index("bkash_status_idx").on(t.status),
  ],
);

/* ─────────────────────────── better-auth ────────────────────────────── */
export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: text("token").notNull().unique(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdAt: createdAtCol(),
  updatedAt: updatedAtCol(),
});

export const accounts = pgTable("accounts", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  createdAt: createdAtCol(),
  updatedAt: updatedAtCol(),
});

export const verifications = pgTable("verifications", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAtCol(),
  updatedAt: updatedAtCol(),
});

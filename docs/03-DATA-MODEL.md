# 03 · Data Model

Postgres 16 on CloudHike, Drizzle ORM, `postgres.js` driver (Node runtime). IDs are UUIDv7 generated in the app (`crypto.randomUUID()` is fine; ULID is acceptable for sortability). All timestamps are `timestamptz`.

---

## 1. Entity map

```text
users ──┬── notebooks ──┬── pages ── page_elements
        │               └── notebook_shares
        ├── assets ── documents ── document_chunks
        ├── agent_threads ── agent_messages
        │        └── agent_runs ── browser_sessions
        ├── scheduled_tasks ── task_runs
        ├── subscriptions
        ├── usage_events ── usage_counters
        ├── connections
        └── audit_logs
```

Every row that belongs to a user carries `user_id` directly or reaches it through a parent. **Every query is scoped by `user_id` in the `WHERE` clause** — there is no row-level security; the access helper is the security boundary.

---

## 2. `src/db/schema.ts`

```ts
import {
  pgTable, text, integer, boolean, timestamp, doublePrecision, jsonb,
  index, uniqueIndex, primaryKey,
} from "drizzle-orm/pg-core";
import type { ElementContent, ElementStyle } from "@/lib/notebooks/elements";

const now = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updated = () => timestamp("updated_at", { withTimezone: true }).defaultNow().notNull();

/* ─────────────────────────── users ─────────────────────────── */
export const users = pgTable("users", {
  id: text("id").primaryKey(),                       // CloudHike Auth user id
  email: text("email").notNull(),
  name: text("name").notNull(),
  image: text("image"),
  emailVerified: boolean("email_verified").default(false).notNull(),
  role: text("role").default("user").notNull(),      // user | admin
  plan: text("plan").default("free").notNull(),      // free | monthly | yearly | team
  planExpiresAt: timestamp("plan_expires_at", { withTimezone: true }),
  onboardingDoneAt: timestamp("onboarding_done_at", { withTimezone: true }),
  settings: jsonb("settings").$type<{
    theme?: "light" | "dark" | "system";
    locale?: "bn" | "en";
    banglaDigits?: boolean;
    reduceMotion?: boolean;
    defaultNotebookId?: string;
    browserContextId?: string;      // Browserbase context for persistent logins
  }>().default({}).notNull(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
  createdAt: now(),
  updatedAt: updated(),
}, (t) => [
  uniqueIndex("users_email_uq").on(t.email),
  index("users_plan_idx").on(t.plan),
]);

/* ───────────────────────── notebooks ───────────────────────── */
export const notebooks = pgTable("notebooks", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  category: text("category").default("study").notNull(),   // study | project | idea | personal
  coverUrl: text("cover_url"),
  coverKind: text("cover_kind").default("preset").notNull(), // preset | upload | gradient
  defaultTemplate: text("default_template").default("lined").notNull(),
  pageCount: integer("page_count").default(1).notNull(),
  elementCount: integer("element_count").default(0).notNull(),
  shareToken: text("share_token"),
  sharePermission: text("share_permission").default("private").notNull(), // private | view | edit
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  lastOpenedAt: timestamp("last_opened_at", { withTimezone: true }),
  createdAt: now(),
  updatedAt: updated(),
}, (t) => [
  index("notebooks_user_updated_idx").on(t.userId, t.updatedAt),
  uniqueIndex("notebooks_share_token_uq").on(t.shareToken),
]);

/* ─────────────────────────── pages ─────────────────────────── */
export const pages = pgTable("pages", {
  id: text("id").primaryKey(),
  notebookId: text("notebook_id").notNull().references(() => notebooks.id, { onDelete: "cascade" }),
  pageNumber: integer("page_number").notNull(),             // 1-based, contiguous per notebook
  template: text("template").default("lined").notNull(),    // see template registry
  background: jsonb("background").$type<{
    color?: string; ruleColor?: string; columns?: number; header?: string;
  }>().default({}).notNull(),
  version: integer("version").default(0).notNull(),          // autosave conflict token
  createdAt: now(),
  updatedAt: updated(),
}, (t) => [
  uniqueIndex("pages_notebook_number_uq").on(t.notebookId, t.pageNumber),
  index("pages_notebook_idx").on(t.notebookId),
]);

/* ───────────────────── page_elements ───────────────────────── */
export const pageElements = pgTable("page_elements", {
  id: text("id").primaryKey(),
  pageId: text("page_id").notNull().references(() => pages.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: text("type").notNull(),   // stroke | text | sticky | shape | image | file | table | code | equation | link | list | divider
  x: doublePrecision("x").notNull(),
  y: doublePrecision("y").notNull(),
  width: doublePrecision("width").notNull(),
  height: doublePrecision("height").notNull(),
  rotation: doublePrecision("rotation").default(0).notNull(),
  zIndex: integer("z_index").default(1).notNull(),
  content: jsonb("content").$type<ElementContent>().notNull(),
  style: jsonb("style").$type<ElementStyle>().default({}).notNull(),
  locked: boolean("locked").default(false).notNull(),
  createdBy: text("created_by").default("user").notNull(),  // user | agent | import
  agentRunId: text("agent_run_id"),
  createdAt: now(),
  updatedAt: updated(),
}, (t) => [
  index("elements_page_z_idx").on(t.pageId, t.zIndex),
  index("elements_user_idx").on(t.userId),
  index("elements_agent_run_idx").on(t.agentRunId),
  index("elements_type_idx").on(t.pageId, t.type),
]);

/* ─────────────────────────── assets ────────────────────────── */
export const assets = pgTable("assets", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  notebookId: text("notebook_id").references(() => notebooks.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),            // cover | image | pdf | audio | export
  storageKey: text("storage_key").notNull(),
  mime: text("mime").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  width: integer("width"),
  height: integer("height"),
  pageCount: integer("page_count"),
  checksum: text("checksum"),
  createdAt: now(),
}, (t) => [
  index("assets_user_idx").on(t.userId, t.createdAt),
  uniqueIndex("assets_key_uq").on(t.storageKey),
]);

/* ───────────────────────── documents ───────────────────────── */
export const documents = pgTable("documents", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  assetId: text("asset_id").notNull().references(() => assets.id, { onDelete: "cascade" }),
  notebookId: text("notebook_id").references(() => notebooks.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  status: text("status").default("uploaded").notNull(), // uploaded | extracting | needs_ocr | ready | failed
  pageCount: integer("page_count").default(0).notNull(),
  textChars: integer("text_chars").default(0).notNull(),
  language: text("language"),                          // bn | en | mixed
  summary: text("summary"),
  error: text("error"),
  createdAt: now(),
  updatedAt: updated(),
}, (t) => [
  index("documents_user_idx").on(t.userId, t.createdAt),
  index("documents_status_idx").on(t.status),
]);

/* ────────────────────── document_chunks ────────────────────── */
export const documentChunks = pgTable("document_chunks", {
  id: text("id").primaryKey(),
  documentId: text("document_id").notNull().references(() => documents.id, { onDelete: "cascade" }),
  ord: integer("ord").notNull(),
  pageFrom: integer("page_from").notNull(),
  pageTo: integer("page_to").notNull(),
  content: text("content").notNull(),
  tokenCount: integer("token_count").default(0).notNull(),
  // Optional later: embedding vector(1536) via pgvector
}, (t) => [
  uniqueIndex("chunks_doc_ord_uq").on(t.documentId, t.ord),
  index("chunks_doc_pages_idx").on(t.documentId, t.pageFrom),
]);

/* ─────────────────────── agent threads ─────────────────────── */
export const agentThreads = pgTable("agent_threads", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  notebookId: text("notebook_id").references(() => notebooks.id, { onDelete: "cascade" }),
  scope: text("scope").default("notebook").notNull(),   // notebook | dashboard
  title: text("title"),
  mode: text("mode").default("chat").notNull(),         // chat | write
  createdAt: now(),
  updatedAt: updated(),
}, (t) => [index("threads_user_updated_idx").on(t.userId, t.updatedAt)]);

export const agentMessages = pgTable("agent_messages", {
  id: text("id").primaryKey(),
  threadId: text("thread_id").notNull().references(() => agentThreads.id, { onDelete: "cascade" }),
  role: text("role").notNull(),                         // user | assistant | system | tool
  parts: jsonb("parts").notNull(),                      // AI SDK UIMessage parts (text, tool-*, file)
  attachments: jsonb("attachments").$type<Array<{
    kind: "document" | "element-selection" | "image";
    id: string; label?: string; pageFrom?: number; pageTo?: number;
  }>>().default([]).notNull(),
  createdAt: now(),
}, (t) => [index("messages_thread_idx").on(t.threadId, t.createdAt)]);

/* ───────────────────────── agent runs ──────────────────────── */
export const agentRuns = pgTable("agent_runs", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  threadId: text("thread_id").references(() => agentThreads.id, { onDelete: "set null" }),
  notebookId: text("notebook_id").references(() => notebooks.id, { onDelete: "set null" }),
  pageId: text("page_id").references(() => pages.id, { onDelete: "set null" }),
  taskRunId: text("task_run_id"),                      // scheduled origin
  mode: text("mode").notNull(),                        // chat | write | explain | research | scheduled
  model: text("model").notNull(),
  status: text("status").default("running").notNull(), // running | success | failed | aborted | awaiting_user
  inputTokens: integer("input_tokens").default(0).notNull(),
  outputTokens: integer("output_tokens").default(0).notNull(),
  costUsd: doublePrecision("cost_usd").default(0).notNull(),
  toolCallCount: integer("tool_call_count").default(0).notNull(),
  pagesWritten: integer("pages_written").default(0).notNull(),
  error: text("error"),
  startedAt: now(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
}, (t) => [
  index("runs_user_started_idx").on(t.userId, t.startedAt),
  index("runs_status_idx").on(t.status),
]);

/* ───────────────────── notebook shares ─────────────────────── */
export const notebookShares = pgTable("notebook_shares", {
  id: text("id").primaryKey(),
  notebookId: text("notebook_id").notNull().references(() => notebooks.id, { onDelete: "cascade" }),
  invitedEmail: text("invited_email").notNull(),
  role: text("role").default("view").notNull(),          // view | edit
  invitedBy: text("invited_by").notNull().references(() => users.id, { onDelete: "cascade" }),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  createdAt: now(),
}, (t) => [
  uniqueIndex("shares_notebook_email_uq").on(t.notebookId, t.invitedEmail),
  index("shares_email_idx").on(t.invitedEmail),
]);

/* ─────────────────────── browser sessions ──────────────────── */
export const browserSessions = pgTable("browser_sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  agentRunId: text("agent_run_id").references(() => agentRuns.id, { onDelete: "set null" }),
  provider: text("provider").default("browserbase").notNull(),
  providerSessionId: text("provider_session_id").notNull(),
  contextId: text("context_id"),
  liveUrl: text("live_url"),
  status: text("status").default("running").notNull(), // creating | running | awaiting_user | closed | error
  goal: text("goal"),
  lastActivityAt: timestamp("last_activity_at", { withTimezone: true }).defaultNow().notNull(),
  closedAt: timestamp("closed_at", { withTimezone: true }),
  createdAt: now(),
}, (t) => [
  index("browser_user_created_idx").on(t.userId, t.createdAt),
  index("browser_status_idx").on(t.status),
]);

/* ───────────────────── scheduled tasks ─────────────────────── */
export const scheduledTasks = pgTable("scheduled_tasks", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  prompt: text("prompt").notNull(),
  cron: text("cron").notNull(),                          // "0 8 * * *"
  timezone: text("timezone").default("Asia/Dhaka").notNull(),
  providerScheduleId: text("provider_schedule_id"),
  targetNotebookId: text("target_notebook_id").references(() => notebooks.id, { onDelete: "set null" }),
  createNewNotebook: boolean("create_new_notebook").default(true).notNull(),
  browserEnabled: boolean("browser_enabled").default(true).notNull(),
  language: text("language").default("mixed").notNull(), // bn | en | mixed
  status: text("status").default("active").notNull(),    // active | paused | error
  nextRunAt: timestamp("next_run_at", { withTimezone: true }),
  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
  createdAt: now(),
  updatedAt: updated(),
}, (t) => [index("tasks_user_idx").on(t.userId, t.createdAt)]);

export const taskRuns = pgTable("task_runs", {
  id: text("id").primaryKey(),
  taskId: text("task_id").notNull().references(() => scheduledTasks.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  status: text("status").default("running").notNull(),   // running | success | failed | skipped
  generatedNotebookId: text("generated_notebook_id").references(() => notebooks.id, { onDelete: "set null" }),
  agentRunId: text("agent_run_id").references(() => agentRuns.id, { onDelete: "set null" }),
  summary: text("summary"),
  error: text("error"),
  idempotencyKey: text("idempotency_key"),               // x-cloudhike-run-id
  scheduledFor: timestamp("scheduled_for", { withTimezone: true }),
  startedAt: now(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
}, (t) => [
  index("task_runs_task_idx").on(t.taskId, t.startedAt),
  uniqueIndex("task_runs_idem_uq").on(t.idempotencyKey),
]);

/* ─────────────────────── subscriptions ─────────────────────── */
export const subscriptions = pgTable("subscriptions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  provider: text("provider").default("stripe").notNull(),
  customerId: text("customer_id"),
  subscriptionId: text("subscription_id"),
  priceId: text("price_id"),
  plan: text("plan").notNull(),                          // monthly | yearly
  status: text("status").notNull(),                      // active | trialing | past_due | canceled | incomplete
  currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
  cancelAtPeriodEnd: boolean("cancel_at_period_end").default(false).notNull(),
  createdAt: now(),
  updatedAt: updated(),
}, (t) => [
  uniqueIndex("subs_user_uq").on(t.userId),
  uniqueIndex("subs_provider_id_uq").on(t.subscriptionId),
]);

/* ─────────────────────── usage events ──────────────────────── */
export const usageEvents = pgTable("usage_events", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),   // ai_action | ai_page | document | browser_minute | voice_minute | storage
  quantity: doublePrecision("quantity").default(1).notNull(),
  source: text("source").default("platform").notNull(),  // platform | byo
  agentRunId: text("agent_run_id").references(() => agentRuns.id, { onDelete: "set null" }),
  period: text("period").notNull(),                      // "YYYY-MM" (Asia/Dhaka)
  meta: jsonb("meta").$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: now(),
}, (t) => [
  index("usage_user_period_idx").on(t.userId, t.period, t.kind),
  index("usage_period_idx").on(t.period),
]);

/* ─────────────────────── usage counters ────────────────────── */
export const usageCounters = pgTable("usage_counters", {
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  period: text("period").notNull(),                       // "YYYY-MM" Asia/Dhaka
  kind: text("kind").notNull(),                           // ai_action | ai_page | document | browser_minute | voice_minute
  used: doublePrecision("used").default(0).notNull(),
  updatedAt: updated(),
}, (t) => [
  primaryKey({ columns: [t.userId, t.period, t.kind] }),
  index("counters_period_idx").on(t.period),
]);

/* ─────────────────────── connect (BYO) ─────────────────────── */
export const connections = pgTable("connections", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  provider: text("provider").default("cloudhike").notNull(),
  accessTokenEnc: text("access_token_enc").notNull(),    // AES-256-GCM
  projectId: text("project_id"),
  aiBaseUrl: text("ai_base_url"),                        // optional BYO AI routing
  aiKeyEnc: text("ai_key_enc"),                          // AES-256-GCM, never returned to client
  projectName: text("project_name"),
  services: jsonb("services").$type<Record<string, {
    status: "ready" | "deploying" | "missing" | "error";
    checkedAt: string;
  }>>().default({}).notNull(),
  status: text("status").default("active").notNull(),    // active | revoked | error
  connectedAt: now(),
  lastCheckedAt: timestamp("last_checked_at", { withTimezone: true }),
}, (t) => [uniqueIndex("connections_user_provider_uq").on(t.userId, t.provider)]);

/* ───────────────────────── audit log ───────────────────────── */
export const auditLogs = pgTable("audit_logs", {
  id: text("id").primaryKey(),
  actorId: text("actor_id"),
  action: text("action").notNull(),                      // agent.run, notebook.delete, admin.approve…
  targetType: text("target_type"),
  targetId: text("target_id"),
  ip: text("ip"),
  meta: jsonb("meta").$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: now(),
}, (t) => [index("audit_actor_idx").on(t.actorId, t.createdAt)]);
```

> `agent_runs.task_run_id` and `task_runs.agent_run_id` intentionally form a soft link without a FK cycle; whichever row is created first is updated after.

---

## 3. Element content schemas (`src/lib/notebooks/elements.ts`)

Coordinates are **logical page units**: page = 1240 × 1754 (A4 at 150 dpi). Zoom never changes stored values. All text is stored as plain text or Markdown-lite (no HTML).

```ts
export type ElementType =
  | "stroke" | "text" | "sticky" | "shape" | "image" | "file"
  | "table" | "code" | "equation" | "link" | "list" | "divider";

export type ElementStyle = {
  color?: string; fill?: string; strokeWidth?: number; opacity?: number;
  fontFamily?: "inter" | "hind-siliguri" | "galada" | "caveat" | "noto-serif-bengali";
  fontSize?: number; fontWeight?: number; align?: "left" | "center" | "right";
  lineHeight?: number; radius?: number; shadow?: boolean;
  tool?: "pen" | "pencil" | "highlighter" | "marker" | "eraser";
};

export type ElementContent =
  | { kind: "stroke"; points: number[]; pressures?: number[]; simplify?: number }
  | { kind: "text"; text: string; markdown?: boolean }
  | { kind: "sticky"; text: string; color: StickyColor }
  | { kind: "shape"; shape: "rect" | "ellipse" | "line" | "arrow"; stroke?: string; fill?: string }
  | { kind: "image"; assetId: string; alt?: string; objectFit?: "contain" | "cover"; crop?: Crop }
  | { kind: "file"; assetId: string; name: string; size: number; mime: string }
  | { kind: "table"; rows: string[][]; header?: boolean; colWidths?: number[] }
  | { kind: "code"; language: string; code: string; wrap?: boolean }
  | { kind: "equation"; latex: string; display?: boolean }
  | { kind: "link"; url: string; title?: string; description?: string; image?: string; siteName?: string }
  | { kind: "list"; ordered: boolean; items: Array<{ text: string; checked?: boolean }> }
  | { kind: "divider"; orientation: "horizontal" | "vertical" };
```

Zod schemas mirror these exactly and are the **only** accepted shape at the API boundary and in AI tool calls (`z.discriminatedUnion("kind", […])`). `points` is a flat `[x0,y0,x1,y1,…]` array; `pressures` is optional and same length / 2.

### Sticky palette

`yellow | pink | blue | green | purple | orange` → fixed tokens in `globals.css`; dark mode uses desaturated variants with dark text.

### Invariants

1. `x, y ≥ 0`, `width, height > 0`; element must overlap the page by ≥ 24 px.
2. `zIndex ≥ 1`; ties broken by `created_at`.
3. Stroke point count ≤ 20 000 per element; simplify above 4 000.
4. Text elements ≤ 20 000 chars; table ≤ 50 × 20; code ≤ 20 000 chars; equation ≤ 2 000 chars.
5. Deletes are hard deletes (cascade). A future trash feature adds `deleted_at`.
6. `page_elements.userId` must equal `notebooks.userId`; enforced in the repository layer.

---

## 4. Repositories / access helpers

```ts
// src/lib/notebooks/access.ts
getNotebookOrThrow(userId, notebookId)       // 404 on mismatch (never 403)
getPageOrThrow(userId, pageId)               // joins notebook for ownership
canEditNotebook(user, notebook)              // owner, edit-share, edit-link token
canViewNotebook(...)                         // owner, any share, public view token
assertPlanAllows(user, feature, amount)      // throws QuotaError with upgrade payload
```

All API routes call one of these before touching data. `share/[token]` uses a dedicated read-only loader that only returns pages/elements, never user fields.

---

## 5. Indexes and query patterns

| Query | Index |
| --- | --- |
| Shelf list | `notebooks_user_updated_idx (user_id, updated_at)` |
| Open notebook | `pages_notebook_number_uq (notebook_id, page_number)` |
| Render page | `elements_page_z_idx (page_id, z_index)` |
| Search chunks | `chunks_doc_pages_idx`; trigram index added in migration 0002 |
| Usage meter | `usage_user_period_idx (user_id, period, kind)` + `usage_counters` PK |
| Quota check | `usage_counters` primary key upsert (atomic) |
| Task history | `task_runs_task_idx (task_id, started_at)` |
| Idempotency | `task_runs_idem_uq (idempotency_key)` |
| Share lookup | `notebooks_share_token_uq`, `shares_email_idx` |

Bangla full-text search: Postgres `simple`/`english` configs do not tokenise Bangla well. v1 uses `pg_trgm` (`content ILIKE '%term%'` + similarity) over `document_chunks.content`, with optional embeddings later. Do **not** promise full-text search over Bangla handwriting.

---

## 6. Template registry

```ts
export const TEMPLATES = {
  blank:      { group: "basic",     label: "Blank",            bn: "সাদা পাতা" },
  lined:      { group: "basic",     label: "Lined",            bn: "লাইন করা" },
  grid:       { group: "basic",     label: "Grid",             bn: "গ্রিড" },
  dotted:     { group: "basic",     label: "Dotted",           bn: "ডটেড" },
  daily:      { group: "planners",  label: "Daily Planner",    bn: "দৈনিক প্ল্যানার" },
  weekly:     { group: "planners",  label: "Weekly Planner",   bn: "সাপ্তাহিক প্ল্যানার" },
  monthly:    { group: "planners",  label: "Monthly Planner",  bn: "মাসিক প্ল্যানার" },
  content:    { group: "creators",  label: "Content Planner",  bn: "কনটেন্ট প্ল্যানার" },
  brainstorm: { group: "creators",  label: "Brainstorm",       bn: "ব্রেনস্টর্ম" },
  journal:    { group: "creators",  label: "Idea Journal",     bn: "আইডিয়া জার্নাল" },
  study:      { group: "learning",  label: "Study Notes",      bn: "স্টাডি নোট" },
  cornell:    { group: "learning",  label: "Cornell Notes",    bn: "কর্নেল নোট" },
  research:   { group: "learning",  label: "Research",         bn: "রিসার্চ" },
  cq:         { group: "learning",  label: "CQ Sheet",         bn: "সৃজনশীল প্রশ্ন" },
  mcq:        { group: "learning",  label: "MCQ Sheet",        bn: "বহুনির্বাচনী" },
  project:    { group: "developers", label: "Project Plan",    bn: "প্রজেক্ট প্ল্যান" },
  technical:  { group: "developers", label: "Technical Notes", bn: "টেকনিক্যাল নোট" },
} as const;
```

Rendering lives in `components/workspace/template-renderer.tsx` (SVG/CSS backgrounds, no canvas) so templates stay crisp at every zoom.

---

## 7. Migrations

- `drizzle-kit generate` → SQL files in `src/db/migrations`, committed.
- `pnpm db:push` only for local prototyping; production always uses `pnpm db:migrate`.
- Migration 0002 adds `pg_trgm` and its indexes.
- Migration 0005 (optional) adds `vector` + HNSW index when embeddings land.
- Never edit an applied migration; additive changes only. Column drops happen in a second release.
- Seed script (`pnpm db:seed`) creates a demo user, one notebook per template, and a demo document — used by Playwright and the landing demo.

---

## 8. Data lifecycle

| Data | Retention | Notes |
| --- | --- | --- |
| Notebooks/pages/elements | Until user deletes; 30-day restore window via `archived_at` | Cascade on account delete |
| Uploaded PDFs/images | Until deleted; orphan sweep after 24 h | Assets not referenced by any element |
| Agent messages | 90 days rolling, then summarised/deleted | Keep `agent_runs` for billing 24 months |
| Browser sessions | Metadata 30 days; recordings per Browserbase plan | Live URLs expire after 1 h |
| Usage events | 24 months | Aggregated monthly for invoices |
| Audit logs | 12 months | Admin actions, exports, shares |
| Account delete | Hard delete within 24 h | Storage objects deleted in the same job |

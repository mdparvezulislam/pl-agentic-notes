# 02 · Architecture

## 1. Constraints that shape the design

| Constraint | Consequence |
| --- | --- |
| Browser automation (Stagehand) needs a live CDP connection | Cannot run in short serverless functions; needs a long-lived Node process |
| Browserbase ends a session when its CDP socket closes unless `keepAlive` is on (paid plan) | Interactive "take control" flows need the worker, not Vercel |
| Fish Audio realtime ASR is a WebSocket with a server-side key | Either ephemeral tokens (browser-direct) or a worker relay |
| PDF parsing + vision OCR need native/CPU work | Worker, not Edge runtime |
| CloudHike Auth is a bearer-token HTTP API (no cookies) | App server must mint an HTTP-only cookie; never expose the token to page JS |
| Bangla shaping in PDF is unreliable with jsPDF text | Export pages as images → PDF |
| Users are on low-end Android and slow networks | Small bundles, optimistic UI, debounced writes, no giant JSON payloads |
| CloudHike Free = 2 projects, AI not included | Dev + prod exactly; AI requires Pro ($10) or BYO keys |
| Vinext is experimental (1.x, ~94 % Next API coverage) | Keep code Next-compatible; fallback path to Next 16 must stay open |

---

## 2. Runtime topology

Two roles from **one codebase**, selected by `APP_ROLE`:

```text
                    ┌───────────────────────────────────────────────┐
                    │  Browser (React 19, Vinext client)            │
                    │  canvas · agent panel · billing · settings    │
                    └───────────────┬───────────────┬───────────────┘
                       HTTPS (same origin)      SSE (signed token)
                                    │               │
        ┌───────────────────────────▼──────┐   ┌────▼─────────────────────────────┐
        │ WEB  (Vercel, APP_ROLE=web)      │   │ WORKER (CloudHike app, always-on)│
        │ vinext · Node runtime            │   │ APP_ROLE=worker · Small/Medium   │
        │ - UI, SSR, route handlers        │   │ - POST /api/internal/agent/stream   │
        │ - auth cookie + session          │   │ - Stagehand + Browserbase        │
        │ - notebooks/pages/elements CRUD  │   │ - PDF extract/OCR, doc summary   │
        │ - presign upload/download        │   │ - Fish ASR relay (optional)      │
        │ - quotas, Stripe, shares         │   │ - CloudHike Jobs target          │
        │ - mints short-lived worker JWT   │   │ - writes elements + runs to DB   │
        └───────┬─────────────┬────────────┘   └────┬──────────────────┬──────────┘
                │             │                     │                  │
                ▼             ▼                     ▼                  ▼
        ┌──────────────┐ ┌──────────────┐   ┌──────────────┐   ┌──────────────┐
        │ Postgres     │ │ S3 storage   │   │ CloudHike AI │   │ Browserbase  │
        │ (CloudHike)  │ │ (CloudHike)  │   │ (OpenAI-     │   │ + Stagehand  │
        │ Drizzle      │ │ presigned    │   │  compatible) │   │ v4 sessions  │
        └──────────────┘ └──────────────┘   └──────────────┘   └──────────────┘
                ▲
                │  HMAC-signed run requests
        ┌───────┴──────────┐        ┌──────────────────┐
        │ CloudHike Jobs   │◄───────│ Stripe webhooks  │
        │ cron + runs      │        │ (billing state)  │
        └──────────────────┘        └──────────────────┘
```

### Why two roles

Vercel gives us fast global UI, previews and simple deploys. It cannot hold a Browserbase CDP socket across requests, and long agent loops hit function duration limits. The worker is a normal Node container (always-on on CloudHike Pro) that owns:

- agent runs that use browser tools or exceed ~45 s,
- PDF ingestion and OCR,
- scheduled task execution,
- (optional) Fish realtime relay.

Local development runs both roles in one process (`APP_ROLE=all`) to keep the inner loop simple.

### Deploy matrix

| Component | Dev | Production | Notes |
| --- | --- | --- | --- |
| Web | `pnpm dev` (Vinext) | Vercel (Node runtime, Pro recommended) | Hobby 60 s limit is fine for web; AI runs are on the worker |
| Worker | `pnpm dev:worker` | CloudHike Hosted App (Small, always-on) | Dockerfile, `PORT`, `/data` not needed |
| DB | CloudHike dev project | CloudHike prod project | Migrations run from CI or manual `db:migrate` |
| Storage | dev bucket | prod bucket | CORS: localhost + prod origin |
| Jobs | dev project schedules | prod project schedules | Point to `https://<worker>/api/jobs/run-task` |
| AI | CloudHike dev key | CloudHike prod key | Same model IDs, validated at boot |

> **Escape hatch:** if Vinext blocks a Next feature, switch `vite.config.ts` to Next 16 and keep `src/app` as-is. No custom runtime APIs are used outside `next/*` shims.

---

## 3. Request flows

### 3.1 Auth

```text
POST /api/auth/sign-in  (email/password or Google)
  → CloudHike Auth /sign-in/email | social redirect
  → verify {token,user}
  → upsert users row (id = CloudHike user id, role from ADMIN_EMAILS)
  → set HTTP-only, Secure, SameSite=Lax cookie "pln_session" = JWT(AUTH_SECRET){uid, exp: 30d}
  → return {ok}
```

- The CloudHike token itself is **never** stored in the browser. It is embedded in the encrypted JWT cookie (`jose`, HS256) and re-verified with `/get-session` at most once per 5 minutes per user (in-memory LRU; Redis in multi-instance).
- `getSession()` server helper returns `{ user, plan, entitlements }`. All route handlers start with `requireUser()` / `requireAdmin()`.
- Sign-out clears the cookie; `POST /api/auth/sign-out` also revokes the CloudHike token.

### 3.2 File upload (cover, image, PDF)

```text
Client → POST /api/uploads/presign {kind, name, size, mime}
  ← {uploadUrl, key, assetId}
Client → PUT uploadUrl (direct to S3, progress)
Client → POST /api/uploads/complete {assetId, width?, height?}
  → validate object (HEAD: size, content-type), create assets row
  → if PDF: create documents row (status=extracting) + enqueue worker job
```

- Limits enforced twice: presign (`content-length-range` policy) and complete (HEAD).
- Buckets stay private; display uses 1-hour presigned GET, memoised client-side.
- CORS origins configured in CloudHike Storage settings for each environment.

### 3.3 Autosave

```text
UI mutation (optimistic) → Zustand transaction → mark dirty
1.5 s idle OR 25 pending ops OR page blur/visibilitychange
  → PATCH /api/notebooks/:id/elements  {pageId, upserts[], deletes[], baseVersion}
  ← {savedAt, version}
Conflict (409): server returns latest elements for the page; client rebases
non-conflicting local ops, then retries once.
```

- Batched, idempotent upserts keyed by client-generated element IDs (ULID/UUIDv7).
- `pages.version` increments on each successful batch; used for cheap conflict detection.
- Stroke batching: while drawing, strokes live in memory; only committed on pointerup, then autosaved. A page with > 4 000 points per stroke is simplified (RDP, ε = 0.6 px).

### 3.4 Agent run (chat or write)

```text
Client → POST /api/agent/token {notebookId, pageId, threadId?}
  ← {workerUrl, token(60s), runId}
Client → POST {workerUrl}/api/internal/agent/stream  (SSE, Authorization: Bearer token)
  worker:
    1. load user/plan/entitlements from DB (never trust token for quotas)
    2. refresh page context (elements, template, free space)
    3. build ToolLoopAgent (model by mode) with tools
    4. stream text deltas + tool events + element previews
    5. on finish: persist agent_run, usage_events, messages
  ← SSE events: text, tool_start, tool_result, preview, done, error
Client applies preview → Keep (commit as one undo step + autosave) | Discard
```

- Web mints the worker token with `AGENT_SIGNING_KEY` (separate from `AUTH_SECRET`), aud = userId, runId, notebookId, 60 s TTL.
- Worker accepts only token-authenticated requests; CORS allowlist = `APP_URL`.
- Heartbeat comment every 15 s keeps proxies from closing idle streams.

### 3.5 PDF ingestion + Q&A

```text
complete(upload) → documents(status=extracting)
  → POST CloudHike Jobs /runs {url: worker/api/jobs/extract-document, body:{documentId}}
  worker:
    - download object (presigned/stream)
    - unpdf: text per page
    - if text/page < 80 chars for > 30 % pages → needs_ocr
    - chunks: 1 000–1 500 chars, 150 overlap, keep page range
    - doc summary (map-reduce, cheap model, ≤ 600 tokens)
    - status=ready, store pageCount, language guess
  → document_chunks rows

Question:
  retrieve top 8 chunks (trigram + term overlap + neighbour pages)
  → prompt: summary + chunks + last 6 messages
  → answer with [p.12] citations; tool read_pages for follow-up
```

### 3.6 Browser research

```text
Agent decides → tool research_web({goal, startUrl?})
  worker BrowserSessionManager:
    - get/create Browserbase context for user (persist logins)
    - launch session (region ap-southeast-1, blockAds, viewport 1280×800)
    - emit browser_session event with live view URL (iframe in chat)
    - loop ≤ 6 actions: goto, act(nl), extract(schema), scroll, screenshot
    - detect login/CAPTCHA wall → emit needs_user, pause (≤ 3 min), user takes control
    - return {summary, sources[], screenshots[]}
  finally: close session after 2 min idle, or immediately on task end
```

### 3.7 Scheduled task

```text
User creates task → web calls CloudHike Jobs POST /schedules
  {name, cron, timezone:"Asia/Dhaka", url: worker/api/jobs/run-task,
   headers:{authorization: Bearer JOBS_TASK_SECRET}, body:{taskId}}
CloudHike fires → worker verifies HMAC + taskId, creates task_run(running, idempotency_key=run-id)
  → runs agent with browser + notebook tools, max 12 turns / 10 min
  → writes notebook (new or target), task_run(success, notebookId, summary)
  → optional callback to web for notifications
Failure: task_run(failed, error), retries per Jobs config (retries:1, idempotent)
```

### 3.8 Billing

```text
POST /api/billing/checkout {priceId} → Stripe Checkout session (customer reused)
Stripe → POST /api/webhooks/stripe (raw body, signature verify)
  checkout.session.completed → upsert subscriptions(status=active)
  customer.subscription.updated/deleted → status/period changes
  invoice.payment_failed → grace period 3 days → downgrade
Entitlements = f(plan, period, usage_events)
```

### 3.9 CloudHike Connect (BYO backend)

```text
GET /api/connect/start → state nonce (cookie) → redirect cloudhike.dev/connect?client_id&redirect_uri&state
GET /api/connect/callback?code&state → verify state → POST /api/connect/token → access_token
  → encrypt (AES-256-GCM, ENCRYPTION_KEY) → connections row
  → POST /api/connect/verify → list services, health-check, store services jsonb
```

The connect token grants project creation + `.env` read on the user's workspace. It is stored encrypted, never logged, revocable from CloudHike Settings → Connected apps, and used only for status checks in v1 (not for running agents).

---

## 4. Repository structure

```text
src/
├── app/
│   ├── (marketing)/page.tsx
│   ├── (auth)/login/page.tsx, register/page.tsx
│   ├── dashboard/{page,schedules/page,settings/page,billing/page}.tsx
│   ├── pricing/page.tsx
│   ├── notebook/[id]/page.tsx
│   ├── share/[token]/page.tsx
│   ├── admin/{payments,users}/page.tsx
│   └── api/
│       ├── auth/{sign-in,sign-up,sign-out,google}/route.ts
│       ├── notebooks/route.ts
│       ├── notebooks/[id]/{route,pages,elements,share,duplicate}/route.ts
│       ├── uploads/{presign,complete}/route.ts
│       ├── agent/{token,threads,threads/[id]/messages}/route.ts
│       ├── documents/{route,[id]/route,[id]/ask}/route.ts
│       ├── browser/{sessions/[id],sessions/[id]/release}/route.ts
│       ├── schedules/{route,[id]}/route.ts
│       ├── billing/{checkout,portal}/route.ts
│       ├── webhooks/{stripe,cloudhike}/route.ts
│       ├── connect/{start,callback,verify,disconnect}/route.ts
│       └── internal/agent/stream/route.ts      # worker only
├── components/
│   ├── ui/                        # shadcn primitives
│   ├── dashboard/{notebook-card,create-notebook-dialog,agent-panel,tabs}/
│   ├── workspace/{header,page-rail,canvas-stage,element-renderer,tool-tray,
│   │              selection-overlay,export-dialog,share-dialog}/
│   ├── ai/{agent-drawer,message,tool-card,browser-preview,selection-popover}/
│   ├── billing/{plan-card,upgrade-dialog,usage-meter}/
│   └── settings/{sections,connection-status}/
├── db/{index.ts,schema.ts,migrations/}
├── lib/
│   ├── auth/{session,cookies,require}.ts
│   ├── storage.ts                # S3 client + presign
│   ├── ai/{provider,models,agent,tools/,prompts/,markdown-to-elements}.ts
│   ├── notebooks/{elements.ts,placement.ts,templates.ts,export.ts}
│   ├── pdf/{extract,chunk,retrieve,ocr}.ts
│   ├── browser/{manager,contexts,stagehand,tools}.ts
│   ├── jobs/{client,signature,run-task}.ts
│   ├── billing/{stripe,entitlements,usage}.ts
│   ├── connect/{oauth,store,verify}.ts
│   ├── quotas.ts · crypto.ts · rate-limit.ts · http.ts
│   └── i18n/strings.ts
├── store/{use-notebook-doc,use-ui}.ts
├── worker/{index.ts,server.ts,jobs.ts}
└── types/
```

---

## 5. Decisions (ADR summary)

### ADR-01 · Vinext over Next.js
**Decision:** build on Vinext; keep Next-compatible imports only.
**Why:** 4.4× faster builds, smaller bundles, faster iteration with agents; Next 16 fallback is trivial.
**Consequences:** experimental framework; pin versions; no Vinext-only APIs; CI runs `vinext build` on every PR.

### ADR-02 · Two runtime roles instead of one
**Decision:** `APP_ROLE=web|worker|all`; worker is a long-lived Node container.
**Why:** Stagehand needs a persistent CDP socket; Browserbase closes sessions when the socket drops unless `keepAlive` (paid). Serverless cannot host "user takes control for 2 minutes".
**Consequences:** one more deploy target; shared DB; signed internal tokens; must keep worker and web versions compatible (deploy worker first when APIs change).

### ADR-03 · CloudHike as backend platform (not Cloudflare Workers)
**Decision:** CloudHike Postgres/Storage/AI/Jobs; deploy worker as CloudHike Hosted App. Identity is Better Auth on the same Postgres (ADR-12).
**Why:** the latest product spec is built around CloudHike; TCP Postgres works with Drizzle; one dashboard for dev/prod; Jobs removes cron infrastructure.
**Consequences:** Free plan can't run AI (needs Pro); 2-project limit (dev + prod); vendor lock-in mitigated by standard Postgres + S3 + OpenAI-compatible AI. Cloudflare is still viable for the **web** tier (Vinext on Workers) and R2/Neon adapters remain documented; the only part that must stay on Node is the worker. Cloudflare Cron is replaced by CloudHike Jobs.

### ADR-04 · AI through CloudHike's OpenAI-compatible gateway
**Decision:** `createOpenAICompatible({ baseURL: AI_BASE_URL, apiKey: AI_API_KEY })`, model IDs from env, validated at boot against `GET /models`.
**Why:** one key, provider-agnostic, 20 % markup but no per-provider billing.
**Consequences:** Chat Completions only (no Responses API); some provider-specific features unavailable; keep a `ModelProvider` interface to swap in direct keys later.

### ADR-05 · Custom canvas instead of tldraw/Excalidraw
**Decision:** Canvas2D stroke layer + absolutely positioned DOM elements, page fixed at A4 ratio.
**Why:** paper templates, Bangla text editing, tables/code/equations, print-faithful export, no licence constraints. tldraw requires a commercial licence for watermark-free use and fights fixed-page/print layouts.
**Consequences:** we own selection, hit-testing, undo, lasso, text editing; more work in Phase 2–4; mitigated by small, well-tested primitives.

### ADR-06 · Client-applied agent edits
**Decision:** worker streams element previews; client applies them as one undo transaction and autosaves.
**Why:** instant undo/discard, no partial writes on failure, single source of truth for history.
**Consequences:** worker must send stable IDs and full element payloads; scheduled runs (no client) write directly to DB and record an agent_run.

### ADR-07 · Image-based export
**Decision:** render pages with `html-to-image` at 2× and assemble PDFs with `pdf-lib`.
**Why:** correct Bangla shaping and handwriting; WYSIWYG.
**Consequences:** larger files, no selectable text; offer "text PDF" as post-launch.

### ADR-08 · Presigned direct uploads
**Decision:** browser PUTs to CloudHike Storage; app only signs and verifies.
**Why:** serverless body limits, memory, speed on slow networks.
**Consequences:** CORS config per environment; content validation after upload; no virus scanning in v1.

### ADR-09 · CloudHike Jobs for scheduling
**Decision:** one CloudHike schedule per user task.
**Why:** no cron server, timezone support, retries, run history; matches spec.
**Consequences:** Free plan 5-min limit / Pro 60 min; 50 schedules/project (Free) — enforce per-user caps; idempotency via `x-cloudhike-run-id`.

### ADR-10 · Stripe with a provider abstraction
**Decision:** `PaymentProvider` interface, Stripe implementation first, manual bKash implementation optional in Phase 10.
**Why:** the newer spec requires Stripe; earlier spec requires bKash; Bangladesh is not on Stripe's supported-country list, so the fallback must exist.
**Consequences:** entitlement logic never imports Stripe types; pricing page reads from `plans.ts`.

### ADR-12 · Better Auth on CloudHike Postgres (v0.2 deviation)
**Decision:** identity uses Better Auth (email/password + Google) with its `sessions`, `accounts` and `verifications` tables in the same Postgres, and a signed HTTP-only session cookie. CloudHike Auth stays documented as an alternative provider behind the auth boundary.

**Why:** the parallel implementation delivered a working auth flow and dashboard before this decision; rewriting it to CloudHike Auth would have cost a phase and added a second auth vendor. Better Auth is self-hosted, portable and works with the CloudHike connection string.

**Consequences:** Google OAuth credentials live in env (`GOOGLE_CLIENT_ID/SECRET`); `AUTH_SECRET` is mandatory in production; session validation is local (no `/get-session` round trip); the CloudHike Auth env keys are no longer required. Social sign-in still needs each origin added to the Google console, not a CloudHike provider page.

### ADR-11 · What "Connect your own backend" actually means in v1
**Decision:** v1 Connect links the user's CloudHike account, verifies which services exist, unlocks platform limits, and can route **AI calls** to their own `AI_BASE_URL`/`AI_API_KEY`. Notebook data, auth and files stay in the platform's Postgres/storage. Full per-user data-plane routing is deferred.

**Why:** routing each user's notebooks to their own database sounds ideal but breaks the product: migrations must run per tenant, connection pools multiply, cross-notebook search and scheduled jobs need a registry, backups/support become the user's responsibility, and the CloudHike Connect token grants project access — not a schema-management contract. A half-built data plane is worse than none.

**Consequences:**
- Marketing must say *"connect your own backend for AI, storage and job budgets"*, not *"your data never touches our servers"* (it does, in the platform DB).
- AI key routing is real and valuable: it removes the AI cost cap and is the easiest BYO service to support safely (stateless, per-request key selection).
- Storage and Jobs routing are Phase 12+ candidates; each needs a provider adapter and a migration story.
- The long-term "completely yours" answer is **self-host**: export the Docker image + schema + env contract so an institution can run the whole stack on its own CloudHike project. That is cleaner than a multi-tenant data plane.

---

## 6. Failure modes and degradation

| Failure | User sees | System behaviour |
| --- | --- | --- |
| CloudHike Auth down | "লগইন সাময়িকভাবে বন্ধ" + retry | Existing valid cookies still work ≤ 30 days |
| Postgres asleep/unreachable | Read-only banner | Retry with jitter; queue autosave in memory |
| AI quota exhausted (402) | "AI সীমা শেষ" + upgrade | Run marked failed; not charged |
| Model timeout (504) | Partial answer + Retry | Charge only produced tokens |
| Browserbase over concurrency | "ব্রাউজার ব্যস্ত" + queue position | Queue ≤ 2 min, then fail clearly |
| CAPTCHA / login wall | Live view + "Take control" | Pause run, 3-min timeout, resume after user clicks Done |
| Worker down | Agent button disabled, tooltip | `/health` probe from web; SSE token endpoint returns 503 |
| Storage CORS misconfig | Upload error with origin shown | Link to docs; cover upload falls back to preset covers |
| Stripe webhook missed | Plan stale | Nightly reconciliation job reads Stripe subscriptions |
| Jobs missed during outage | Run history shows "missed" | Daily catch-up: latest missed occurrence only |

---

## 7. Performance budgets

| Surface | Budget |
| --- | --- |
| Initial JS (dashboard) | ≤ 180 KB gzip |
| Initial JS (workspace) | ≤ 280 KB gzip (canvas libs lazy) |
| LCP (mid Android, 4G) | < 2.5 s |
| Canvas frame time | < 16 ms with 2 000 strokes/page |
| Autosave round trip | < 400 ms p95 |
| Agent first token | < 1.8 s p75 |
| PDF question answer | < 6 s p75 (ready document) |
| Page thumbnail generation | < 120 ms/page, off-main-thread where possible |
| Export 20 pages | < 15 s with progress + cancel |

Techniques: route-level code splitting, dynamic `import()` for Stagehand/PDF/export code (worker only anyway), `content-visibility` for offscreen pages, single canvas per visible page, stroke chunking, WebP covers, font subsetting, `font-display: swap`, prefetch on hover.

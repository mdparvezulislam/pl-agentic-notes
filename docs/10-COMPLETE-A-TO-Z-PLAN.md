# 10 · Complete A→Z Plan — PL Agentic Notebook

> **Status:** Master plan **and post-implementation report**, grounded against the working tree on **2026-12-05 01:20 +06:00** (Asia/Dhaka), commit `02f94f0` + the verification pass described below.
> **Verified after implementation:** `pnpm typecheck` ✅ · `pnpm lint` ✅ · `pnpm test` ✅ **134 tests / 22 files** · `pnpm build` ✅ (Cloudflare-native) · `NITRO_PRESET=vercel pnpm build:vercel` ✅ (`.vercel/output` Build Output API) · live dev-server E2E on `:5173` against CloudHike Postgres/S3 with a real Google Gemini key · live DB **23 tables + migration 0001**.
> **Authority:** this file wins over `docs/01`–`docs/09` and `README.md` where they disagree; those predate the v0.3 build (drift list §2.3).
> **Implementation addendum (2026-12-05 01:20 +06:00):** the 15 feature prompts and the 7 user phases were implemented and smoke-tested. See §0 below for the evidence matrix and the short list of external services that still need real keys (Stripe, Browserbase, Fish Audio, CloudHike Connect, CloudHike Jobs). Status markers in §2.4/§2.5 were written before that pass; **§0 is the current truth**.
> **Legend:** ✅ implemented & wired · 🟡 partial/demo-quality · ⬜ planned, absent from code · ❌ remove · ⚠️ audit finding to fix.

## 0. Implementation addendum — what actually shipped (2026-12-05)

This section is the post-build status. It supersedes the pre-implementation snapshot in §2.4/§2.5 wherever they disagree.

### 0.1 Verified commands

| Command | Result |
| --- | --- |
| `pnpm typecheck` | ✅ 0 errors |
| `pnpm lint` | ✅ 0 problems |
| `pnpm test` | ✅ 134 tests / 22 files |
| `pnpm build` | ✅ Cloudflare-native vinext build, all routes registered |
| `pnpm build:vercel` (`NITRO_PRESET=vercel`) | ✅ emits `.vercel/output` (Vercel Build Output API); `vercel.json` committed |
| Live dev E2E | ✅ sign-up → dashboard → create (colored template) → workspace → agent chat/write → PDF ingest/Q&A → share link → schedule run → cron/HMAC → upgrade dialog paths |
| Live DB | ✅ CloudHike Postgres, 23 tables + `0001` migration (assets.original_name, connections.account_email, notebook_shares.accepted_by_user_id/updated_at, scheduled_tasks.last_status/last_error) |

### 0.2 Feature evidence (live)

| Prompt area | Verified behaviour |
| --- | --- |
| Auth | Better Auth email/password sign-up/sign-in/session; Google hidden when unconfigured; zod validation; `/login`, `/register`, forgot/reset password; account delete; safe `?next=`; localhost trusted origins for dev; secret required (no fallback). |
| Shelf | Header logo/search/Create/AI Agent/Connect to CloudHike/dark/avatar menu (Settings, Pricing, What's New, Sign Out); greeting + usage meters; responsive grid; no duplicate scheduler button in grid; delete confirm; 3-dot rename/duplicate/delete/share. |
| Create notebook | Name/category; 16 covers + custom cover via `/api/upload?kind=cover` to CloudHike S3; 5 template categories with visual previews; **colored template no longer white-screens** — workspace `.page-tint` renders `#F8FCFA` for Brainstorming, dark mode blends tint into `--canvas-paper`; independent scroll sections. |
| Workspace layout | Header L/C/R + More menu; collapsible sidebar with CSS thumbnails/page numbers/per-page menu; A4 794×1123 page; floating 3D tray; zoom 25–400 %, Hand/Space pan, pointer capture; mobile 390 px: `scrollWidth 390 = clientWidth 390`, actions reachable. |
| Persistence/tools | Debounced autosave with Saving/Saved/Retry, batched upserts/deletes, undo/redo dirty resync, page delete safe; V/H/G/L/T/N/S/P/B/E/Esc shortcuts; text/sticky editable; lasso/shapes; insert menu Table/Link/Code/Equation/List/Ordered/Checklist; link card YouTube/Vimeo/image preview with SSRF guard (private hosts → 400 `UNSAFE_URL`). |
| 3D tray/voice | Physical SVG tools, lift/tilt, per-tool popover + persistence (localStorage + settings), pressure pen, textured pencil, translucent highlighter, stroke/pixel eraser; voice bar single accumulating element, AudioContext cleanup, VAD waveform. |
| AI agent | Streaming NDJSON, Bangla answers; write mode `add_element`/`update_element`/`create_page` via zod + server placement; preview Keep/Discard (single undo step) + `DELETE ?runId=` cleanup; `agent_runs` tokens persisted; docs chips/citations; abort/stop; model default Haiku (CloudHike) / `gemini-3.5-flash-lite` fallback (2.5 Flash is closed to new keys). |
| PDF | Upload ≤5 MB → `unpdf` page-aware chunks (1200/200, 300 cap) → `documents`/`document_chunks`; DEFERRED extraction with progress; lexical retrieval over question + last 6 messages, top 6 chunks, ≤6000 chars; answer cites `[file, p.N]` and keeps the doc across follow-ups; DOCX/unsupported → 415 clear message. |
| Browserbase | REST client, context persistence, 600 s session + 2-min idle reaper, live view frame, Take Control/Expand, CAPTCHA/login pause + resume, action tools (open/act/scroll/click/fill/extract), close on finish/abort; without keys: 503 and fetch fallback with **no quota charged**. |
| Scheduler | Dashboard agent chat (NDJSON) + generative schedule form; `/dashboard/schedules` manage page; SP schedule registered to CloudHike Jobs when configured; cron parser (5-field, tz) tested; run-now E2E created a notebook with 7 placed elements and history row; HMAC `x-cloudhike-signature` + CRON_SECRET; idempotent runs; yearly schedule cap fixed. |
| Share/export | Public link token (32-hex) with view/edit ACL; email invites (honest `emailSent:false` + copy link when no mail provider); share page renders all 13 element kinds, `noindex`, shared covers/images load; workspace export PNG/PDF/ZIP with progress + cancel, capture hides editor chrome, zooms at any level. |
| Billing/Connect/Settings | `/pricing` + `/dashboard/billing` with Free $0 / Monthly $5 / Yearly $39.99 (Best Value) from server env; usage meters; Stripe checkout/portal/webhook idempotent, degrade 503 when unconfigured; bKash fallback; upgrade dialog on `NOTEBOOK_LIMIT`/`QUOTA_EXCEEDED`/`AI_PAGE_LIMIT`; CloudHike Connect OAuth-like flow with AES-256-GCM tokens, service matrix + permission notes, BYO quota bypass; settings tabs Profile/Account/Appearance/Notifications/Subscription/CloudHike/Danger zone. |
| Quotas | Server-side atomic `assertAndConsume` (single upsert with `WHERE used+amount<=limit`), notebook 2 free / ∞ Pro, AI actions 5 / 5 000 / 8 000, AI pages 0/20/30, voice 10/120/180 min, browser 10/60/120 min, schedules 0/5/10. |

### 0.3 Still needs external credentials (code paths implemented, degrade cleanly)

1. **Stripe** — `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_YEARLY`; portal + webhook events listed in §8.
2. **Browserbase** — `BROWSERBASE_API_KEY`, `BROWSERBASE_PROJECT_ID` (live view/handoff not exercisable without them).
3. **Fish Audio** — `FISH_API_KEY` for real transcription (route returns clear 503).
4. **CloudHike Connect** — register developer app → `CLOUDHIKE_CLIENT_ID`/`CLOUDHIKE_CLIENT_KEY` + `CLOUDHIKE_CLIENT_SECRET` + `ENCRYPTION_KEY`.
5. **CloudHike Jobs** — `JOBS_API_URL`, `JOBS_API_KEY`, `CRON_SECRET` for provider schedules + signed callbacks.
6. **Google OAuth** — `GOOGLE_CLIENT_ID/SECRET` (buttons hidden until set); callback `${APP_URL}/api/auth/callback/google`.
7. **Email invites/password reset** — `EMAIL_API_URL`+`EMAIL_API_KEY`+`EMAIL_FROM` (or Resend); otherwise copy-link fallback is used honestly.

### 0.4 Remaining engineering polish (not launch blockers)

- Visual screenshot review was performed via headless Chrome DOM/pixel checks (no human eyeball pass); recommend a manual light/dark 360/768/1440 review.
- Browserbase live flow, Stripe redirects/webhooks and Fish transcription require keys to exercise end-to-end.
- Gemini direct is slow at tool loops (≈5–13 s/step); CloudHike gateway/Anthropic is preferred in production.
- Discarded write runs delete their elements but can leave an auto-created empty page (no `pages.agent_run_id` column yet).
- Playwright E2E suite is not set up; unit/route coverage is 134 tests. `pnpm test:e2e` remains a future item.

---

## 1. Executive summary & definition of done

**Product.** A paper-like, Bangla-first notebook where an AI agent writes *inside the page* (never on top of content), reads PDFs, browses the live web, and runs on a schedule. Hybrid UI: English tool names + Bangla guidance.

**What exists.** Working multi-page canvas (pen/pencil/highlighter/eraser, sticky, shapes, text, code, KaTeX, table, link, image), 3D SVG tool tray, Zustand+Immer history, debounced autosave to live Postgres, Better Auth (email + Google-ready), shelf, streaming agent sidebar that can preview notes/diagrams, Browserbase helpers, Fish route, bKash manual billing, share links, client export.

**What shipped since the first draft.** Structured agent writes (`add_element`/`update_element`/`create_page`, placement-only coordinates, preview/Keep/Discard, run-scoped cleanup); PDF ingest (`unpdf`, page-aware chunks) + retrieval/citations + persistent chat history; Browserbase actions + live view + CAPTCHA/login handoff + idle reaper; scheduled runs with notebook/browser tools, CloudHike Jobs registration, HMAC callbacks, run history; Stripe checkout/portal/webhook + entitlements + upgrade dialogs; `/pricing`, `/dashboard/schedules`, CloudHike Connect flow + service matrix + BYO bypass; full settings; share ACL (view/edit) + all-element share page; export PNG/PDF/ZIP with progress; hardened auth/SSRF/quota; Vercel build target. See §0.2 for live evidence. **Still open:** real keys for Stripe/Browserbase/Fish/CloudHike Connect/Jobs, Playwright E2E, a human visual pass, optional `pages.agent_run_id`.

**Reconciliation of the user's 7 phases with this repo:**

| User's phase list | Reality here | Plan |
| --- | --- | --- |
| Vinext, DB, fonts, **R2** | Vinext 1.4.7 + Vite 8; **CloudHike S3 primary**, R2 kept as fallback adapter | §6 P1 |
| **CloudHike Auth** + hybrid dashboard | **Better Auth 1.7** on the same Postgres (ADR-12); Google via env | §6 P2 |
| Smart canvas + 3D dock + autosave | Built, but ~18 correctness bugs (undo/autosave/page-delete/pixel-eraser/…) | §6 P3 |
| Agentic sidebar + diagram sketcher + PDF assistant | Streaming chat works; write tools + PDF pipeline missing | §6 P4 |
| AI cursor + Bangla voice | Routes exist; canvas popover + client VAD missing | §6 P5 |
| Cloud browser + **Cloudflare cron** | Browserbase helpers; **CloudHike Jobs primary**, `/api/cron` HMAC fallback retained | §6 P6 |
| Export/share/bKash/**Cloudflare deploy** | Export/share/bKash exist; **Stripe primary** + optional bKash; deploy **Vercel and/or Workers** | §6 P7 |

**Definition of done (program).**
- [ ] Sign-up (email/Google) auto-inserts `users`; `/dashboard` reachable with no console error.
- [ ] Free 3rd notebook, 6th AI action and any AI page are blocked server-side with `402` → upgrade dialog; same via `curl`.
- [ ] Agent write yields ≥ 3 placed elements + a diagram, zero overlap, one undo step, Keep/Discard, survives reload.
- [ ] 5 MB Bangla PDF extracted once into page-aware chunks; `[p.N]` citations < 6 s p75; follow-ups never re-upload.
- [ ] Browser run shows live preview, pauses for login/CAPTCHA, resumes, closes ≤ 5 s after the answer.
- [ ] Schedule created from the dashboard drawer fires via Jobs (or `/api/cron`), writes through `placement.ts`, appears in history.
- [ ] Stripe test checkout changes plan + entitlements; portal cancel downgrades at period end; webhook replay is a no-op.
- [ ] `/share/[token]` renders **all 13** element kinds; "Editable" grants write to the invited account; custom covers load logged-out.
- [ ] Connect stores an encrypted token, shows the service matrix, bypasses limits, restores them on disconnect.
- [ ] 360 px: no horizontal scroll; zoom/share/save reachable; canvas ≥ 55 % viewport.
- [ ] `typecheck/lint/test` green in CI + Playwright happy path + one recorded agent eval.

**Out of scope v1:** Yjs collaboration, native apps, marketplace, offline-first sync, teams/SSO, automated bKash verification, public API, text-selectable PDF export.

## 2. Verified current state

### 2.1 Stack (from `package.json`)

| Layer | Installed | Notes |
| --- | --- | --- |
| Framework | `vinext ^1.4.7`, `vite ^8.4.1`, `react 19.3.1`, `@vitejs/plugin-rsc`, `nitro` (Vercel target) | Next-compatible imports only; CLI: dev/build/start/typegen/check/lint |
| Language | TypeScript 5.9 strict | `pnpm typecheck` = `tsc --noEmit` |
| Styling | Tailwind v4, `tokens.css` ("Paper & Ink"), Hugeicons 4.4, `next-themes`, `sonner` | `src/styles/tokens.css`, `DESIGN.md` |
| Fonts | `next/font/google`: Inter Tight, Hind Siliguri, Galada, Caveat, JetBrains Mono | Noto Serif Bengali missing (P1) |
| DB | Drizzle 0.45 + `postgres.js` (max 5, `prepare:false`), CloudHike Postgres 16 | `src/db/index.ts`, migrations 0000+0001 |
| Auth | Better Auth 1.7.29 (+ `jose` dead stack) | `src/lib/auth.ts` |
| Storage | `@aws-sdk/client-s3` + presigner; S3 primary, R2 fallback | `src/lib/storage.ts`, `/api/assets/[id]` |
| AI | `ai ^7.0.188` + openai-compatible/anthropic/google/openai SDKs | `src/lib/ai/provider.ts` |
| Billing/PDF | `stripe ^23.2.0`, `unpdf ^2.2.3` | wired: `lib/billing/*`, `lib/documents/*`, Stripe routes, document routes |
| Canvas/state | `zustand 5`, `immer 11`, `perfect-freehand`, `katex 0.19`, `react-resizable-panels 4.27` | v4 panel sizes are **pixels** (G-AG1) |
| Export | `html-to-image`, `jspdf 4`, `jszip` | client-only |

### 2.2 Verification (run for this doc)

| Command | Result |
| --- | --- |
| `pnpm typecheck` / `pnpm lint` | ✅ exit 0 / exit 0 |
| `pnpm test` | ✅ **134 passed / 22 files** after implementation |
| `pnpm build` / `pnpm build:vercel` | ✅ both pass; Vercel output `.vercel/output` |
| `pnpm test:e2e` | ❌ script + `@playwright/test` do not exist (AGENTS.md references both) |
| Live DB probe | 23 tables · 1 user · 1 notebook · 2 migrations · 0001 columns present |
| Inventory | 20 route handlers, 9 pages, 11 493 lines under `src/` |

### 2.3 Doc drift (close in P8)

| Doc | Claim | Reality |
| --- | --- | --- |
| `README.md` | "No application code yet" | ~11.5 k lines of app code |
| `README.md`, `docs/STATUS.md` | 17 templates | **16** in `PAGE_TEMPLATES`, 5 categories |
| `docs/01` | paid AI actions 300/400 | `quotas.ts` now 5 000/8 000 fair use |
| `docs/02` | worker on CloudHike, two roles | worker is a stub; one process (`APP_ROLE=all`) |
| `docs/07` | `AUTH_URL`/`AUTH_PUBLISHABLE_KEY` required | Better Auth; unused → `/api/health` "auth" check is false |
| `AGENTS.md` | `pnpm test:e2e` | command does not exist |

### 2.4 Live infrastructure (presence scan of `.env`; values never printed)

| Service | Keys | Status |
| --- | --- | --- |
| Postgres | `DATABASE_URL`, `DIRECT_URL` | ✅ live, migrated |
| Better Auth | `AUTH_SECRET`, `BETTER_AUTH_*` | ✅ set |
| Cron fallback | `CRON_SECRET` | ✅ set (fails closed) |
| bKash manual | `BKASH_ENABLED`, `NEXT_PUBLIC_PRO_*_BDT` | ✅ set (৳ copy) |
| Direct AI | `GOOGLE_GENERATIVE_AI_API_KEY` | ✅ set |
| Google OAuth | `GOOGLE_CLIENT_ID/SECRET` | ❌ empty |
| S3, AI gateway, Jobs, Browserbase, Fish, Stripe, Connect | `S3_*`, `AI_BASE_URL`, `JOBS_*`, `BROWSERBASE_*`, `FISH_*`, `STRIPE_*`, `CLOUDHIKE_*` | ❌ absent |
| Admin | `ADMIN_EMAILS` | ❌ empty |

**Consequence:** auth + canvas are end-to-end testable today; AI quality, uploads, browser, voice, schedules, billing, Connect are **unproven against real providers**. Phase 1 of the plan is "provision credentials", not "write code".

### 2.5 Implemented / partial / missing

| Area | Status | Evidence |
| --- | --- | --- |
| Email/password auth, sessions, sign-out | ✅ | `components/auth/auth-form.tsx`, `lib/auth.ts` |
| Google sign-in | 🟡 code path, no credentials | `authClient.signIn.social` |
| Auto-insert `users` row (role/plan) | ✅ Better Auth `additionalFields` | `lib/auth.ts` |
| Dead JWT stack removal | ❌ | `lib/auth/{jwt,session,guards}.ts` unused |
| Shelf: header, greeting, search, categories, usage pill | ✅ | `dashboard-client.tsx` |
| Create dialog: 16 covers, upload, 16 templates, scrollable | ✅ | `create-notebook-modal.tsx`, `template-preview.tsx` |
| Colored-template crash | ⚠️ unknown pattern → empty tinted box | `template-preview.tsx` |
| Workspace: header, rail, dock, canvas | ✅ | `notebook-workspace.tsx`, `canvas-stage.tsx` (911 lines) |
| Page thumbnails | 🟡 static boxes with counts | `page-sidebar.tsx` |
| Undo/redo, copy/paste, autosave | 🟡 correct on happy path, ⚠️ 4 bug classes | `store/use-notebook-doc.ts` |
| Insert blocks | 🟡 read-only samples | `canvas-stage.tsx` |
| Upload image/file | 🟡 images only, `kind:"cover"`, no `notebookId` | `api/upload/route.ts` |
| Agent chat streaming + suggestions + selection | ✅ | `ai-agent-drawer.tsx`, `/api/agent` |
| Agent write tools | 🟡 previews only, no element tools | `/api/agent` |
| PDF extraction/retrieval | ❌ base64 attached once | `/api/agent` |
| Browser live session + viewer | 🟡 tool never drives the browser | `lib/browser/browserbase.ts` |
| Schedules CRUD + run-now + cron | 🟡 no tools/browser, ignores `nextRunAt` | `api/schedules`, `api/cron` |
| CloudHike Jobs | ❌ | no code |
| Dashboard tabs + agent drawer | 🟡 drawer is a static form | `dashboard-agent-drawer.tsx` |
| `/dashboard/schedules`, `/pricing` | ❌ | absent |
| Share link + invites | 🟡 invites never grant access, "Editable" unenforced, 4/13 kinds rendered | `api/.../share`, `share/[token]` |
| Export PDF/ZIP/PNG | 🟡 zoomed capture incl. handles, no progress | `export-share-modal.tsx` |
| AI cursor | 🟡 route only, popover only in `ai_cursor` mode | `api/ai/cursor`, canvas |
| Voice | 🟡 mic torn down by effect deps, no VAD/waveform | `voice-recorder-bar.tsx` |
| Settings | 🟡 3 fields, client-only, unguarded, no prefill | `dashboard/settings/page.tsx` |
| Stripe / upgrade dialogs | 🟡 libs landing (`lib/billing/*`), no routes/UI yet | absent `api/billing`, `api/webhooks/stripe` |
| bKash manual + admin | ✅ | `bkash-payment-modal.tsx`, `admin/payments` |
| CloudHike Connect | 🟡 libs landing (`lib/connect/*`), no UI/routes | `connections` table unused |
| Notifications, What's New, audit, usage events | ❌ | never written |
| Worker | ❌ 5-line stub | `src/worker/index.ts` |
| CI | ✅ install→typecheck→lint→test→build | `.github/workflows/ci.yml` |

### 2.6 Routes (20 handlers / 9 pages)

| Route | Methods | Auth | Status |
| --- | --- | --- | --- |
| `/api/auth/[...all]` | * | public | ✅ |
| `/api/notebooks` | GET, POST | user | ✅ quota check non-atomic |
| `/api/notebooks/[id]` | GET, PATCH, DELETE | owner | ✅ no S3 cleanup |
| `/api/notebooks/[id]/pages` | POST, PATCH, DELETE | owner | ⚠️ delete breaks client autosave |
| `/api/notebooks/[id]/elements` | GET, PATCH | owner | 🟡 max 100/batch, last-write-wins |
| `/api/notebooks/[id]/duplicate`, `/share` | POST / GET+POST | owner | ✅ / 🟡 ACL unused |
| `/api/agent` | POST (NDJSON) | user + quota | 🟡 default Gemini, 5 turns, no element tools |
| `/api/ai/cursor` | POST | user + quota | 🟡 text only |
| `/api/browser/session` | POST, DELETE | user | 🟡 close not user-scoped |
| `/api/schedules` | GET/POST/PATCH/DELETE | user | 🟡 yearly cap hardcoded monthly |
| `/api/cron` | POST | `CRON_SECRET` | 🟡 ignores `nextRunAt` |
| `/api/upload` | POST | user | 🟡 images only, dev data-URL fallback |
| `/api/assets/[id]` | GET | owner | ✅ |
| `/api/links/preview` | POST | user | ⚠️ SSRF |
| `/api/voice/transcribe` | POST | user + quota | 🟡 non-atomic |
| `/api/settings` | PATCH | user | 🟡 3 fields |
| `/api/payments/bkash`, `/api/admin/payments` | GET+POST / GET+PATCH | user / admin | ✅ |
| `/api/health` | GET | public | ⚠️ wrong auth env |
| Pages | `/`, `/login`, `/register`, `/dashboard`, `/dashboard/{billing,settings}`, `/notebook/[id]`, `/share/[token]`, `/admin/payments` | — | settings+billing+admin are client-only, unguarded |

## 3. Non-negotiable rules & conventions

**Ten rules (`AGENTS.md`).** (1) Ownership on every query via `getNotebookOrThrow`/`getPageOrThrow`. (2) Zod at every boundary, no `as` on external data. (3) No overlap: all agent/voice/cursor/scheduler writes go through `src/lib/notebooks/placement.ts`; models never emit page coordinates. (4) One undo step per agent run. (5) Quotas server-side via `assertAndConsume` before any AI/upload/browser/voice/schedule work. (6) Secrets stay server-side; `NEXT_PUBLIC_*` only for `APP_URL`, price copy, bKash number. (7) No heavy dependency without an ADR + bundle check. (8) Bangla-first: English labels + Bangla helpers, `lang="bn"`, line-height ≥ 1.7. (9) Next-compatible imports only. (10) Web/worker share code; worker-only imports dynamic and guarded by `APP_ROLE`.

| Concern | Rule |
| --- | --- |
| Files / components / hooks | `kebab-case.tsx`, `PascalCase`, `use-*.ts` |
| Server modules | `import "server-only";` when touching DB/secrets |
| Rendering | Server components first; `"use client"` only at interactive leaves |
| State | One Zustand store per domain; pure actions |
| Errors | `AppError {code,status,messageBn,messageEn}` → `{ error:{code,message} }` |
| Dates / IDs / logs | UTC store + `Asia/Dhaka` render (`Intl.DateTimeFormat("bn-BD")`); `crypto.randomUUID()`; `lib/log.ts`, no `console.log` |
| Design | Tokens only (no hard-coded hex — canvas ink is a known violation, G-W12); Hugeicons 20 px; reduced-motion respected; focus + accessible name on everything |

**PR done:** one phase item · typecheck/lint/test green · tests for risky logic · docs updated · light+dark 360 px+desktop screenshots · no new secrets · rollback note. **Agent-run tasks:** implement only the current item, file notes for the rest, run the deterministic evals when prompts/tools change, fetch external docs instead of guessing.

## 4. Architecture

### 4.1 Target diagram

```
 Browser (React 19 / Vinext client): shelf · workspace · canvas · agent · billing · settings · share
        │ HTTPS / NDJSON-stream / proxied asset GET
 ┌──────▼──────────────────────────────────────────────────────────────┐
 │ WEB — vinext (Vercel Node 22, or Workers)  APP_ROLE=web             │
 │ SSR · route handlers · Better Auth sessions · CRUD · autosave       │
 │ quotas · shares · Stripe · Connect · export · signs worker run JWT  │
 └───┬───────────┬────────────┬───────────┬───────────────┬────────────┘
     │           │            │           │               │
 CloudHike   CloudHike    CloudHike   Stripe         WORKER (Node container)
 Postgres    S3 (private) AI gateway  webhooks       APP_ROLE=worker
 (Drizzle)                (OpenAI-                   agent stream + tools
                           compatible)               PDF extract (unpdf)
     ▲                                                 browser orchestration
     │ writes elements/runs                            scheduled executor
     │                        Browserbase (REST+CDP, contexts) ◄──┘
     │                        Fish Audio (ASR)          ◄──┘
     └──── CloudHike Jobs (cron → HMAC webhook) · fallback /api/cron (CRON_SECRET)
```

**Today** the diagram collapses to one process: `APP_ROLE=all`, agent work inline in the web route, worker stub, no Jobs. Each phase moves one box from "drawn" to "deployed".

### 4.2 Request flows

```
SIGN-IN      POST /api/auth/sign-in/{email,social} → better-auth drizzleAdapter → users/accounts/sessions
             → Set-Cookie (HttpOnly, Secure, SameSite=Lax, 30 d) → /dashboard | /login?next=…
AUTOSAVE     mutation → Immer draft → dirtyUpserts/dirtyDeletes
             1.5 s idle | 25 ops | visibilitychange → PATCH /api/notebooks/:id/elements
             { pageId, upserts[], deletes[] } → deletes first, upserts in one pass, pages.version+1
             → { savedAt, version } → clearDirtyForPage() → "Saved"
AGENT RUN    POST /api/agent { notebookId, pageId, mode, messages[], documentId?, selection? }
             → requireUser → assertAndConsume → ownership → page summary (+chunks)
             → streamText(model: haiku chat | sonnet write; stopWhen: stepCountIs(3|8))
             → NDJSON: text | tool_result | preview | needs_user | error | done(runId)
             → client: markdown→elements → placement → outlined preview → Keep(1 undo) | Discard
PDF Q&A      POST /api/upload (≤5 MB pdf) → assets(kind:pdf)+documents(extracting) → unpdf per page
             → chunks (6–8 lines, pageFrom/pageTo) → status ready|needs_ocr|failed → summary cached
             → /api/agent { documentId } → lexical top-6 chunks + last 6 turns → answer with [p.N]
BROWSER      POST /api/browser/session {action:start,goal} → ensure context → POST /v1/sessions
             (context persist, timeout 120) → browser_sessions row → liveViewUrl → CDP actions (≤12 turns)
             → login/CAPTCHA → status awaiting_user + needs_user frame → Take Control → resume
             → finally close (REQUEST_RELEASE) → status closed
SCHEDULED    Jobs cron (Asia/Dhaka) → POST /api/jobs/run-task → verify HMAC + idempotency
             → task_runs(running) → executeScheduledTask → agent with tools (+browser)
             → new notebook or target page via placement → success + summary
SHARE/EXPORT POST /api/notebooks/:id/share {sharePermission, inviteEmail?, inviteRole?}
             → shareToken + notebook_shares → /share/[token] renders all kinds (ACL-aware)
             → export is client-side: html-to-image @2x per page → jsPDF/JSZip + progress
STRIPE       POST /api/webhooks/stripe (raw) → constructEvent → dedupe event.id → subscriptions
             → recomputeEntitlements → users.plan/planExpiresAt → 200 fast
CONNECT      /api/connect/start → signed state cookie → CloudHike authorize → /api/connect/callback
             → token exchange → AES-256-GCM → connections + service scan → limits bypassed
```

### 4.3 Module map

```
src/app/            page.tsx (landing) · (auth)/login|register · dashboard/{page,billing,settings} ·
                    dashboard/schedules ⬜ · pricing ⬜ · notebook/[id] · share/[token] ·
                    admin/payments · api/** (20 handlers + ⬜ billing/connect/documents/jobs/internal)
src/components/     auth/auth-form · dashboard/{shelf,cards,create-dialog,template-preview,agent-drawer}
                    workspace/{header,sidebar,canvas,dock,ai-drawer,voice,export-share} ·
                    ai/cloud-browser-viewer · billing/* · common/theme-toggle · providers/*
src/db/             schema.ts (23 tables) · index.ts (lazy postgres singleton) · migrations/0000,0001
src/lib/            auth.ts+auth-client.ts · auth/{jwt,session,guards,cloudhike} ❌ dead ·
                    env.ts (zod contract) · quotas.ts (PLAN_LIMITS + assertPlanAllows + assertAndConsume ✅) ·
                    billing/plan.ts (no Stripe) · storage.ts (S3/R2/presign) ·
                    ai/{provider,context,budgets ⬜} · ai/prompts/notebook-agent · ai/tools/ ⬜ ·
                    notebooks/{access,elements,placement,element-factory,templates,geometry} ·
                    browser/browserbase · pdf/ ⬜ · connect/ ⬜ · cron/run-scheduled ·
                    i18n/strings · log, errors, api-response
src/store/          use-notebook-doc.ts (doc, history, dirty tracking, previews)
src/worker/         index.ts ❌ stub → P4/P6
src/styles/         tokens.css (Paper & Ink)
```

### 4.4 Web/worker split

| Concern | Web | Worker |
| --- | --- | --- |
| SSR, auth, CRUD, autosave, quotas, billing, shares, Connect | ✅ | — |
| Chat (< 45 s, no browser) | ✅ inline today | optional |
| Write runs, PDF extraction, browser, scheduled runs | proxy | ✅ |
| Secrets | `AUTH_SECRET`, `STRIPE_*`, `CLOUDHIKE_*`, `ENCRYPTION_KEY` | `JOBS_TASK_SECRET`, `BROWSERBASE_*`, `FISH_API_KEY`, `AGENT_SIGNING_KEY` |
| Bundles | never import `unpdf`/CDP libs | dynamic imports allowed |

Until the worker is real, browser/PDF/schedule work runs in the web process with a 60 s budget and a visible "beta" label. Worker promotion is a deliverable, not an assumption.

## 5. Data model

### 5.1 The 23 tables

| # | Table | Purpose | Status |
| --- | --- | --- | --- |
| 1–4 | `users`, `sessions`, `accounts`, `verifications` | identity, sessions, OAuth/password, tokens | ✅ used |
| 5 | `notebooks` | shelf item, cover, share token/permission | ✅ used |
| 6 | `pages` | order, template, `version` | ✅ used |
| 7 | `page_elements` | elements (content+style jsonb), `createdBy`, `agentRunId` | ✅ used |
| 8 | `assets` | S3 metadata (cover/image/pdf/audio/export) | 🟡 only cover written |
| 9–10 | `documents`, `document_chunks` | PDF status/summary; page-aware chunks | ⬜ **use in P4** |
| 11–13 | `agent_threads`, `agent_messages`, `agent_runs` | chat history; runs with model/tokens/cost/status | ⬜ **use in P4/P6** |
| 14 | `notebook_shares` | email ACL, role, accepted_by | 🟡 written, unused |
| 15 | `browser_sessions` | Browserbase lifecycle | ✅ used |
| 16–17 | `scheduled_tasks`, `task_runs` | cron/timezone/flags; history + idempotency | ✅ used |
| 18 | `subscriptions` | Stripe mirror | ⬜ **use in P7** |
| 19–20 | `usage_events`, `usage_counters` | append-only meter; atomic period counters | 🟡 counters only |
| 21 | `connections` | Connect encrypted tokens + service matrix | ⬜ **use in P7** |
| 22 | `audit_logs` | billing/Connect/share/security actions | ⬜ **use in P7/P8** |
| 23 | `bkash_payments` | manual bKash submissions | ✅ used |
| +1 | `webhook_events` | ⬜ proposed: Stripe/Jobs event dedupe | new |

**Decision on the "unused tables" audit:** keep and use all nine (`documents`, `document_chunks`, `agent_threads`, `agent_messages`, `agent_runs`, `connections`, `usage_events`, `audit_logs`, `subscriptions`) — each has a named consumer in §6. Remove **no** tables; the only deletions are code-level (dead JWT stack, CloudHike Auth keys, duplicate scheduler buttons). Empty tables cost nothing; dropping and re-adding them would force destructive migrations for zero benefit.

### 5.2 Migrations applied (verified live)

| Migration | Contents |
| --- | --- |
| `0000_youthful_skin.sql` | 23 tables, indexes, FKs |
| `0001_kind_scarlet_spider.sql` | `assets.original_name`, `connections.account_email`, `notebook_shares.accepted_by_user_id`+`updated_at`, `scheduled_tasks.last_status`+`last_error` |
| `users.settings` jsonb (no migration) | `notifications`, `toolSettings`, `whatsNewSeenAt` |

### 5.3 Proposed migrations

| # | Change | Why |
| --- | --- | --- |
| 0002 | `pages.thumbnail_key`, `pages.thumbnail_version` | real thumbnails without re-render |
| 0003 | `notebook_shares.user_id` (indexed), `.status` (`pending·accepted·revoked`) | ACL by account, invite lifecycle |
| 0004 | `notebooks.last_share_at`, `.export_count` | share/export telemetry + abuse caps |
| 0005 | `documents.ocr_pages jsonb`, `documents.checksum` | OCR cache, duplicate-upload detection |
| 0006 | `agent_runs.mode_meta jsonb` + thread index | per-mode budgets, thread listing |
| 0007 | `webhook_events(id, provider, event_id unique, payload, processed_at)` | idempotent Stripe/Jobs handling |
| 0008 | `subscriptions.grace_until`, `.provider_event_id` | 3-day `past_due` grace + reconciliation |

### 5.4 Migration policy

Never edit an applied migration (0000/0001 are live). `pnpm db:generate` → review SQL → commit snapshot + journal → `pnpm db:migrate` dev → prod only via §14.6. `db:push` is local prototyping only. Every change names a consumer here, adds an index if queried per-user, and ships a rollback note. JSONB only with a zod schema at the boundary.

## 6. Complete A–Z plan — 8 phases

One senior engineer + AI agents, 30–35 h/week. Each phase ends demoable + green gate.

### Phase 1 · Foundation (Vinext, DB, fonts, storage) — Week 1

**Objective.** Real environment, schema and storage — not simulated.
**Existing.** Vinext/Vite/Tailwind v4/tokens; 23-table schema + 2 live migrations; S3/R2 adapter; fonts; CI; `.env.example`.

1. Fill env: `S3_*`, `AI_BASE_URL`/`AI_API_KEY`, `GOOGLE_*`, `ENCRYPTION_KEY`, `AGENT_SIGNING_KEY`; `pnpm db:migrate`; verify `/api/health`.
2. `src/app/api/health/route.ts`: check `AUTH_SECRET` (not `AUTH_URL`), add `connect`/`stripe`, real `SELECT 1`, `latencyMs`.
3. `src/app/layout.tsx`: add Noto Serif Bengali; theme-color meta.
4. `src/lib/env.ts`: require `ENCRYPTION_KEY` when Connect enabled, `CRON_SECRET` when Jobs absent; boot model-ID check (`GET {AI_BASE_URL}/models`, 10 min cache).
5. `src/lib/storage.ts`: post-upload size/mime verification, `deleteObjects(keys[])`, `HEAD` existence check.
6. `.env.example`: add `CLOUDHIKE_CLIENT_KEY/CONNECT_URL/TOKEN_URL/MCP_URL`, `STRIPE_PORTAL_RETURN_URL`, `MAX_UPLOAD_MB`, `MAX_IMAGE_MB`, `NEXT_PUBLIC_PLAN_CURRENCY`.
7. `.github/workflows/ci.yml`: add `vinext check` compatibility step + pnpm store cache.

**Acceptance.** [ ] fresh clone + env → `/`, `/login`, `/api/health` 200 · [ ] health `auth:true` without `AUTH_URL` · [ ] migrate empty DB → 23 tables · [ ] `pnpm build` bootable (`pnpm start` 200) · [ ] 1 MB PNG upload renders via `/api/assets/<id>`.
**Risks.** AI needs a paid CloudHike project; S3 CORS origin typos; `next/font/google` offline (fallback: self-host subsets).

### Phase 2 · Auth + hybrid Notebook Shelf — Weeks 1–2

**Objective.** Account lifecycle + the shelf everything hangs from.
**Existing.** `auth-form.tsx` (email/password/Google, Bangla errors, 8-char min); `ADMIN_EMAILS` role hook; shelf with header/greeting/search/categories/usage pill; create dialog; card menu.

1. `components/auth/auth-form.tsx`: zod per field (email, ≥8, confirm-match), inline errors + `aria-describedby`, `?next=` round-trip, Google disabled with tooltip when unconfigured (server prop).
2. `lib/auth.ts`: `requireAdmin` on `/admin/*`; cascade delete test; session revoke on password change.
3. **Delete dead stack**: `lib/auth/{jwt,session,guards}.ts` + `lib/auth/__tests__/jwt.test.ts` and imports (G-DB11); delete `auth/cloudhike.ts` unless reused by Connect.
4. `app/dashboard/page.tsx`: pass `getUsageSummary(userId)` so the shelf never hardcodes limits.
5. `dashboard-client.tsx`: one header row — logo, search, Create Notebook, Connect status chip, avatar menu (Settings / Pricing & Billing / What's New / Sign Out); remove the **duplicate** "AI Scheduler" button (G-DB1).
6. Add `components/dashboard/whats-new-dialog.tsx` (static changelog + `whatsNewSeenAt`).
7. `create-notebook-modal.tsx` + `template-preview.tsx`: safe fallback for unknown `pattern`/`paperTint` (fix white-screen), independently scrollable sections, sticky footer, accessible option names.
8. Greeting: name-aware hybrid copy, `Asia/Dhaka` time of day, zero-notebook empty state.
9. `DELETE /api/notebooks/[id]`: collect asset keys → delete rows → async S3 delete + `audit_logs`.

**Acceptance.** [ ] Bangla field errors, no console errors · [ ] Google returns to `?next=` when configured · [ ] sign-up auto-creates `users` row (role from `ADMIN_EMAILS`, `plan:"free"`) · [ ] `/dashboard` + `/admin/payments` server-guarded · [ ] all 16 covers/templates render, none blank · [ ] free 3rd notebook → 402 with Bangla copy (upgrade dialog arrives in P7) · [ ] 360 px no overflow.
**Risks.** Better Auth schema drift; Google redirect URIs per origin; `AUTH_SECRET` rotation logs everyone out.

### Phase 3 · Smart canvas, 3D dock, autosave — Weeks 2–4

**Objective.** Paper feel, made trustworthy: draw, edit, undo, reload, never lose work.
**Existing.** `canvas-stage.tsx` (Canvas2D + DOM layers), `floating-drawing-dock.tsx` (5 SVG tools, lift/tilt, per-tool popover), store history + dirty tracking, 1.5 s autosave, page CRUD.

1. **G-W1** `store/use-notebook-doc.ts:334`: replace `structuredClone(state.elementsByPage)` (Immer draft → throws) with `clonePlain()`; regression tests for pixel-eraser commit, checklist toggle, voice append.
2. **G-W2** undo/redo dirty tracking: keep a per-page server baseline; after undo diff to derive upserts/deletes; `clearDirtyForPage` also clears stale deletes.
3. **G-W3** page delete: drop `dirtyUpserts`/`dirtyDeletes` for the page, abort in-flight flush, renumber locally before the API call, guard flush against unknown pages.
4. **G-W4** batch limit: raise zod cap to 500 with server-side chunked transactions (200/transaction) or client split; test 150-element paste.
5. **G-W5** hand/Space pan: new `hand` tool, `H`, Space-held temp pan, `panOffset` in `toPageCoords`, never steal Space from inputs.
6. **G-W6** editable text/sticky: dbl-click → contentEditable/textarea, commit on blur/Esc with history snapshot, IME composition guard, `lang="bn"` + 1.7 line-height.
7. **G-W7** pointer capture on every drag path (move/resize/rotate/marquee) + `pointerup`/`pointercancel` release; `touch-action:none` on the stage.
8. **G-W8** rewrite `api/upload/route.ts`: accept png/jpeg/webp/pdf/common files; `MAX_IMAGE_MB=8`/`MAX_UPLOAD_MB=5`; `kind` + optional `notebookId`; correct `assets.kind`, `original_name`, dimensions; **fail closed** in prod without storage; dev data-URL fallback only.
9. **G-W9** image resize handles with aspect lock; file card download via `/api/assets/<id>?download=1` (`Content-Disposition`).
10. **G-W10** make insert blocks editable: table cells + rows, code language/copy, equation re-render, list items, link URL — all inside `ElementContentSchema`.
11. **G-W13** real thumbnails: render 112×158 offscreen on save, cache in IndexedDB keyed by `page.version`; keep static box while loading.
12. **G-W12** dark-mode ink: read `--ink` from CSS vars instead of `#1B1712` in `canvas-stage.tsx`; invert text/sticky defaults; dark screenshot in PR.
13. **G-W14** mobile: rail as overlay drawer < 640 px; zoom/share/save in an accessible overflow menu; canvas ≥ 55 % viewport.
14. Zoom 25–400 % (currently 0.5–2.0) + fit-width/fit-page + reset on notebook change.

**Acceptance.** [ ] 60 fps @ 2 000 strokes · [ ] pressure/texture/multiply/eraser modes correct · [ ] undo → autosave → reload restores exact undone state · [ ] delete page then keep drawing, no 404 loop · [ ] 150-element paste works · [ ] `H`/Space pan and all shortcuts, none firing in inputs · [ ] 8 MB JPEG placed + resized; 5 MB PDF → file card · [ ] text/sticky editable with Bangla IME · [ ] thumbnails match content · [ ] dark mode ink visible · [ ] 360 px canvas ≥ 55 %.
**Risks.** canvas perf (no per-point React state, commit on pointerup, DPR ≤ 2), Immer draft leaks, IndexedDB private-mode fallback.

### Phase 4 · Agentic sidebar, diagram sketcher, PDF assistant — Weeks 4–7

**Objective.** The agent stops suggesting and starts writing — safely, traceably, PDF-grounded.
**Existing.** NDJSON streaming `/api/agent`, page summary + suggestions, mode toggle, Keep/Discard, `markdownToElements` + placement, `documents` tables, `unpdf` installed but unused.

1. **G-AG2** routing: chat `AI_MODEL_FAST` (`anthropic/claude-haiku-4.5`), write `AI_MODEL_AGENT` (`anthropic/claude-sonnet-4.5`); delete the `provider:"google"` request default in `/api/agent` + `/api/ai/cursor` (server decision, optional Settings override).
2. **G-AG9** budgets in `src/lib/ai/budgets.ts`: `AGENT_MAX_TURNS = { chat:3, write:8, browser:12 }`; 30-min wall clock; per-run cost ceiling. (A parallel `src/lib/ai/budget.ts` landed with `chat:4` — align it to 3 or amend this line in the same PR, per the keep-alive rule.)
3. Tools in `src/lib/ai/tools/*.ts` (zod + ownership): `add_element({type,content,style?,afterElementId?})` via placement, ≤12/call · `update_element({id,patch})` · `create_page({template})` (client **must** honour it, G-AG6) · `add_notes`/`draw_diagram` refactored onto them · `browse_web` → P6 runner. Absent by design: delete/rename, raw coordinates, quota bypass, shell.
4. **G-AG7** previews: `runId`-scoped replace (no accumulation), cleared on close/new run/error; `Keep` = one `commitPreview()` transaction + `consumeAiPages(userId, distinctPages)`; functional store setters to kill the stale closure.
5. Placement defence: server-side assertion in write tools rejects boxes intersecting placed siblings.
6. Persistence: `agent_threads`/`agent_messages` per drawer session; `agent_runs` start/finish (model, tokens, cost, toolCalls, pagesWritten, status); `GET /api/agent/threads`.
7. PDF ingest: `/api/upload` pdf → `assets(kind:pdf)` + `documents(extracting)`; `src/lib/pdf/extract.ts` with `unpdf` per page → chunks (6–8 lines, `pageFrom/pageTo`) → `ready|needs_ocr|failed`, `pageCount`, `textChars`, `language`; haiku summary cached.
8. Retrieval `src/lib/pdf/retrieve.ts`: BM25-lite over chunks (overlap, phrase, page proximity) top-6 + last 6 turns; `[p.N]` citations; no vector DB in v1.
9. Attachment UX: document chip with pages/status; attachment persists via `documentId` (not one-shot base64, G-AG5); 5 MB cap with Bangla pre-upload message.
10. **G-AG1** drawer sizing: v4 panel sizes are **pixels** — `Panel defaultSize={68} minSize={40}` = 40 px, AI panel `22–55` px. Use `defaultSize="32%" minSize="28%" maxSize="55%"` in `notebook-workspace.tsx`.
11. Abort: Stop button → `AbortController` → server aborts stream, `agent_runs.status='aborted'`, no charge after abort (charge only if ≥1 token emitted).
12. **G-AG10** validate `pageId` ownership in `/api/agent` via `getPageOrThrow`.

**Acceptance.** [ ] Bangla prompt → ≥3 elements + diagram, no overlap, one undo · [ ] Keep = 1 undo, Discard byte-identical · [ ] unit test proves Haiku chat / Sonnet write · [ ] 20-page PDF extracted <10 s, answered <6 s, cited, follow-up no re-upload · [ ] 6 MB rejected, 5 MB accepted · [ ] drawer resizes 28–55 % · [ ] Stop aborts <1 s · [ ] `create_page` opens a real page.
**Risks.** write-run cost (8 turns, 12 elements, 6 k context), scanned PDFs (empty text layer → `needs_ocr`), page-bottom overflow (auto page-break).

### Phase 5 · AI Cursor + Bangla voice — Weeks 7–8

**Objective.** Explain anything selected; dictate without sending silence.
**Existing.** `/api/ai/cursor` (2–4 sentences), `voice-recorder-bar.tsx` + Fish route + quota.

1. **G-W11** cursor popover: selection → floating toolbar (`Explain`, `Ask AI`) for any selection when AI Cursor is on, anchored above the selection, keyboard accessible (Enter/Esc), hidden while drawing.
2. Explain: selection → compact summary (text/sticky text; stroke → PNG + "handwriting"; image/PDF → asset + alt) → `/api/ai/cursor` → sticky placed via `findStickyPlacementNextTo()`, one undo, "AI" badge.
3. Ask AI: open drawer with `aiAttachedContext` + focus composer, never auto-send.
4. **G-W15** VAD: Web Audio RMS + silence gate (no new dep first); silence never hits the route; segments at 1.5 s silence, max 30 s/chunk.
5. **G-W15** fix mic teardown: effect deps currently include `elementsByPage` (restarts the stream on every edit) — move to a ref-driven controller with deps `[open]`, `AudioContext` in a ref and `close()` on stop/unmount, revoke object URLs.
6. Insert: append to the active text element at caret else `addElementsBatch` via placement; one history snapshot per utterance; `lang="bn"`.
7. Waveform (`AnalyserNode`), Pause/Resume/Stop, timer, "processing", minutes meter; `transcribe-2-pro` default, realtime labelled beta.
8. Quota: `assertAndConsume("voice_note",{amount:durationSec})` before Fish; `usage_events(kind:"voice_minute")`.

**Acceptance.** [ ] handwriting → Explain → adjacent sticky ≤120 words, one undo · [ ] image/PDF card Explain works · [ ] Ask AI attaches selection · [ ] 5 s pauses send nothing; transcript ≤2 s after a pause · [ ] editing canvas mid-recording never restarts mic; stop releases mic · [ ] Free 10 min enforced server-side.
**Risks.** iOS `MediaRecorder` codec (webm → mp4 fallback), mic re-prompt if context recreated, VAD sensitivity (expose in tray popover).

### Phase 6 · Cloud browser + scheduled agent — Weeks 8–10

**Objective.** Real research with a real browser and real scheduling, with human handoff.
**Existing.** `browserbase.ts` (context/session/live URL/close), `/api/browser/session`, viewer, `/api/schedules`, `/api/cron` (fail-closed), `run-scheduled.ts` (one `generateText`), static dashboard drawer, tabs.

1. Lifecycle (§10): context persist, `timeout:120`, region `ap-southeast-1`, `browser_sessions` row + `lastActivityAt` heartbeat, close in `finally`, idle reaper at 2 min.
2. **G-AG3** real browser actions: replace `fetch`+regex with REST+CDP runner — navigate/scroll/click/fill/submit/extract; no Stagehand in v1 (document as option).
3. **G-AG4** handoff: detect login/CAPTCHA (DOM, 401/403 loop) → `awaiting_user` + `needs_user` frame + live URL → Take Control (iframe interactive) + Expand → "I'm done" → resume; 3-min pause timeout.
4. Preview UX: screenshot refresh 2 s while running, iframe for interaction, close on final answer.
5. Jobs: `POST /api/jobs/run-task` with bearer `JOBS_TASK_SECRET` + `x-cloudhike-signature` HMAC (`t.rawBody`, ≤300 s skew) + `x-cloudhike-run-id` → unique `task_runs.idempotencyKey`; create/update/delete provider schedules on CRUD.
6. **G-DB5** `/api/cron` fallback: select due tasks only (`status='active' AND next_run_at<=now`), ≤10/invocation, recompute `nextRunAt` in `Asia/Dhaka`, keep `CRON_SECRET`.
7. **G-DB6** scheduler gains tools: `run-scheduled.ts` uses the same agent stack (tools, budgets, placement, `agent_runs`), supports `browserEnabled`, records summary, sets `last_status`/`last_error`.
8. **G-DB1** dashboard drawer: chat that can create notebooks and propose a schedule as a **generative-UI card** (title, prompt, cron, Asia/Dhaka, target notebook, browser) with Confirm → `POST /api/schedules`; follow-ups keep context.
9. **G-DB7** `src/app/dashboard/schedules/page.tsx`: table (title, humanised cron, next run, last status), pause/resume, run-now, delete, history.
10. **G-DB3** per-plan caps from the real plan (`free 0`, `monthly 5`, `yearly 10`); Free sees an upgrade card, not a broken form.
11. Worker promotion: `src/worker/index.ts` as a Node server exposing `/api/jobs/run-task`, `/api/internal/agent/stream`, `/api/browser/:runId/resume`, `/api/health`; dynamic imports; deploy as CloudHike Hosted App.

**Acceptance.** [ ] 3+ sourced Bangla summary with live preview · [ ] login wall → awaiting_user → Take Control → resume → answer · [ ] close ≤5 s; abandoned reaped at 2 min · [ ] second run already logged in (context) · [ ] "প্রতিদিন সকাল ৮টা" creates a provider schedule; run-now creates a notebook + history row · [ ] paused task silent; resume restores next run · [ ] duplicate webhook ignored · [ ] Free blocked by direct API · [ ] drawer creates notebook + schedule by chat.
**Risks.** `keepAlive` is plan-gated (fallback single-request, no cross-request pause), live-view expiry ~1 h, Free Jobs timeout ≤300 s, browser cost (12 turns, 90 s).

### Phase 7 · Export, share, billing, Connect, deployment — Weeks 10–12

**Objective.** Money, sharing, BYO backend, production URL.
**Existing.** Client export, share token + invites + read-only page, bKash + admin, 3-field settings, `subscriptions`/`connections`/`usage_events`/`audit_logs` unused.

1. **G-W16** export correctness: capture a clean clone (selection cleared, zoom 1, dock/panel hidden, transforms neutralised) at 2×; progress dialog + cancel; release canvases; ZIP `page-001.png`; notebook PDF = one jsPDF, `addImage`/page.
2. ACL: `notebook_shares.user_id` filled on email match; `getNotebookForUser` returns `{notebook, role}`; Editable grants a signed-in invitee write on every mutating route; view link cannot mutate.
3. **G-W17** share parity: extract `components/workspace/element-renderer.tsx` covering **13** kinds (stroke canvas included) used by workspace and `/share/[token]`.
4. **G-DB12** `GET /api/share/[token]/cover`: token-scoped, no session; reject data-URL covers at creation.
5. Stripe (§8): `lib/billing/{stripe,entitlements}.ts`, `POST /api/billing/checkout|portal`, `GET /api/billing/status`, `POST /api/webhooks/stripe`, `subscriptions` mirror, reconciliation job, 3-day grace.
6. `src/app/pricing/page.tsx`: Free $0 / Monthly $5 / Yearly $39.99 "Best Value", USD headline + ৳ secondary, FAQ, `UpgradeDialog`.
7. **G-DB2** repair `dashboard/billing/page.tsx`: drop ৳149/৳999 + "unlimited/২০ AI/day/১৫ মিনিট" copy; render §8.1 from `src/lib/plans.ts` + `getPlanPricing()`.
8. `components/billing/upgrade-dialog.tsx` with `reason` (`notebooks|ai|ai_pages|schedule|voice|browser|export`) → checkout CTA + Connect secondary CTA.
9. **G-DB9** settings rebuild: server guard + prefill; Profile, Account (delete/export), Appearance, Notifications (`users.settings.notifications`), Subscription & Billing, Connect; expand the zod schema.
10. Connect (§9): `lib/connect/*`, `/api/connect/{start,callback,disconnect,status}`, header chip, benefits dialog, service matrix.
11. bKash stays behind `BKASH_ENABLED` with BDT derived from USD; never two competing plan grids.
12. `usage_events` written on every consume (`source: platform|byo`).
13. Deploy per §14 (Vercel primary; Workers experiment).

**Acceptance.** [ ] export 2× with progress, no handles/dock/zoom offset · [ ] share link renders 13 kinds logged out + custom cover · [ ] invited user gets the granted role; Read Only 403 on writes · [ ] Stripe $5 test → monthly entitlements; portal cancel → period-end downgrade · [ ] webhook replay no-op; missed webhook recovers · [ ] each limit opens the right dialog · [ ] billing page numbers equal §8.1 · [ ] settings prefills/saves 6 sections, guarded · [ ] Connect round-trip + matrix + unlock/restore · [ ] prod serves everything, health green.
**Risks.** Stripe BD eligibility (bKash/MoR fallback, `PaymentProvider` abstraction), Workers lacks Node TCP (Hyperdrive or Vercel-first), export OOM >100 pages (chunk/release).

### Phase 8 · Hardening & launch — Weeks 12–14

**Gap register (close or waive in writing).**

| ID | Gap | Fix | Test |
| --- | --- | --- | --- |
| G-W1 | `structuredClone` on Immer draft throws | store | unit ×3 |
| G-W2 | undo/redo corrupts dirty tracking | store + workspace | unit |
| G-W3 | page delete breaks autosave permanently | store + flush guard | e2e |
| G-W4 | >100 element batch fails | elements route + client | unit 150 |
| G-W5 | hand/Space pan missing | canvas | e2e keyboard |
| G-W6 | text/sticky not editable after creation | canvas | e2e IME |
| G-W7 | pointer capture incomplete | canvas | manual |
| G-W8 | upload rejects non-images; fails/degrades without S3; `kind` always cover; `notebookId` unset | upload + storage | route |
| G-W9 | no image resize; file card not downloadable | canvas + assets | e2e |
| G-W10 | insert blocks read-only samples | canvas | e2e |
| G-W11 | cursor popover only in `ai_cursor` mode | canvas/header | e2e |
| G-W12 | dark-mode canvas ink invisible | canvas + tokens | visual |
| G-W13 | thumbnails are static boxes | sidebar + IDB | visual |
| G-W14 | mobile hides zoom/share/save; rail eats canvas | workspace | 360 px |
| G-W15 | voice deps tear down mic, append throws, AudioContext leaks | recorder | manual |
| G-W16 | export captures zoomed node + handles | export modal | visual |
| G-W17 | invites never grant access; Editable unenforced; 4/13 kinds | share route/page | route+e2e |
| G-W18 | SSRF in link preview | `safe-fetch` | unit |
| G-AG1 | panel min/max are pixels → 40–55 px sliver | workspace | visual |
| G-AG2 | default model Gemini, not Haiku | provider/route | unit |
| G-AG3 | `browse_web` = fetch+regex; closes before preview | browser runner | integration |
| G-AG4 | CAPTCHA never navigates / no handoff | runner | integration |
| G-AG5 | no PDF extraction; raw base64; attachment dropped | pdf pipeline | eval |
| G-AG6 | no `add_element`/`update_element`; `create_page` ignored | tools + drawer | eval |
| G-AG7 | stale preview closure; previews accumulate | drawer | unit |
| G-AG8 | quotas non-atomic; no abort; no `agent_runs` | route + quotas | concurrency |
| G-AG9 | `maxTurns` fixed 5 | budgets | unit |
| G-AG10 | `pageId` unowned; browser delete not user-scoped | route/browserbase | route |
| G-AG11 | SSRF in browse/link fetch | `safe-fetch` | unit |
| G-DB1 | duplicate AI Scheduler button; static drawer | dashboard | visual |
| G-DB2 | ৳149/৳999 + "unlimited" copy | billing page | snapshot |
| G-DB3 | yearly cap hardcoded monthly; free `maxSchedules 0` but UI offers | schedules | route |
| G-DB4 | no upgrade dialog; AI-page quota unused | dialog + agent | e2e |
| G-DB5 | cron ignores due time | cron | unit |
| G-DB6 | scheduler has no tools/browser | run-scheduled | eval |
| G-DB7 | no `/dashboard/schedules` | new page | e2e |
| G-DB8 | no Connect UI/routes | connect | e2e |
| G-DB9 | settings minimal/unguarded/no prefill | settings | route |
| G-DB10 | Stripe absent | billing | stripe test |
| G-DB11 | dead JWT stack; weak zod/Google errors | auth | lint |
| G-DB12 | share cover needs auth | cover route | e2e |
| G-DB13 | health uses wrong auth env | health | unit |
| G-DB14 | README/STATUS stale | docs | review |
| G-DB15 | unused tables — decide | schema consumers | review |
| G-DB16 | `KIND_FOR_ACTION` says `browser→ai_chat`, `ACTION_KIND` says `browser_sec` | quotas | unit |

**Hardening.** `src/lib/rate-limit.ts` (Redis or LRU; 20 AI/min, 10 uploads/min, 5 browser starts/min, 30 autosaves/min) · `safe-fetch.ts` (HTTPS-only, DNS allowlist, block private/loopback/link-local, 3 s, 2 MB, redirect re-check) · CSP + security headers in the vinext pipeline (`frames: *.browserbase.com`, `frame-ancestors 'none'`, `Permissions-Policy: microphone=(self)`) · audit logs for billing/Connect/share/admin · load test 50 autosaves + 10 agent runs + 5 browser sessions · backup/restore drill · Sentry + PostHog + 2 alerts · cost review · docs refresh.

**Acceptance.** [ ] every gap row has a PR or dated waiver · [ ] `gitleaks` + `pnpm audit --prod` clean · [ ] CSP blocks an injected inline script · [ ] 50-concurrent autosave = zero loss, p95 < 400 ms · [ ] restore drill documented.

## 7. Feature specs (all 15 prompts)

Global: ownership on every query, zod at boundaries, `assertAndConsume`, `AppError`, Bangla from `i18n/strings.ts`, Hugeicons 20 px.

1. **Auth (P2).** UI `/login`,`/register` split layout, Bangla helpers, `?next=`. API Better Auth `/api/auth/[...all]` + `GET /api/auth/me`. DB users/sessions/accounts/verifications. Edge: duplicate email, wrong password, unverified (allow + banner), Google unconfigured, account delete cascade. Done: HttpOnly cookie, admin role, guarded app.
2. **Shelf (P2).** Header (logo/search/create/Connect/avatar menu), greeting, usage pill, category chips, placeholder create card, 1–4 col grid. API `GET/POST /api/notebooks`. Edge: empty, 100+ (paginate 60), Bangla search, long titles, archived hidden. Done: 360 px no overflow, skeleton, one primary CTA.
3. **Create dialog (P2/P3).** Three scrollable sections (name/category, 16 covers + upload, 16 templates in 5 groups with live previews), sticky footer. API create (quota), upload (`kind:"cover"`, ≤2 MB), duplicate, delete. Edge: unknown template → `lined`, tint crash, upload failure → preset, duplicate deep-copies pages+elements. Done: create → `/notebook/:id`, no blank templates.
4. **Workspace (P3).** Header L (back, rail toggle, inline title) / C (Select V, Hand H, AI Cursor, Text T, Sticky N, Shapes S, Image, File, Insert +, Voice) / R (zoom, fit, Save status, Add page, Share/Export, AI Agent). Rail with real thumbnails + page 3-dot menu. Edge: empty notebook, 60 pages, offline retry, unsaved navigation, 360 px. Done: all controls reachable at 360 px.
5. **Toolbar/persistence (P3).** 1.5 s debounce, 25-op flush, visibility flush, retry/backoff, Saving/Saved/Error, conflict reload prompt. Tools + shortcuts as §4; media upload/place/resize/download; Insert menu editable. API elements PATCH chunked, upload, SSRF-safe preview. Done: byte-identical reload, 50-step undo, cross-page paste.
6. **3D tray (P3).** SVG pen/pencil/highlighter/eraser/lasso, lift/tilt (reduced-motion off), popover (swatches, custom, thickness, highlighter opacity), per-tool memory in `users.settings.toolSettings`, dock reposition. Shortcuts `P B H E L Esc`. Done: settings persist, dark + 360 px OK, no motion under reduced-motion.
7. **AI sidebar (P4).** Right panel 28–55 %, model badge, **Reply in chat / Write to notebook**, summary + 4 chips, tool cards, composer (attach PDF, send, stop), `Add to notebook`, selection popover (Add selection / Add as sticky / Ask follow-up), Keep/Discard bar. `POST /api/agent` request `{notebookId,pageId,threadId?,mode,messages[],documentId?,selection?,provider?}`; frames `text|tool_result|preview|needs_user|error|done(runId)`. Models haiku/sonnet, turns 3/8. Done: §6 P4 acceptance.
8. **Browserbase (P6).** See §10. Real actions, live preview + Take Control/Expand, pause/resume, contexts, close, 2-min reaper, 12 turns / 90 s.
9. **Scheduled agent (P6).** Tabs + schedules page + generative-UI card + history. APIs `/api/schedules` CRUD, `/api/jobs/run-task` (HMAC), `/api/cron` (due-only). Edge: duplicate delivery, provider down, quota at run time, timezone, Free blocked. Done: §6 P6 list.
10. **Share/export (P7).** Share dialog (permission, copy URL, email invite, invite list); export dialog (current/all/notebook × PNG/PDF, progress, cancel). APIs share GET/POST, share cover. Edge: logged-out, revoked/expired token, existing account invite, duplicate invite upsert, export excludes previews/dock. Done: 13 kinds, ACL enforced.
11. **CloudHike Connect (P7).** See §9.
12. **Settings/pricing/Stripe (P7).** See §8.
13. **Voice (P5).** Header mic → floating bar: VAD, waveform, Pause/Resume/Stop, timer, insert at caret via placement, quota seconds, 2-pro default.
14. **AI Cursor (P5).** Selection popover Explain/Ask. `POST /api/ai/cursor {notebookId,pageId,selectedSummary,elementIds[],mode:"explain"}` → `{explanation, suggestedPlacement}` (server computes via `findStickyPlacementNextTo`). Haiku, ≤120 words. Works for handwriting/text/drawings/diagrams/images/PDF cards. Done: popover for ≥1 selection in any tool; adjacent sticky; one undo.
15. **Delivery/deploy (P1–P8).** §6 + §8 + §14; reconciliation table in §1.

## 8. Plans, limits & Stripe

### 8.1 Matrix (must equal `src/lib/quotas.ts` and the pricing page)

| Limit | Free | Monthly $5 | Yearly $39.99 |
| --- | --- | --- | --- |
| Notebooks | 2 | ∞ | ∞ |
| AI actions / month | 5 | 5 000 fair use | 8 000 fair use |
| AI pages / month | 0 | 20 | 30 |
| Voice | 10 min | 120 min | 180 min |
| Browser | 10 min | 60 min | 120 min |
| Scheduled tasks | 0 | 5 | 10 |
| Storage | 100 MB | 5 GB | 10 GB |
| ZIP / notebook PDF export | ⬜ upgrade | ✅ | ✅ |
| Connect (BYO) | unlocks | unlocks | unlocks |

> `docs/01` still lists 300/400 AI actions and "unlimited" copy; `quotas.ts` is newer and authoritative. Pricing renders from `plans.ts`, never literals.

### 8.2 Quota actions

| Action | Kind | Amount | Caller |
| --- | --- | --- | --- |
| `create_notebook` | count | 1 | `POST /api/notebooks` |
| `ai_chat` / `pdf_analyze` | `ai_chat` | 1/run | `/api/agent` |
| `ai_page` | `ai_page` | distinct pages written | after Keep / scheduled write |
| `browser` | `browser_sec` | wall-clock seconds | session start/close |
| `voice_note` | `voice_sec` | audio seconds | `/api/voice/transcribe` |
| `schedule` | count | 1 | `POST /api/schedules` |
| `upload` | size | bytes | `/api/upload` |

Atomicity: single `INSERT … ON CONFLICT DO UPDATE … WHERE used + amount <= limit RETURNING used`; zero rows = over limit. Fix G-DB16 (`browser` must consume `browser_sec` only).

### 8.3 Tables

`subscriptions` (Stripe mirror) · `users.plan`+`planExpiresAt` (entitlement read path) · `usage_counters` (atomic) · `usage_events` (append-only audit, `source: platform·byo`) · `audit_logs` · `webhook_events` (new, dedupe).

### 8.4 Stripe

| Endpoint | Body | Response |
| --- | --- | --- |
| `POST /api/billing/checkout` | `{ plan: "monthly" · "yearly" }` | `{ url }` |
| `POST /api/billing/portal` | `{}` | `{ url }` |
| `GET /api/billing/status` | — | `{ plan, status, renewsAt, cancelAtPeriodEnd, limits }` |
| `POST /api/webhooks/stripe` (raw) | Stripe event | `{ received: true }` |

Checkout `mode:"subscription"`, reuse customer by email, `success_url=/dashboard/billing?checkout=success`, `cancel_url=/pricing?canceled=1`, `client_reference_id`/`metadata.userId`. Events: `checkout.session.completed`, `customer.subscription.created|updated|deleted`, `invoice.paid`, `invoice.payment_failed`, `trial_will_end`; idempotent by `event.id`. Reconcile nightly. `past_due` keeps access 3 days. Webhook failure → 500 so Stripe retries.

### 8.5 Upgrade triggers

`NOTEBOOK_LIMIT` (3rd notebook) · `QUOTA_EXCEEDED` (6th AI action / fair use) · `AI_PAGE_LIMIT` (0/20/30) · `SCHEDULE_LIMIT` · `VOICE_QUOTA_EXCEEDED` · `BROWSER_QUOTA_EXCEEDED` · `EXPORT_GATED` (ZIP/notebook PDF on Free). Each maps to copy + checkout CTA + Connect secondary CTA.

### 8.6 BYO unlock

`connections.status='active'` **and** required services ready → plan limits bypassed, `usage_events.source='byo'`; platform safety limits remain (20 req/min, 50 MB/file, 30 min/run, 1 concurrent browser, 2-min idle). Disconnect restores limits within one request (no cache > 60 s).

## 9. CloudHike Connect

**Scope (honest v1):** link the user's CloudHike workspace, verify services, **route AI calls to their key**, unlock platform limits. Notebook rows, auth and files stay in the platform DB/storage (ADR-11). Never claim "your data never touches our servers"; self-host is the post-v1 answer.

```
1 GET /api/connect/start → state (32B) + signed HttpOnly cookie (10 min) → 302 CLOUDHIKE_CONNECT_URL
   ?client_id&redirect_uri&state&scope=projects:read,env:read
2 user approves → GET /api/connect/callback?code&state → verify state+expiry
3 POST CLOUDHIKE_TOKEN_URL {code,redirect_uri,client_id,client_secret} → {access_token,api_url,mcp_url}
4 AES-256-GCM(ENCRYPTION_KEY) → connections row → GET /v1/projects/{id}/env → detect services
5 services jsonb {postgres,storage,ai,jobs}: ready|missing|error + checkedAt → 302 settings?connected=1
6 GET /api/connect/status → matrix · POST /api/connect/disconnect → revoked + limits restored
```

**Crypto** (`lib/connect/tokens.ts`): `iv:tag:ciphertext` base64; decrypt throws `CONNECT_TOKEN_INVALID` on tamper; refuse to start without `ENCRYPTION_KEY` (503, never plaintext).

**Service matrix UI:** Postgres / Storage / AI / Jobs / Browserbase / Fish Audio with status + "checked Nm ago" + action. Browserbase and Fish are user-owned external accounts — copy says "needs a key from browserbase.com / fish.audio"; revoking Connect never revokes them.

**Benefits dialog:** no platform AI/page limits, own job budget and storage bill, one-click, revocable — with the honest data-plane footnote.

**Tables:** `connections` (`access_token_enc`, `ai_key_enc`, `project_id`, `services`, `status`, `last_checked_at`, `account_email`).

**Edge:** state mismatch/replay, expired code, user denies, project deleted upstream, token revoked upstream, Connect while paid (limits bypassed, billing unchanged). **Done:** round-trip dev+prod; token never logged/returned (grep test); disconnect restores Free limits; matrix reflects a missing service.

## 10. Browserbase

| Step | Call | Notes |
| --- | --- | --- |
| Context | `POST /v1/contexts {projectId}` | cached in `users.settings.browserContextId`; session `persist:true` keeps logins |
| Start | `POST /v1/sessions {projectId, region, timeout:120, browserSettings:{context:{id,persist:true}}}` | store `providerSessionId`, `liveUrl`, `contextId` |
| Live view | `GET /v1/sessions/{id}/debug` | `debuggerFullscreenUrl` (fallback `debuggerUrl`) |
| Drive | CDP `connectUrl` (REST screenshot for watch-only) | navigate/scroll/click/fill/submit/extract |
| Pause | status `awaiting_user` + `needs_user` frame | iframe interactive |
| Resume | `POST /api/browser/session {action:"resume"}` | same session |
| Close | `POST /v1/sessions/{id} {status:"REQUEST_RELEASE"}` in `finally` | `closed`, `closedAt` |

**Agent API vs CDP.** v1 = REST + CDP directly (deterministic, no extra model spend). Stagehand is documented as optional (needs a `generate` callback — no `baseURL`); never ship two stacks.

**Preview UX.** Generative-UI card: live iframe (`sandbox="allow-same-origin allow-scripts"`, clipboard allow), `pointer-events:none` while driving, **Take Control** removes it, **Expand** dialog 80 vw/vh, status chip, read-only URL bar, close; 2 s screenshot refresh; iframe refresh past ~50 min.

**Pause signals:** `captcha|verify you are human|sign in to continue`, 401/403 loop, redirect loop → stop loop, `awaiting_user`, 3-min timeout → close + honest message.

**Idle reaper:** `lastActivityAt` per action; Jobs every 5 min (or `/api/cron`) closes `running|awaiting_user` older than 2 min; boot marks orphans `error`. **Ownership:** `closeBrowserbaseSession(userId, sessionId)` filters by user (G-AG10). **Cost:** 1 session/run, 12 turns, 90 s, 2 s screenshots, `ap-southeast-1`, close on finish, 1 concurrent/user, plan minutes.

## 11. PDF pipeline

| Step | Implementation | Failure |
| --- | --- | --- |
| Validate | client+server: `application/pdf`, ≤5 MB, ≤200 pages | Bangla pre-upload message |
| Store | `assets(kind:pdf, original_name, page_count)` + `documents(extracting)` | orphan cleaned by retry |
| Extract | `unpdf` `extractText({mergePages:false})`, 10 s/page | `failed` + `error` |
| OCR detect | <20 chars on ≥30 % pages → `needs_ocr`; vision OCR first 10 (`AI_MODEL_VISION`) | honest scanned-PDF copy |
| Chunk | 6–8 lines / ≈900 chars, `ord`, `pageFrom/pageTo`, `tokenCount` | partial chunks kept |
| Summarise | once, haiku, 120 words → `documents.summary` | nil ok |
| Retrieve | BM25-lite (overlap, phrase, page proximity) top-6 + last 6 turns | no chunks → re-upload prompt |
| Answer | haiku Q&A, sonnet write-notes; `[p.N]` citations | empty context → refusal |
| Dedupe | `documents.checksum` (sha256) per user | — |

**API:** `POST /api/upload` (pdf) → `{documentId, assetId, status}` · `GET /api/documents?notebookId=` · `GET /api/documents/[id]/pages?from=&to=` · `POST /api/documents/[id]/retry`. **UX:** attachment chip (name, pages, status), "reading…", citation chips opening a page preview, 5 MB inline cap, drag-drop. **Budget:** 20-page Bangla text PDF ready <10 s; question p75 <6 s; no re-extraction.

## 12. Security & cost

| Threat | Control |
| --- | --- |
| IDOR | `getNotebookOrThrow`/`getPageOrThrow`/`getNotebookForUser` everywhere; ACL-aware share reads |
| SSRF | `safe-fetch.ts`: HTTPS, DNS allowlist, block private/loopback/link-local, 3 s, 2 MB, redirect re-check |
| Prompt injection | untrusted-content framing, tool allowlist, no destructive tools, injection eval |
| Quota abuse | server `assertAndConsume`, atomic SQL, rate limits, browser concurrency 1 |
| Secret leakage | `server-only`, no `NEXT_PUBLIC` secrets, redacted logs, `ENCRYPTION_KEY` mandatory for Connect |
| Session theft | HttpOnly/Secure/SameSite=Lax, 30-day expiry, revoke on password change |
| Share leak | 16-char token, revocable, permission-gated, `Referrer-Policy: no-referrer`, noindex |
| Webhook forgery | Stripe signature on raw body; Jobs HMAC + 300 s skew + idempotency |
| XSS in shares | render text only, CSP `script-src 'self'` |
| Cost blow-up | budgets, maxTurns, 5 MB caps, browser/voice minutes, per-run ceiling, alerts |
| Data loss | autosave retry, version checks, daily snapshots, restore drill |

**CSP:** `default-src 'self'; img-src 'self' data: blob: https:; connect-src 'self' https://api.browserbase.com https://api.fish.audio; frame-src https://*.browserbase.com; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'` + `nosniff`, `strict-origin-when-cross-origin`, `Permissions-Policy: microphone=(self), camera=()`.

**Rate limits:** AI 20/min + 2 concurrent · uploads 10/min · browser 5/min + 1 concurrent · autosave 30/min/notebook · share 20/min. **Audit actions:** `billing.checkout|plan_changed|portal_opened`, `connect.linked|revoked`, `share.granted|revoked`, `admin.bkash_approved|rejected`, `export.completed` (>20 pages), `auth.admin_granted`.

## 13. Env var matrix

| Key(s) | Req | Used by | If missing |
| --- | --- | --- | --- |
| `NODE_ENV`, `APP_ROLE` | ✅ | all | defaults dev/all |
| `APP_URL`, `NEXT_PUBLIC_APP_URL` | ✅ prod | Better Auth baseURL, links, CORS, Connect redirect | auth redirects break |
| `AUTH_SECRET` | ✅ prod | Better Auth | prod boot error |
| `DATABASE_URL` (+`DIRECT_URL`) | ✅ | all DB / migrations | 500 everywhere |
| `ENCRYPTION_KEY` | ✅ if Connect | AES-256-GCM | Connect 503 |
| `AGENT_SIGNING_KEY` | ✅ worker | web→worker JWT | inline agent only |
| `ADMIN_EMAILS` | opt | role bootstrap | no admins |
| `GOOGLE_CLIENT_ID/SECRET` | opt | Google sign-in | button disabled + tooltip |
| `S3_ENDPOINT/REGION/BUCKET/ACCESS_KEY_ID/SECRET_ACCESS_KEY` | ✅ prod | uploads, assets | upload 503 |
| `R2_*`, `NEXT_PUBLIC_R2_PUBLIC_URL` | opt | fallback storage | S3 used |
| `AI_BASE_URL`, `AI_API_KEY` | ✅ prod | gateway | direct keys or 503 |
| `AI_MODEL_FAST/AGENT` | ✅ | haiku chat / sonnet write | env defaults |
| `AI_MODEL_CHEAP/VISION`, `FALLBACK_AI_MODEL` | opt | summaries/vision/fallback | fast model |
| `GOOGLE_GENERATIVE_AI_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` | opt | dev fallback | gateway only |
| `JOBS_API_URL/KEY`, `JOBS_TASK_SECRET` | ✅ P6 | Jobs | `/api/cron` fallback |
| `CRON_SECRET` | ✅ if no Jobs | `/api/cron` | endpoint 401 (fail closed) |
| `BROWSERBASE_API_KEY/PROJECT_ID/REGION` | ✅ P6 | browser | 503 "browser unavailable" |
| `FISH_API_KEY`, `FISH_ASR_MODEL` | ✅ P5 | voice | 503 "voice unavailable" |
| `STRIPE_SECRET_KEY/WEBHOOK_SECRET/PRICE_MONTHLY/PRICE_YEARLY` | ✅ P7 | billing | "coming soon", no checkout |
| `CLOUDHIKE_CLIENT_ID` or `_KEY`, `_SECRET`, `CONNECT_URL`, `TOKEN_URL`, `API_URL` | ✅ P7 | Connect | Connect hidden |
| `REDIS_URL` | opt | rate limits/locks | in-memory limiter |
| `SENTRY_DSN`, `POSTHOG_KEY/HOST` | opt | observability | silent |
| `RESEND_API_KEY`, `EMAIL_FROM` | opt | invites/receipts | copy-link only |
| `BKASH_ENABLED`, `NEXT_PUBLIC_BKASH_NUMBER` | opt | bKash | hidden |
| `PLAN_MONTHLY_USD`, `PLAN_YEARLY_USD`, `NEXT_PUBLIC_PRO_*_BDT` | ✅ | pricing copy | $5/$39.99 defaults |
| `MAX_UPLOAD_MB`, `MAX_IMAGE_MB` | opt | limits | 5 / 8 |

## 14. Deployment runbooks

**Local.**
```bash
pnpm install && cp .env.example .env      # DATABASE_URL, AUTH_SECRET, ENCRYPTION_KEY, AI_*, S3_*, GOOGLE_*
pnpm db:migrate && pnpm typecheck && pnpm lint && pnpm test
pnpm dev                                  # vinext :3000; pnpm dev:worker once the worker exists
```

**GitHub.** `gh repo create pl-agentic-notebook --private --source=. --push`; protect `main` with CI (typecheck, lint, test, build); `gitleaks protect --staged` hook.

**Vercel (primary).** Import repo, preset Next.js (vinext emits Next-compatible output), Node 22 · env from §13 with `APP_ROLE=web`, `NEXT_PUBLIC_APP_URL=https://<prod>` **no trailing slash**, `APP_URL` same · `vercel --prod` → check `/api/health` · Stripe webhook `https://<prod>/api/webhooks/stripe` · Google origin + `https://<prod>/api/auth/callback/google` · Connect redirect `https://<prod>/api/connect/callback` · migrate with prod `DATABASE_URL`. Hobby's ~60 s function cap → keep the 45 s inline guard until the worker ships.

**Cloudflare Workers (experiment).** `pnpm add -D @cloudflare/vite-plugin wrangler`; `npx wrangler login`; add `wrangler.jsonc` (`nodejs_compat`, compatibility_date, observability); `npx @vinext/cloudflare deploy` (the CLI-advertised command); secrets via `wrangler secret put`. **Blocker:** Workers has no Node TCP sockets — `postgres.js` must become an HTTP/Hyperdrive driver first. **Tradeoff:** edge latency + cheap static vs a Node-shaped data layer (TCP Postgres, `@aws-sdk`, long agent runs). Recommendation: Vercel for v1 web; Workers only after the DB driver abstraction. Never run two prod targets at launch.

**CloudHike worker + services.** Postgres, Storage bucket, AI key, Jobs schedules, Hosted App (Docker, `APP_ROLE=worker`, Small 512 MB → Medium for OCR, Always on), health `/api/health`, `Dockerfile` = `pnpm build && node dist/worker.js`, port `PORT`. Repeat for prod; migrations, no seed.

**Prod migration.**
```bash
DATABASE_URL=<prod> DIRECT_URL=<prod> pnpm db:migrate
psql "$DATABASE_URL" -c "select count(*) from information_schema.tables where table_schema='public'"   # ≥23
```
Forward-only; rollback = new migration (never edit applied files); snapshot before every prod migration.

**Smoke (prod, fresh account).** sign-up → dashboard → create → draw → reload → export · agent write → Keep → undo → reload · 2 MB PDF → question → citation → follow-up · browser → preview → takeover → close · schedule 5 min out → history · Stripe test checkout → badge → portal cancel → downgrade · share in incognito (all kinds, custom cover) · 360 px screenshot · `/api/health` all true.

**Rollback.** Web → promote previous Vercel deployment · Worker → previous image tag · Migration → forward-fix, snapshot restore only for data loss · Stripe → revert price IDs/portal (existing subs unaffected) · Prompt/tool → revert commit (`agent_runs.model` records the version that ran).

## 15. Testing strategy

**Unit (vitest, no network, <10 s).** `quotas` (limit-1/limit/limit+1 concurrency, plan fallback, BYO, browser kind) · `placement` (overlap, overflow→new page, sticky next-to, Bangla line height) · `element-factory` (headings/lists/tables/code/equations/checklist) · `pdf/extract` (chunk/page boundaries, OCR threshold, fixtures) · share ACL matrix · `connect/tokens` (round-trip, tamper, missing key) · `billing/entitlements` (active/past_due/canceled) · store history (undo→autosave diff, page delete, 150-element paste). Gate: ≥60 tests, no flake.

**Route authorization (table-driven).** Anonymous → 401 · user A on user B's notebook → 404 · shared view link write → 403 · admin route as user → 403.

**Playwright (add dependency + `test:e2e`).** sign-up → create (custom cover) → workspace · draw pen/sticky/text → reload · undo/redo → autosave → page delete → keep drawing · image upload + resize + reload; PDF → file card · agent write → preview → Keep → single undo · share link incognito read-only · export download event · 360 px no overflow · keyboard-only path (tab order, focus, Esc).

**Agent evals (nightly, budget-capped).** Bangla diagram (≥3 elements, no overlap, Bangla ratio) · PDF Q&A (cites, no hallucinated pages) · browser (≥3 real sources, closes) · scheduler (notebook with placed elements) · explain (≤120 words, adjacent sticky) · injection (page text cannot trigger tools). Latest pass/fail recorded in `docs/STATUS.md`.

## 16. Timeline & launch checklist

| Phase | Weeks | Depends on | Demo |
| --- | --- | --- | --- |
| P1 Foundation | 1 | — | prod URL + auth + health; DB migrated |
| P2 Auth + shelf | 1–2 | P1 | sign up → shelf → create → workspace |
| P3 Canvas/dock/autosave | 2–4 | P2 | draw → reload → delete page → keep drawing |
| P4 Agent + PDF | 4–7 | P3 | Bangla note + diagram; PDF Q&A with citations |
| P5 Cursor + voice | 7–8 | P4 | explain a selection; dictate a paragraph |
| P6 Browser + schedules | 8–10 | P4 | live research with takeover; scheduled notebook |
| P7 Billing + Connect + deploy | 10–12 | P2, P4 | Stripe test upgrade; pricing; launch candidate |
| P8 Hardening | 12–14 | all | gap register closed; load + security pass |

≈13–15 weeks solo + agents (~10 with a second workstream). Critical path P3 → P4 → P6; never start P4 before autosave + placement are trustworthy.

**Launch checklist.** [ ] all P0 acceptance boxes ticked · [ ] typecheck/lint/test + Playwright + one eval green · [ ] prod env complete, health all true, no secret in git · [ ] migrations applied + snapshot · [ ] Stripe live keys + webhook verified (bKash optional path tested) · [ ] Browserbase/Fish keys with spend caps; Google prod origins · [ ] share/export/360 px/dark smoke on prod · [ ] Sentry + PostHog receiving, 2 alerts · [ ] rollback notes, support email, status page · [ ] `docs/STATUS.md` + this status line updated.

## 17. Risk register

| # | Risk | L | I | Mitigation | Trigger |
| --- | --- | --- | --- | --- | --- |
| 1 | Vinext blocks a Next feature | M | H | Next-compatible imports, `vinext check` in CI, Next 16 escape hatch | unsupported import |
| 2 | Stripe unavailable for BD | H | H | `PaymentProvider`, bKash manual, merchant-of-record | payout blocked |
| 3 | Browser sessions die / cost spikes | H | H | worker + keepAlive budget, single-request fallback, reaper | >$0.15/run |
| 4 | Bangla OCR on scanned PDFs | H | M | text-layer check, vision OCR 10 pages, honest copy | `needs_ocr` >30 % |
| 5 | Canvas perf low-end Android | M | H | DPR 2, stroke batching, no per-point state | frame >16 ms p95 |
| 6 | CloudHike limits (AI Pro, 2 projects) | M | M | dev/prod split, R2/Neon adapters | quota 402 |
| 7 | AI cost per free user | M | H | 5 actions, haiku default, no browser on free | >$0.12/MAU |
| 8 | Prompt injection from web/PDF | M | H | untrusted framing, tool allowlist, eval | injection eval fails |
| 9 | Scope creep | H | M | out-of-scope list, phase gates | new request |
| 10 | Bus factor | M | M | this doc, IaC, restore drill | absence |
| 11 | Bangla font rendering differs | M | L | self-host subsets, Safari/iOS test, image export | glyph mismatch |
| 12 | Better Auth breaking change | L | H | pin 1.7.x | upgrade fails |
| 13 | Vercel 60 s inline agent limit | M | M | worker move, 45 s guard | timeouts |
| 14 | Workers DB driver mismatch | H | M | defer Workers until abstraction | deploy fails |
| 15 | Autosave data loss | M | H | atomic dirty tracking, version checks, tests | user report |

## 18. Open decisions (user input needed)

| # | Decision | Options | Default if silent |
| --- | --- | --- | --- |
| 1 | Primary web host | **Vercel** vs Cloudflare Workers | Vercel |
| 2 | Stripe entity | BD vs foreign vs merchant-of-record | test mode + bKash |
| 3 | Google OAuth | now vs post-launch | now (needs keys) |
| 4 | Browserbase plan | Startup (keepAlive) vs single-request tier | single-request until cost review |
| 5 | Fish realtime | file ASR only vs WS relay | file ASR v1 |
| 6 | Pricing currency for BD | USD only vs USD + ৳ secondary | USD + ৳ secondary |
| 7 | bKash amounts | ৳ equivalent of $5/$39.99 vs legacy ৳599/৳4999 | compute at fixed rate |
| 8 | Fair-use AI actions | 5 000/8 000 (code) vs 300/400 (old doc) | follow `quotas.ts` |
| 9 | Connect depth | AI-key routing only vs storage/jobs routing | AI only |
| 10 | Stagehand | optional path vs defer | defer (REST+CDP) |
| 11 | Worker host | CloudHike Hosted App vs Cloudflare Container | CloudHike |
| 12 | Analytics | PostHog at launch vs later | at launch |
| 13 | Seed data | demo notebook vs empty | empty + templates |
| 14 | Admin bKash flow | keep vs retire after Stripe | keep behind flag |

## Prompt-to-phase mapping

| # | Prompt | Phase | Primary files | Spec |
| --- | --- | --- | --- | --- |
| 1 | Auth email/password + Google, users row, secure sessions | P2, P8 | `components/auth/auth-form.tsx`, `lib/auth.ts`, `db/schema.ts` | §7.1 |
| 2 | Shelf layout (header, greeting, search, grid) | P2 | `dashboard-client.tsx`, `dashboard/page.tsx` | §7.2 |
| 3 | Create dialog (16 covers, templates, scroll, card menu, crash) | P2, P3 | `create-notebook-modal.tsx`, `template-preview.tsx`, `templates.ts` | §7.3 |
| 4 | Workspace layout (header, rail, rendering, dock) | P3 | `notebook-workspace.tsx`, `workspace-header.tsx`, `page-sidebar.tsx` | §7.4 |
| 5 | Toolbar, autosave, inserts, previews, zoom, dark mode | P3, P8 | `canvas-stage.tsx`, `store/use-notebook-doc.ts`, `api/.../elements` | §7.5 |
| 6 | 3D pencil-case tray | P3 | `floating-drawing-dock.tsx`, `canvas-stage.tsx` | §7.6 |
| 7 | AI sidebar, summary, write mode, PDF assistant | P4 | `ai-agent-drawer.tsx`, `api/agent`, `lib/ai/**`, `lib/pdf/**` | §7.7 |
| 8 | Browserbase agent, preview, takeover | P6 | `lib/browser/browserbase.ts`, `cloud-browser-viewer.tsx`, `api/browser/session` | §10 |
| 9 | Scheduled agent, Jobs, drawer, schedules page | P6 | `api/schedules`, `cron/run-scheduled.ts`, drawer, `dashboard/schedules/` | §7.9 |
| 10 | Share + export | P7, P8 | `export-share-modal.tsx`, `share/[token]/page.tsx`, `api/.../share` | §7.10 |
| 11 | CloudHike Connect | P7 | `lib/connect/**`, `api/connect/**`, `settings/page.tsx` | §9 |
| 12 | Settings, pricing, Stripe | P7 | `lib/billing/**`, `api/billing/**`, `api/webhooks/stripe`, `pricing/`, `settings/` | §8 |
| 13 | Voice notes (Fish + VAD) | P5 | `voice-recorder-bar.tsx`, `api/voice/transcribe` | §7.13 |
| 14 | AI Cursor (Explain / Ask) | P5 | `api/ai/cursor`, `canvas-stage.tsx`, `ai-agent-drawer.tsx` | §7.14 |
| 15 | 7 delivery phases reconciled | P1–P8 | whole repo | §1, §6, §14 |

## How to keep this doc alive

1. **One source of truth per fact.** Limits live in `src/lib/quotas.ts`, prices in `src/lib/plans.ts`; this doc references them. Any literal number in prose gets a `doc-sync` assertion next to the code.
2. **Bump the status line on every capability change** — date, commands actually run, evidence. Never write ✅ without a passing command.
3. **Keep the gap register honest.** Fixed rows move to a "Closed" table with PR + date (never deleted). New audit bug → new `G-` id + test name.
4. **Phase gates are binary.** A phase is done only when its boxes are ticked and typecheck/lint/test are green; otherwise say why in Risks.
5. **Decisions earn an ADR** (`docs/02` §5) and, if user-facing, a row in §18.
6. **Monthly drift pass (30 min).** Run the three commands; diff `store/use-notebook-doc.ts`, `lib/quotas.ts`, `db/schema.ts` against the tables here; refresh `docs/STATUS.md`; re-run the live-DB probe and env presence scan (§2.2/§2.4) so "verified" stays true.
7. **Ownership.** Every PR that changes behaviour updates the relevant §7 paragraph or the gap register; reviewers reject contract changes without a doc diff.

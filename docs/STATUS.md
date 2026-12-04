# Status — v0.3 complete build

Last verified: 2026-12-05 01:20 (Asia/Dhaka)

Authoritative plan and full evidence matrix: [`docs/10-COMPLETE-A-TO-Z-PLAN.md`](10-COMPLETE-A-TO-Z-PLAN.md) (§0 is the post-implementation truth).

## Verified

| Check | Result |
| --- | --- |
| `pnpm typecheck` | pass (0 errors) |
| `pnpm lint` | pass (0 problems) |
| `pnpm test` | 134 tests / 22 files pass |
| `pnpm build` | pass (Cloudflare-native vinext, all routes registered) |
| `pnpm build:vercel` | pass; emits `.vercel/output` (Nitro Vercel preset, `vercel.json` included) |
| Live dev E2E | sign-up → dashboard → create (colored template) → workspace → agent chat/write → PDF ingest + Q&A with citations → share link → schedule run → cron/HMAC → upgrade paths |
| Live DB | CloudHike Postgres 16; 23 tables; migrations `0000` + `0001` applied |
| Headless-Chrome QA | landing/dashboard/settings/pricing/share/workspace rendered; 390 px `scrollWidth == clientWidth`; no console errors on checked flows; colored template tint renders; dark-mode canvas ink flips |

## Implemented

- **Auth:** Better Auth (email/password + Google when keys set), required secret, trusted origins, rate limit, zod validation, forgot/reset password pages, account delete, role from `ADMIN_EMAILS`.
- **Shelf:** header (search, Create, AI Agent, CloudHike Connect, theme, avatar menu with Settings / Pricing & Billing / What's New / Sign Out), greeting + usage meters, responsive grid, empty state, 3-dot rename/duplicate/delete/share, delete confirm.
- **Create notebook:** name/category, 16 covers + custom cover upload to CloudHike S3, 5 template categories with visual previews, colored templates render correctly (no white screen), free-plan upgrade dialog on the 3rd notebook.
- **Workspace:** header groups + More menu, collapsible sidebar with CSS page thumbnails and per-page 3-dot menu, A4 pages, zoom 25–400 %, Hand/Space pan, pointer capture, lasso, shapes, text/sticky editing, insert menu (table/link/video/code/KaTeX/lists/checklist), 3D tool tray with per-tool settings, pressure pen/pencil/highlighter/eraser (stroke+pixel), voice bar with VAD waveform, dark mode, 390 px layout.
- **Persistence:** debounced autosave with Saving…/Saved/Save failed-retry, batched element writes, undo/redo with dirty resync, page add/duplicate/delete/template persistence, `agentRunId` on agent elements.
- **AI agent:** streaming `/api/agent` (chat/write/browser modes, maxTurns 4/8/12, Haiku default, CloudHike gateway or direct fallback), page-context summary + suggestion chips, write tools with zod + placement-only coordinates, one preview batch per run with Keep/Discard, selection popover (Add selection / Add as sticky / Ask follow-up), abort, `agent_runs` persistence, `DELETE ?runId=` cleanup.
- **PDF study assistant:** upload ≤5 MB (S3), `unpdf` page-aware extraction, deferred progress, page-aware chunks, lexical retrieval over question + chat history, `[file, p.N]` citations, follow-up questions keep the document attached, DOCX/unsupported 415.
- **Browserbase:** session manager with persistent login context, live preview card (Take Control / Expand), CAPTCHA/login pause + Continue/resume, browser action tools, 2-minute idle reaper, close on finish, graceful 503 without keys.
- **Scheduled agent:** dashboard agent chat + generative schedule form, `/dashboard/schedules` management page, pause/resume/delete/run-now/history, cron parser + nextRunAt (Asia/Dhaka), CloudHike Jobs registration + HMAC callbacks, scheduler writes through placement (verified 7 placed elements).
- **Share/export:** 32-hex share tokens, Read only / Can edit ACL, email invites (copy-link fallback when no mail provider), public page renders all 13 element kinds with `noindex`, cover/image access for viewers; workspace export PNG / current-page PDF / ZIP all pages / whole-notebook PDF with progress + cancel.
- **Billing/Connect/Settings:** `/pricing` + `/dashboard/billing` (Free $0 / Monthly $5 / Yearly $39.99, yearly best value), usage meters, Stripe checkout/portal/webhook with entitlement sync (503 until keys set), bKash fallback, upgrade dialogs, CloudHike Connect flow (AES-256-GCM token storage, service matrix, permission notes, BYO quota bypass), settings tabs Profile/Account/Appearance/Notifications/Subscription/CloudHike/Danger zone.
- **Quotas:** atomic server-side consumption, Free 2 notebooks / 5 AI uses / 0 AI pages / 0 schedules; Monthly ∞ / 20 AI pages; Yearly ∞ / 30 AI pages; voice + browser fair-use caps.
- **Security:** ownership/ACL on every query, event-aware share access, zod boundaries, SSRF guard for link previews and browser fallback, private S3 + auth-proxied asset reads, encrypted Connect tokens, HMAC cron.

## Needs credentials to exercise live

`STRIPE_*` · `BROWSERBASE_API_KEY` + `BROWSERBASE_PROJECT_ID` · `FISH_API_KEY` · `CLOUDHIKE_CLIENT_ID`/`CLOUDHIKE_CLIENT_KEY` + `CLOUDHIKE_CLIENT_SECRET` + `ENCRYPTION_KEY` · `JOBS_API_URL` + `JOBS_API_KEY` + `CRON_SECRET` · `GOOGLE_CLIENT_ID`/`SECRET` · `EMAIL_API_URL` + `EMAIL_API_KEY` + `EMAIL_FROM` (or Resend).

Local AI works today through `GOOGLE_GENERATIVE_AI_API_KEY` (`gemini-3.5-flash-lite`); CloudHike AI (`AI_BASE_URL` + `AI_API_KEY`) is preferred in production.

## Known gaps (next)

1. Human visual pass (light/dark, 360/768/1440) — automated DOM/pixel checks passed.
2. Browserbase, Stripe and Fish Audio end-to-end checks once keys are provisioned.
3. Playwright E2E suite (`pnpm test:e2e` script absent).
4. Discarded AI write runs can leave an auto-created empty page (no `pages.agent_run_id` column yet).
5. Gemini direct is slow for tool loops; prefer CloudHike gateway/Anthropic in production.

## How to run

```bash
cp .env.example .env.local     # fill DATABASE_URL, AUTH_SECRET, S3_*, AI_* (or GOOGLE_GENERATIVE_AI_API_KEY)
pnpm install
pnpm db:migrate
pnpm dev                       # http://localhost:5173 (vinext)
```

Minimum auth-only: `DATABASE_URL` + `AUTH_SECRET` (16+ chars). Minimum AI: `AI_BASE_URL`+`AI_API_KEY`, or a direct `ANTHROPIC_API_KEY` / `GOOGLE_GENERATIVE_AI_API_KEY`. Minimum uploads: the five `S3_*` values.

## Deploy

- **Vercel:** `pnpm build:vercel` locally (or let `vercel.json` run it). Set env vars in the Vercel project, then update `APP_URL`, `NEXT_PUBLIC_APP_URL`, Google callback, CloudHike Connect callback and Stripe webhook to the production URL.
- **Cloudflare Workers:** `pnpm build` then `npx @vinext/cloudflare deploy` (requires Cloudflare auth/bindings).
- Run `pnpm db:migrate` against production Postgres before the first deploy.

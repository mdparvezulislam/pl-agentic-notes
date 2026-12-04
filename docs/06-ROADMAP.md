# 06 · Roadmap & Delivery Plan

## 1. Assumptions

- One senior full-stack engineer (you) + AI coding agents for implementation, tests and refactors.
- 30–35 focused hours/week. A second pair of hands (design/QA) compresses Phase 5–10 by ~20 %.
- Calendar estimates: **22–23 weeks typical for one engineer**; 16–18 weeks if full-time with a second parallel workstream (design/QA or a second engineer); 28+ if part-time.
- Nothing in the plan requires a native app, a design system rewrite or a dedicated DevOps person.
- "Done" always means: typecheck + lint clean, tests added for the risky part, deployed to a preview, and the acceptance checklist ticked.

---

## 2. Milestones (demoable slices)

| Milestone | End of | Demo | Gate to next |
| --- | --- | --- | --- |
| **M0 · Skeleton** | Week 1 | Sign in → dashboard → create notebook → empty page | Auth + DB + deploy working |
| **M1 · Paper** | Week 6 | Draw with pen/highlighter, add text/sticky, reload, export PNG/PDF | Autosave reliable, undo works |
| **M2 · Thinking** | Week 14 | Agent writes a Bangla note + diagram without overlap; PDF Q&A with citations | Placement + retrieval evals pass |
| **M3 · Research** | Week 17 | Live browser research with preview/takeover; scheduled task runs and appears in history | Worker stable, sessions close cleanly |
| **M4 · Business** | Week 19 | Pricing, Stripe test checkout, quotas enforced, settings, Connect status | Webhook + entitlement tests green |
| **M5 · Delight** | Week 21 | Voice note, AI cursor explain, share links, mobile polish | A11y + responsive checklists pass |
| **M6 · Launch** | Week 23 | Public launch | All P0 acceptance criteria + smoke tests |

Ship behind a waitlist at M2 if you want early feedback without billing.

---

## 3. Phases

### Phase 0 · Foundation (Week 1)

**Goal:** a deployable skeleton with the right conventions.

- Scaffold `pnpm create vinext-app@latest` (TypeScript, App Router, Tailwind 4).
- shadcn init; add Hugeicons; configure fonts (Inter Tight, Hind Siliguri, Galada, Caveat, JetBrains Mono) with `next/font`.
- Tokens in `src/styles/tokens.css`; light/dark via `class` strategy; theme toggle.
- ESLint 9 + Prettier + `tsc --noEmit`; path alias `@/*`; strict TS.
- Drizzle + `postgres.js`; `drizzle.config.ts`; migration 0001 with the full schema from [`03-DATA-MODEL.md`](03-DATA-MODEL.md).
- `.env.example`, env validation (`@t3-oss/env-nextjs` or custom zod), fail-fast on boot.
- Base layout, error boundary, 404, toast provider, `APP_ROLE` switch.
- CI: install → typecheck → lint → test → `vinext build`.
- Deploy web to Vercel (preview), worker stub to CloudHike.

**Dependency shortlist (pin versions at install time):**

```bash
# core
pnpm add drizzle-orm postgres jose zod
pnpm add zustand immer perfect-freehand react-resizable-panels
pnpm add @hugeicons/react @hugeicons/core-free-icons sonner
# storage + billing
pnpm add @aws-sdk/client-s3 @aws-sdk/s3-request-presigner stripe
# canvas extras (lazy-load)
pnpm add html-to-image pdf-lib jszip katex
# worker-only (never import from web routes)
pnpm add ai @ai-sdk/openai-compatible @browserbasehq/stagehand @browserbasehq/sdk
pnpm add unpdf pdfjs-dist @napi-rs/canvas @ricky0123/vad-web
# dev
pnpm add -D typescript drizzle-kit vitest @playwright/test eslint prettier
pnpm add -D @types/node @types/react @types/react-dom
```

*Do not install Stagehand/PDF/canvas packages into a bundle the browser downloads; guard them behind `APP_ROLE=worker` and dynamic imports.*

**Acceptance**
- [ ] `pnpm build` and `pnpm typecheck` pass on a clean clone.
- [ ] `db:migrate` creates all tables on a fresh CloudHike database.
- [ ] Dark mode persists and respects `system`.
- [ ] Preview deploy serves `/` and `/api/health`.

**Watch out:** Vinext's Next shims — avoid `next/font/local` edge cases by testing font loading early. Keep `server-only` imports out of client components.

---

### Phase 1 · Auth & Notebook Shelf (Weeks 2–3)

- CloudHike Auth: sign-up, sign-in, Google (dashboard provider config), sign-out, session cookie (`jose`), `getSession()`.
- `users` upsert on first login; `ADMIN_EMAILS` → role.
- Middleware protection for `/dashboard`, `/notebook/*`, `/settings`; redirect with `next` param.
- Dashboard shell: header, greeting, usage pill, tabs, avatar menu.
- Shelf: grid, search, category filter, sort (`updated_at`), empty state, skeletons.
- Create Notebook dialog: name, category, 16 cover presets, custom cover upload (presign + S3), template picker with real previews, validation, create → redirect to workspace.
- Card menu: rename (inline), duplicate (deep copy pages/elements), delete (confirm), share/export stubs.

**Acceptance**
- [ ] Wrong password and duplicate email show Bangla errors, no console errors.
- [ ] Google sign-in returns to the intended page.
- [ ] Create notebook with custom cover persists across reload and appears on the shelf.
- [ ] Duplicate copies pages and elements; delete removes storage objects asynchronously.
- [ ] Free user's 3rd notebook triggers the upgrade dialog (server-enforced).
- [ ] 360 px layout has no horizontal scroll.

**Watch out:** CloudHike Auth tokens are bearer tokens — the cookie must be `HttpOnly`, `Secure` in prod, `SameSite=Lax`, and re-verified at most every 5 min. Do not put the token in `localStorage`.

---

### Phase 2 · Canvas Core (Weeks 4–6)

The largest phase. Build primitives first, then tools.

1. Model: `use-notebook-doc` (Zustand + Immer), page/element types, selection, history transactions.
2. Stage: page stack, fit-width, zoom/pan, page bounds, coordinate transforms, pointer capture.
3. Stroke layer: pressure pen (`perfect-freehand`), pencil (texture via jitter + duplicate strokes), highlighter (multiply blend, opacity), eraser (stroke hit-test + pixel mask), simplified points on commit.
4. DOM layer: text (contentEditable with Bangla IME care), sticky (colors, auto-grow), shapes (rect/ellipse/line/arrow), image placeholder, file card.
5. Selection: click, shift-click, marquee, lasso (polygon hit-test), move, resize handles, rotate (shapes/images), delete, z-order.
6. Tool tray: 3D SVG objects, popovers, per-tool settings, draggable dock, keyboard shortcuts, mobile strip.
7. Templates: 17 renderers, line/grid/dot patterns, Cornell/CQ/MCQ/planner layouts.
8. History: transaction-based undo/redo, paste at cursor, duplicate, nudge.

**Acceptance**
- [ ] 60 fps while drawing on a 2 000-stroke page on a mid-range Android.
- [ ] Pen pressure varies width; highlighter multiplies; eraser removes whole stroke in Stroke mode and pixels in Pixel mode.
- [ ] Text editing works with Bangla IME (Avro/Ridmik), no composition breakage.
- [ ] Undo/redo restores selection and z-order; 50-step history holds.
- [ ] Copy/paste works within a page and across pages.
- [ ] Tray settings persist per tool and per user.

**Watch out:** Do not store React state per point. Draw strokes on a single canvas with `requestAnimationFrame`; commit only on pointerup. Cap devicePixelRatio at 2 for perf. Test with a real stylus if possible.

---

### Phase 3 · Persistence, Pages & Autosave (Weeks 7–8)

- API: `GET /api/notebooks/:id` (pages + elements paginated by page), `PATCH elements` batch, page CRUD, reorder.
- Autosave engine: debounce 1.5 s, max 25 ops, flush on blur/visibility, retry with backoff, conflict rebase.
- Save indicator; offline queue; optimistic ids reconciled with server ids.
- Thumbnails: render page to 112×158 offscreen, cache in IndexedDB keyed by `page.version`, update after save.
- Page rail: previews, numbers, drag reorder, menu (duplicate, delete, template), add page.
- Notebook settings sheet: title, cover, category, default template.

**Acceptance**
- [ ] Kill the tab mid-drawing, reopen → everything after the last save is restored (no corruption).
- [ ] Two tabs editing different pages do not clobber each other; same page shows a conflict prompt with reload.
- [ ] 24-page notebook loads first page < 1 s, thumbnails lazy.
- [ ] Reorder persists and renumbers contiguously.
- [ ] "Saving…" never flickers for < 120 ms operations.

**Watch out:** Element IDs generated on the client must be UUIDs accepted by the server; never re-key on save. Batch deletes before upserts in one transaction.

---

### Phase 4 · Media, Inserts, Share & Export (Weeks 9–10)

- Image upload (presign), placement, resize/rotate, crop (simple), alt text.
- File upload card with download.
- Insert (+) menu: table (editable cells, header toggle), link card (OG metadata fetched server-side, YouTube/Vimeo embed thumbnail), code block (language select, copy), equation (KaTeX), ordered/unordered/checklist.
- Share dialog: link permission, copy, revoke; email invites table; `share/[token]` read-only renderer with watermark-free canvas.
- Export: current page PNG/PDF, all pages ZIP, whole notebook PDF, progress + cancel, image-based rendering at 2×.

**Acceptance**
- [ ] Image 5 MB uploads on a 3G profile with progress and appears after reload.
- [ ] Link card shows title/description/thumbnail; broken URLs degrade to a plain link.
- [ ] KaTeX renders Bangla-adjacent math correctly and exports as an image.
- [ ] View link works logged out; edit link requires sign-in and respects permission.
- [ ] 24-page PDF exports in < 20 s with correct Bangla shaping.
- [ ] ZIP contains sequential `page-001.png` names.

**Watch out:** `html-to-image` fails on cross-origin images without CORS — serve via presigned URLs with proper headers, or inline as data URLs before rendering. Export one page at a time and release canvases.

---

### Phase 5 · AI Agent (Weeks 11–12)

- AI provider (`@ai-sdk/openai-compatible`), model registry + boot validation.
- Worker `/api/internal/agent/stream` (SSE), signed token from web, CORS, heartbeat.
- Context builder, system prompts, tool schemas, `ToolLoopAgent`, `stopWhen`, abort timer, token budget.
- Panel UI: messages, streaming text, tool cards, suggestions, mode toggle, attachments, error/retry.
- Write pipeline: preview buffer → SSE → dashed outlines → Keep/Discard → one undo transaction → autosave.
- Placement engine + tests; markdown→elements; diagram spec renderer.
- Selection popover: add selection, add as sticky, ask follow-up.

**Acceptance**
- [ ] "সালোকসংশ্লেষণ চিত্রসহ বুঝিয়ে দাও" produces ≥ 3 elements and a diagram, no overlap, Bangla.
- [ ] Keep is one undo step; Discard leaves the page byte-identical.
- [ ] Suggestions change with page content.
- [ ] Tool errors surface as a readable assistant message, not a crash.
- [ ] Free user's 6th AI action is blocked server-side with an upgrade payload.
- [ ] p75 first token < 1.8 s; p75 full write < 20 s.

**Watch out:** Refresh page context on every message. Never trust element IDs from the model. Cap `add_elements` at 12 per call.

---

### Phase 6 · PDF Study Assistant (Weeks 13–14)

- Upload ≤ 5 MB, `documents` row, worker extraction job, chunks, summary, status.
- OCR path for scanned pages (vision model, first 10 pages, cached).
- Thread attachment UI: document chip, page range, processing state.
- Retrieval + citations + `search_document` / `read_document_pages`.
- "Write notes from this PDF" flow (summary → elements, cited).
- Speed work: precomputed summary, 6–8 chunk context, 5-turn cap, cheap model first.

**Acceptance**
- [ ] 20-page Bangla text PDF ready in < 10 s; answer in < 6 s.
- [ ] Answers cite `[p.N]` and the citation opens the page preview.
- [ ] Scanned PDF clearly warns about OCR; answers only after OCR completes.
- [ ] Follow-up questions use chat history and do not re-extract.
- [ ] 6 MB file is rejected before upload with a Bangla message.

**Watch out:** `pdfjs-dist` plus native canvas in the worker needs the right Node version and build deps in the Dockerfile. Test the container, not just local.

---

### Phase 7 · Browserbase Research (Weeks 15–16)

- Worker session manager, contexts per user, live URL, idle timer, cleanup.
- Stagehand with CloudHike BYO-LLM adapter; `research_web` composite tool.
- Browser preview card in chat, expand dialog, take control, resume.
- Login/CAPTCHA detection + handoff; 3-min timeout.
- Source cards, screenshots, close-on-finish.
- Quotas: minutes/month, concurrent sessions, per-user rate limit.

**Acceptance**
- [ ] "আজকের বাংলাদেশের টেক নিউজ" returns 3+ sources with a Bangla summary and a live preview while running.
- [ ] A login-walled site (e.g. a test forum) triggers `needs_user`, user takes control, agent resumes.
- [ ] Session closes within 5 s of the final answer; idle sessions close at 2 min.
- [ ] Context persists: second run on the same site is already logged in.
- [ ] Worker restart marks orphan sessions as error; no leaked sessions in Browserbase.

**Watch out:** `keepAlive` is required for takeover across requests (paid Browserbase plan). Without it, keep browser tasks inside one request and disable the takeover button. Pin Stagehand v4; its API changed from v3.

---

### Phase 8 · Scheduled Agent (Week 17)

- Schedules CRUD UI, cron builder (timezone Asia/Dhaka), pause/resume, run now, history table.
- CloudHike Jobs schedule create/update/delete; HMAC verification; idempotency.
- Worker `run-task` endpoint with browser + notebook tools; new notebook naming; summary.
- Dashboard tabs: Notebooks / Scheduled Tasks / Run History.
- Dashboard agent panel: create notebooks and draft schedules (generative UI form), ask follow-ups.

**Acceptance**
- [ ] Create "প্রতিদিন সকাল ৮টা" → CloudHike schedule exists with `Asia/Dhaka`; run-now produces a notebook.
- [ ] Paused task does not run; resume restores next occurrence.
- [ ] Duplicate webhook delivery is ignored via idempotency key.
- [ ] Run history shows status, duration, tokens, link to notebook.
- [ ] Free user cannot create a schedule (server-enforced).

**Watch out:** CloudHike Jobs `timeoutSeconds` max 300 on Free, 3600 on Pro. Keep scheduled runs under the plan limit or upgrade the project. Always close browser sessions in `finally`.

---

### Phase 9 · Billing, Settings, Connect (Weeks 18–19)

- Plans config (`plans.ts`), entitlements, `usage_events` meters, quota middleware.
- Stripe: products/prices, checkout, portal, webhooks, grace period, reconciliation job.
- Upgrade dialogs at each gate; pricing page; billing settings with usage.
- Settings: profile, account, appearance, notifications, connections, danger zone.
- CloudHike Connect: OAuth start/callback, encrypted token, service status scan, disconnect; limits bypass when active.

**Acceptance**
- [ ] Stripe test card upgrades the account; portal cancellation downgrades at period end.
- [ ] Webhook replay is idempotent; missing webhook recovers via reconciliation.
- [ ] Every limit is enforced with a direct API call, not just UI.
- [ ] Connect flow returns, stores the token encrypted, and shows service statuses.
- [ ] Disconnect restores plan limits immediately.

**Watch out:** Stripe availability for Bangladesh entities is a launch risk (see [`07-INTEGRATIONS-ENV.md`](07-INTEGRATIONS-ENV.md)). Build `PaymentProvider` so manual bKash can slot in without touching entitlements.

---

### Phase 10 · Voice, AI Cursor, Polish (Weeks 20–21)

- Voice: mic permission, waveform, VAD, chunk upload, Fish transcription, insert text, pause/resume/stop, error states, minutes meter.
- AI cursor: selection toolbar, Explain → sticky, Ask → panel with attachment, rendering selection to PNG.
- Marketing page, demo script, pricing FAQ, changelog.
- Performance pass: bundle analysis, lazy routes, font subsetting, image sizes.
- A11y pass: keyboard path, focus, labels, contrast, reduced motion.
- Cross-browser: Chrome, Safari (iOS), Firefox; PWA manifest + install prompt.

**Acceptance**
- [ ] Bangla dictation inserts text within 2 s of a pause; silence sends no requests.
- [ ] Explain on handwriting returns a useful sticky in ≤ 120 words near the selection.
- [ ] Landing LCP < 2.5 s on mobile; Lighthouse a11y ≥ 95.
- [ ] iOS Safari: no double-tap zoom on tools, canvas scroll doesn't fight page scroll.
- [ ] Installable PWA with offline shell.

---

### Phase 11 · Hardening & Launch (Weeks 22–23 buffer)

- Load test: 50 concurrent autosaves, 10 concurrent agent runs, 5 browser sessions.
- Security review against [`08-SECURITY-COST.md`](08-SECURITY-COST.md).
- Backup/restore drill: restore a notebook from a Postgres snapshot.
- Cost review: actual cost per active user vs model.
- Sentry + PostHog dashboards and alerts.
- Status page / support email / changelog.
- Launch checklist below.

---

## 4. Critical path & parallelisation

```text
P0 → P1 → P2 → P3 → P4 → P5 → P6 → P7 → P8 → P9 → P10 → P11
                     └──────────────┘
                     P4 (export/share) can overlap P5
P6 (PDF) and P7 (browser) can overlap if two workstreams exist
P9 (billing) can start once P4 is stable (needs notebooks + limits)
P10 (voice/cursor) can overlap P8/P9
```

Do **not** start AI (P5) before autosave and placement primitives exist — debugging agent writes on an unreliable canvas is the classic failure mode.

### The 10-day vertical slice (de-risk before committing)

1. Day 1–2: scaffold, auth, DB, one notebook page.
2. Day 3–5: pen + text + sticky + autosave + reload.
3. Day 6–7: one agent tool (`add_elements`) with placement + preview/keep.
4. Day 8: one PDF question end-to-end (no OCR).
5. Day 9: one browser research run.
6. Day 10: deploy both roles, measure latency and cost, decide go/no-go on Vinext.

---

## 5. Risk register

| # | Risk | Likelihood | Impact | Mitigation | Trigger / fallback |
| --- | --- | --- | --- | --- | --- |
| 1 | Vinext blocks a needed Next feature | Medium | High | Keep Next-compatible imports; CI builds every PR | Switch to Next 16 (same `src/app`) |
| 2 | Stripe unavailable for a BD entity | High | High | `PaymentProvider` abstraction; bKash manual + Paddle/Lemon Squeezy evaluation | Launch with manual bKash + free beta |
| 3 | Browser sessions die on serverless / keepAlive cost | High | High | Dedicated always-on worker; single-request browser mode fallback | Disable takeover, run browser tasks as jobs |
| 4 | Bangla OCR quality on scanned PDFs | High | Medium | Text-layer check, vision OCR, page-image verification, honest copy | Recommend text PDFs; manual note upload |
| 5 | Canvas perf on low-end Android | Medium | High | Stroke batching, DPR cap, page virtualization, simplify paths | Reduce default pages; lite mode |
| 6 | CloudHike limits (2 projects, AI not on Free, 500 MB) | Medium | Medium | Upgrade to Pro at start; dev/prod only | Use R2/Neon adapters already planned |
| 7 | AI cost per free user exceeds plan | Medium | High | Caps, Haiku default, 5 actions/mo, browser gated | Tighten free tier; add credits |
| 8 | Prompt injection from web/PDF | Medium | High | Untrusted-content framing, tool allowlist, no destructive tools | Disable browser tool for suspicious inputs |
| 9 | Scope creep (collaboration, mobile apps) | High | Medium | Explicit out-of-scope list; milestone gates | Defer to post-launch |
| 10 | Single-founder bus factor | Medium | Medium | Docs (this repo), IaC, restore drills | Contractor handover pack |
| 11 | Bangla font rendering differs across OS | Medium | Low | Self-host subset fonts, test Safari/iOS | Fallback stack + image export |
| 12 | CloudHike Auth outage locks users out | Low | High | 30-day cookie validity; cached session 5 min | Read-only mode; status banner |

---

## 6. Launch checklist

### Local
- [ ] `pnpm install && pnpm typecheck && pnpm lint && pnpm test && pnpm build`
- [ ] `pnpm db:migrate` on a fresh database
- [ ] Manual smoke: sign-up → notebook → draw → agent → PDF → schedule → export → share

### GitHub
- [ ] Repo `pl-agentic-notebook`, `main` protected, PR template, CI green
- [ ] No secrets in git (`gitleaks` in CI)
- [ ] README updated with real setup steps

### CloudHike
- [ ] Two projects: `pl-notebook-dev`, `pl-notebook-prod`
- [ ] Prod services: Postgres, Auth (Google provider on), Storage (CORS: prod origin), AI, Jobs, Hosted App (worker)
- [ ] Copy prod `.env`; run migrations; seed nothing
- [ ] Jobs schedules point at the worker; webhook secret set
- [ ] Connect developer app: callback URLs include prod `/api/connect/callback`

### Vercel
- [ ] Import repo; framework preset Vinext/Next; Node 22
- [ ] Env vars from [`.env.example`](../.env.example) (web subset), `APP_ROLE=web`
- [ ] `NEXT_PUBLIC_APP_URL` = prod URL (no trailing slash)
- [ ] Stripe webhook → `https://<prod>/api/webhooks/stripe`
- [ ] Deployment protection off for the public domain

### Worker
- [ ] Docker image builds; `APP_ROLE=worker`; health check `/api/health`
- [ ] Always-on enabled (Pro), Small or Medium size
- [ ] `AGENT_SIGNING_KEY`, `JOBS_TASK_SECRET`, Browserbase/Fish keys set
- [ ] CORS allows the prod web origin
- [ ] Warm-up request after deploy; verify SSE through the proxy

### Integrations
- [ ] Stripe products/prices created; test and live keys separated
- [ ] Browserbase project + API key; concurrency/plan checked
- [ ] Fish Audio key + credit; Bangla test phrase
- [ ] Google OAuth redirect URIs for prod
- [ ] CloudHike Connect app redirect URIs

### Verification
- [ ] Create/save/reload/export/share on prod with a fresh account
- [ ] Agent write + PDF + browser + scheduled run on prod
- [ ] Stripe test purchase, then refund/cancel
- [ ] Sentry receives a test error; PostHog receives events
- [ ] 360 px, 768 px, 1440 px screenshots attached to the release
- [ ] Backup snapshot taken before launch

---

## 7. Post-launch backlog (ordered)

1. Yjs collaboration for shared notebooks.
2. Offline-first sync (IndexedDB queue + conflict resolution).
3. Bangla/English handwriting OCR → searchable notes.
4. Flashcard / spaced repetition from notes.
5. Text-based PDF export (embedded Bangla font subset).
6. Public template gallery and creator marketplace.
7. Classroom mode (teacher publishes, students fork).
8. bKash/SSLCommerz automated payments.
9. Mobile app (React Native or PWA share-target).
10. Team workspaces and admin roles.

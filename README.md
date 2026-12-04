# PL Agentic Notebook

**Projukti Labs · AI agentic notebook, planner and research workspace**
A paper-like notebook where an AI agent can write, draw, research the live web and run scheduled work — built for Bangladeshi students, teachers and creators first.

> Status: **v0.3 — feature-complete build** (Better Auth + CloudHike Postgres/S3/AI, canvas workspace with 3D tool tray, AI agent with PDF/citations/browser tools, scheduled agent, share ACL + PNG/PDF/ZIP export, Stripe + bKash billing, CloudHike Connect). `typecheck`/`lint`/`134 tests`/`build`/Vercel build all pass. See [`docs/STATUS.md`](docs/STATUS.md) and [`docs/10-COMPLETE-A-TO-Z-PLAN.md`](docs/10-COMPLETE-A-TO-Z-PLAN.md) for verified behaviour and remaining external-key checks.
> Legacy codename in earlier drafts: *Inkfolio BD*.

---

## 1. What we are building

A multi-page notebook (canvas + DOM elements) with an agent that can:

| Capability | User-facing behaviour |
| --- | --- |
| Write to the page | "সালোকসংশ্লেষণ চিত্রসহ বুঝিয়ে দাও" → formatted Bangla notes + diagram, placed in free space, never on top of existing content |
| Read your PDF | Upload a lecture sheet (≤5 MB) → ask questions → cited answers written into the notebook |
| Research the live web | "আজকের টেক নিউজ" → cloud browser opens real sites, extracts, writes a sourced summary |
| Run on a schedule | "প্রতিদিন সকাল ৮টায়..." → CloudHike Job runs the agent, creates a notebook, keeps run history |
| Explain anything | Select handwriting / text / image → *Explain* → short Bangla sticky note, or *Ask AI* with the selection attached |
| Voice notes | Speak Bangla/English → VAD-gated transcription → notes appear on the page |
| Export & share | PDF / PNG / ZIP, read-only or editable links |

**Hybrid UI:** English for tool names and primary actions (`Create Notebook`, `AI Agent`, `Voice Note`), simple Bangla for descriptions, tooltips, empty states and guidance.

---

## 2. Stack (decided)

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | **Vinext 1.x** (Next.js API surface on Vite, React 19) | Fast builds, Next-compatible App Router; escape hatch to Next 16 is a config change, not a rewrite |
| Language | TypeScript 5.x, strict | — |
| UI | Tailwind CSS 4 + shadcn/ui + **Hugeicons** | Consistent, themeable, dark mode |
| State | Zustand + Immer + custom transaction history | Undo/redo grouped per agent run |
| Canvas | Canvas2D stroke layer + DOM element layer + `perfect-freehand` | Paper templates, pressure strokes, real text/media editing |
| DB | **CloudHike Postgres** (Postgres 16) + Drizzle ORM + `postgres.js` | Own schema, edge-friendly, portable to Neon/RDS |
| Auth | **Better Auth** (email/password + Google) on CloudHike Postgres, HTTP-only session cookie | Self-hosted sessions, no auth vendor; CloudHike Auth kept as an alternative |
| Storage | **CloudHike Storage** (private S3-compatible), server-side upload + auth-proxied reads; R2 fallback | Private bucket, no public object URLs |
| AI | **CloudHike AI gateway** preferred (`@ai-sdk/openai-compatible`), direct provider keys as dev fallback; Haiku default, Sonnet for write mode | One key + one bill in prod; fast/cheap default, escalation only when needed |
| Browser | **Browserbase REST** (sessions + Agents API) | Real cloud browsers, live view, contexts for logins, CAPTCHA/login handoff, 2-min idle reaper |
| Voice | **Fish Audio** ASR (`transcribe-2-pro`, realtime WS later) | Strong Bangla/English mixed speech |
| Jobs | **CloudHike Jobs** (cron schedules + runs + HMAC webhooks) | No cron server |
| Billing | **Stripe** subscriptions + server-side entitlements (bKash manual fallback) | Checkout, renewals, portal, idempotent webhooks; bKash for BD users |
| Hosting | Web on **Vercel** (`nitro` preset, `.vercel/output`) or Cloudflare Workers (native vinext); long-running **agent worker** on **CloudHike Hosted App** | One codebase, `APP_ROLE` switch; `vercel.json` + `pnpm build:vercel` included |

Full reasoning, alternatives and ADRs: [`docs/02-ARCHITECTURE.md`](docs/02-ARCHITECTURE.md). The v0.3 build is a **hybrid**: Better Auth + CloudHike Postgres/S3/AI/Jobs, Stripe primary billing with bKash fallback, CloudHike Connect for BYO backends (see ADR-12).

---

## 3. Documentation map

| Doc | What it answers |
| --- | --- |
| [`docs/01-PLAN.md`](docs/01-PLAN.md) | Who it's for, scope, feature inventory, pricing, success metrics |
| [`docs/02-ARCHITECTURE.md`](docs/02-ARCHITECTURE.md) | Runtime topology, flows, repo layout, decisions, failure modes |
| [`docs/03-DATA-MODEL.md`](docs/03-DATA-MODEL.md) | Drizzle schema, element content schemas, invariants, migrations |
| [`docs/04-AGENT-SYSTEM.md`](docs/04-AGENT-SYSTEM.md) | Agent loop, tools, models, placement engine, PDF pipeline, browser, scheduling, evals |
| [`docs/05-UX-SPEC.md`](docs/05-UX-SPEC.md) | Design tokens, typography, every screen and state, a11y, responsive rules |
| [`docs/06-ROADMAP.md`](docs/06-ROADMAP.md) | Phases, acceptance criteria, estimates, risk register, launch checklist |
| [`docs/07-INTEGRATIONS-ENV.md`](docs/07-INTEGRATIONS-ENV.md) | Every external service, env vars, setup order, webhooks, deploy runbook |
| [`docs/08-SECURITY-COST.md`](docs/08-SECURITY-COST.md) | Threat model, quota enforcement, unit economics, observability |
| [`docs/09-TOOLCHAIN.md`](docs/09-TOOLCHAIN.md) | Coding agents, MCP servers, skills, and the product's tool-plugin registry |
| [`AGENTS.md`](AGENTS.md) | Conventions for AI coding agents working in this repo |
| [`docs/STATUS.md`](docs/STATUS.md) | What is built, verified commands, deviations, next gaps |
| [`.env.example`](.env.example) | Complete environment contract |

---

## 4. Planned repository layout

```text
pl-agentic-notebook/
├── src/
│   ├── app/
│   │   ├── (marketing)/page.tsx            # landing + demo
│   │   ├── (auth)/login|register/page.tsx
│   │   ├── dashboard/page.tsx              # notebooks / schedules / runs tabs
│   │   ├── dashboard/schedules/page.tsx
│   │   ├── dashboard/settings/page.tsx
│   │   ├── dashboard/billing/page.tsx
│   │   ├── pricing/page.tsx
│   │   ├── notebook/[id]/page.tsx          # workspace
│   │   ├── share/[token]/page.tsx
│   │   ├── admin/payments/page.tsx         # optional bKash/manual (Phase 10)
│   │   └── api/…                           # route handlers (see architecture)
│   ├── components/{ui,dashboard,workspace,ai,billing,settings}/
│   ├── db/{index.ts,schema.ts,migrations/}
│   ├── lib/{auth,storage,r2,ai,notebooks,pdf,browser,jobs,billing,connect,quotas,crypto}/
│   ├── store/use-notebook-doc.ts
│   └── worker/                             # agent worker entry (APP_ROLE=worker)
├── drizzle.config.ts
├── vite.config.ts
├── vercel.json
├── Dockerfile                              # CloudHike Hosted App
├── AGENTS.md
└── docs/
```

---

## 5. Quick start

```bash
pnpm install
cp .env.example .env.local        # fill DATABASE_URL, AUTH_SECRET, S3_*, AI key, APP_URL
openssl rand -base64 48           # → AUTH_SECRET
pnpm db:migrate                   # apply src/db/migrations
pnpm dev                          # web (vinext/vite)
pnpm dev:worker                   # agent worker, separate terminal
pnpm typecheck && pnpm lint && pnpm test
```

Minimum env to boot the web app: `DATABASE_URL`, `AUTH_SECRET`, `APP_URL`,
`NEXT_PUBLIC_APP_URL`. Google login, email invites/password reset, AI, uploads and
billing each stay hidden/degraded until their keys are present — none of them block
sign-up with email + password.

### Auth setup

- **Email + password** works out of the box (Better Auth, HTTP-only cookie, 8–128 char
  passwords, 20 req/min rate limit).
- **Google OAuth** (optional): create an OAuth client in Google Cloud Console →
  *APIs & Services → Credentials → OAuth client ID → Web application*.
  - Authorised JavaScript origin: `${APP_URL}` (e.g. `http://localhost:3000`)
  - Authorised redirect URI: `${APP_URL}/api/auth/callback/google`
  - Add both the local and production URLs to the same client, then set
    `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` and restart. The `/login` and
    `/register` pages hide the Google button unless both keys exist
    (`isGoogleAuthEnabled()`).
- **Password reset / invite emails** (optional): set `EMAIL_API_URL` +
  `EMAIL_API_KEY` + `EMAIL_FROM`, or `RESEND_API_KEY` + `EMAIL_FROM`. Without it:
  `/forgot-password` shows a clear "email not configured / contact support" state
  and the share dialog falls back to a copyable invite link (it never claims an
  email was sent). `/api/health` reports `checks.email`.
- Local Google test: `APP_URL=http://localhost:3000` must match the redirect URI
  exactly; signed-in users are redirected away from `/login` and `/register`, and
  `?next=` only accepts same-origin paths starting with `/`.

### Sharing, permissions & export

- **Share dialog** (workspace header → *Share*): public link on/off, Read only vs
  Can edit, copy link, email invites with role, collaborator list with remove /
  copy-invite-link. Link toggling rotates the token when sharing is re-enabled, so
  old URLs stop working.
- **Access model** (`src/lib/notebooks/access.ts`): `owner`, `edit` (owner or
  accepted `notebook_shares.role = edit`, matched by current email or
  `acceptedByUserId`) and `view`. Reads allow view+, writes allow edit+, share
  management and delete are owner-only. Element upserts force the writer's
  `userId` and reject element ids from another page.
- **Public reader** `/share/[token]`: renders all 13 element kinds (strokes as SVG,
  KaTeX equations, sticky notes, tables, lists, images/files through the
  share-aware `/api/assets/:id`), template backgrounds, `robots: noindex`, and a
  first-view accept that marks the invite accepted.
- **Export** (workspace → *Export*): current page PNG/PDF, all pages as PNG ZIP, or
  the whole notebook as A4 portrait PDF. Captures the `[data-page-surface]` node at
  2× at any zoom, hides editing chrome via `body.is-exporting`, reports page x/y +
  percent progress, and supports cancel.

### Deploy notes

- Web on Vercel/CloudHike Hosted App; keep `APP_ROLE=web` there and run the agent
  worker separately (`APP_ROLE=worker`) because live browsers cannot live in a
  serverless function.
- Run `pnpm db:migrate` against the production database before the first deploy.
- Set `APP_URL` / `NEXT_PUBLIC_APP_URL` to the public HTTPS URL; Better Auth's
  trusted origins and OAuth redirect URIs are derived from it.
- `pnpm build` + `pnpm start` for the production server; `/api/health` is the
  readiness probe (presence-only checks, never secret values).

## 6. Non-negotiables

1. **Never place agent output on top of existing content.** Free-space finder + page overflow → new page.
2. **Every AI write is one undo step**, with a Keep / Discard preview.
3. **Server-side enforcement** of plans and quotas; the client only reflects state.
4. **Bangla-first quality:** font shaping, line height, mixed Bangla/English, image-based PDF export.
5. **Cheap by default:** Haiku-class model for chat, Sonnet-class only when tools require it; hard turn and time budgets.
6. **Fail visible, not silent:** every integration has a degraded state and a user-readable message.

---

## 7. What changed from the original brief (and why)

| Brief said | Plan says | Reason |
| --- | --- | --- |
| Vinext on **Cloudflare Workers**, Neon + Drizzle, R2, Better-Auth | Vinext web on **Vercel** + an **always-on Node worker** on CloudHike; CloudHike Postgres/Storage/AI/Jobs, Better Auth for identity; R2/Neon adapters kept optional | Stagehand/Playwright need a persistent CDP socket; Fish realtime needs a WS relay; the later brief is built on CloudHike |
| **bKash Send Money** manual verification | **Stripe** subscriptions implemented; **bKash manual** kept as the local fallback | Stripe eligibility in Bangladesh is a risk, so both sit behind one billing/entitlements interface |
| 5 page templates | **17 templates** in 5 groups | The Create Notebook brief lists Basic/Planners/Creators/Learning/Developers |
| AI agent on Claude Sonnet only | CloudHike AI gateway with **model routing** (Haiku-class default, Sonnet-class for tools) | Latency + unit economics; latest brief explicitly asks for Haiku default |
| One Next.js app, edge runtime | **Two roles**, same codebase (`APP_ROLE`) | Browser takeover and long agent runs exceed serverless limits |
| Free: ~unlimited AI (20/day) | Free: 2 notebooks, 5 AI actions/mo; paid: 20/30 AI pages/mo | The pricing brief defines hard limits; costs are modelled in [`docs/08`](docs/08-SECURITY-COST.md) |

> The Vercel demo URL in the brief (`ai-gentic-notebook-yt.vercel.app`) was unreachable during planning (network/DNS). Visual alignment will be done in Phase 1 from screenshots you provide, not guessed.

---

## 8. Sources consulted (December 2026)

- Vinext — <https://vinext.io>, <https://github.com/cloudflare/vinext>
- CloudHike docs — [quick start](https://cloudhike.dev/docs/quick-start), [Auth](https://cloudhike.dev/docs/auth), [Storage](https://cloudhike.dev/docs/storage), [AI models](https://cloudhike.dev/docs/ai), [Jobs](https://cloudhike.dev/docs/jobs), [Connect](https://cloudhike.dev/docs/connect), [Cloud Computer](https://cloudhike.dev/docs/computers), [Hosted apps](https://cloudhike.dev/docs/apps)
- Browserbase — [contexts](https://docs.browserbase.com/platform/browser/core-features/contexts), [live view](https://docs.browserbase.com/platform/browser/observability/session-live-view), [sessions](https://docs.browserbase.com/reference/api/create-a-session)
- Stagehand v4 — [browser config](https://docs.stagehand.dev/v4/configuration/browser), [models](https://docs.stagehand.dev/v4/configuration/models), [deployments](https://docs.stagehand.dev/v4/best-practices/deployments)
- Fish Audio — [speech to text](https://docs.fish.audio/features/speech-to-text), [realtime ASR](https://docs.fish.audio/features/speech-to-text/realtime)
- Vercel AI SDK v7 — [agents](https://ai-sdk.dev/docs/agents/overview), [loop control](https://ai-sdk.dev/docs/agents/loop-control)
- Stripe global availability — <https://stripe.com/global> (verify before billing work)

---

## 9. Next action

Start **Phase 0** (scaffold, schema, auth, design tokens) — see [`docs/06-ROADMAP.md`](docs/06-ROADMAP.md). The first demoable slice is *create notebook → draw → reload → export*, before any AI is wired.

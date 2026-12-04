# Status — v0.2 hybrid build

Last verified: 2026-12-04 23:57 (Asia/Dhaka)

## Verified

| Check | Result |
| --- | --- |
| `pnpm typecheck` | pass |
| `pnpm lint` | pass |
| `pnpm test` | 16 tests / 7 files pass |
| `pnpm build` | pass (Vinext, 30 routes) |
| `pnpm dev` smoke | `/` 200, `/login` 200, `/register` 200, `/api/health` 200 |
| Drizzle migration | `src/db/migrations/0000_youthful_skin.sql` (23 tables) |

`/dashboard` and `/notebook/:id` return 500 without `DATABASE_URL` — expected until env + Postgres are provisioned.

## Implemented

- **Auth:** Better Auth (email/password + Google), session cookie, sign-out, role from `ADMIN_EMAILS`.
- **Dashboard:** shelf, search, category filters, create notebook dialog (16 covers, custom cover upload, 17 templates with previews), rename/duplicate/delete, usage pill.
- **Workspace:** page sidebar, templates, canvas strokes/text/sticky/shapes, undo/redo, copy/paste, autosave with Saving/Saved, zoom, AI drawer, voice bar, share/export modal.
- **Agent:** streaming chat + write tools (`add_notes`, `draw_diagram`, `browse_web`), page summary context, provider selection, usage increment.
- **PDF/links:** upload route prepared for images; link preview route; agent accepts a file attachment (base64) for PDF questions.
- **Browser:** Browserbase session create/live view/close helpers + in-chat preview component.
- **Voice:** Fish Audio transcription route with quota counter + recorder bar.
- **Schedules:** CRUD-ish route, run-now, cron endpoint, run history; page-number collision fixed.
- **Sharing/export:** share token route, share page, export/share modal.
- **Billing:** manual bKash submission + admin approval flow (Stripe not yet).
- **Settings:** profile, locale, Bangla digits, theme.
- **Storage:** generic S3 (CloudHike) with private auth-proxied asset reads; R2 fallback; upload fails over to inline data URL only in dev.

## Deliberate deviations from the plan

1. **Better Auth instead of CloudHike Auth** (ADR-12). Working and portable; CloudHike Auth kept as an alternative.
2. **bKash manual first, Stripe next.** The UI and admin flow exist; Stripe products/webhooks are not wired.
3. **Server-side upload + proxy reads** instead of direct presigned PUT. Simpler and keeps the bucket private; presigned browser upload is a later optimization.
4. **AI gateway adapter added but not live-tested.** CloudHike is preferred when `AI_BASE_URL` + `AI_API_KEY` are set; direct keys are the fallback.

## Known gaps (next)

1. **Provision env + database**, run `pnpm db:migrate`, then exercise sign-up → create → draw → reload end to end.
2. **Quota atomicity:** checks and increments are separate queries. Add an atomic `assertAndConsume` (single upsert with `RETURNING used`) before AI/voice calls.
3. **Agent placement:** verify every write path goes through `placement.ts`; the scheduler currently writes directly.
4. **Scheduled tasks:** replace `/api/cron` + manual trigger with CloudHike Jobs schedules and HMAC verification.
5. **Share page cover:** custom covers are served by an authenticated asset route; public share pages need a signed/public cover path.
6. **Stripe:** checkout, portal, webhooks, entitlement reconciliation.
7. **E2E:** Playwright happy path (auth → notebook → draw → save → export → share) and one agent eval.

## How to run

```bash
cp .env.example .env.local     # fill DATABASE_URL, AUTH_SECRET, GOOGLE_*, S3_*, AI_*
pnpm install
pnpm db:migrate
pnpm dev
```

Minimum for auth-only local work: `DATABASE_URL` + `AUTH_SECRET` (16+ chars). Minimum for AI: `AI_BASE_URL` + `AI_API_KEY`, or one direct provider key. Minimum for uploads: the four `S3_*` values.

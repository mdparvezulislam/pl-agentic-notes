# 07 · Integrations, Environment & Deployment

> **Implementation status (v0.2, hybrid).** The running build uses **Better Auth** on CloudHike Postgres, **generic S3** (CloudHike Storage) with an R2 fallback, **CloudHike AI** when `AI_BASE_URL` is set (direct provider keys otherwise), and **manual bKash** payments. Stripe is the next billing step. The CloudHike Auth sections below are kept as the alternative-provider path; they are not required by the current code.

Everything external, in the order you should set it up, with the exact env names and the gotchas that cost hours.

---

## 1. Setup order (do it in this order)

1. **CloudHike project** (`pl-notebook-dev`) → deploy **Postgres**.
2. **Auth** (uses the project database) → enable Google provider.
3. **Storage** → add `http://localhost:*` and your dev origin to Allowed upload domains.
4. **AI models** (requires CloudHike Pro) → copy `AI_BASE_URL` / `AI_API_KEY`; open `GET /models` and pick model IDs.
5. **Redis** (rate limits, optional but recommended).
6. **Jobs** (schedules) → copy `JOBS_API_URL` / `JOBS_API_KEY`.
7. **Hosted App** for the worker (Docker) — can come after Phase 5.
8. **Browserbase** project + API key (external).
9. **Fish Audio** API key (external).
10. **Stripe** products/prices (external; eligibility caveat in §9).
11. **CloudHike Connect** developer app (for BYO). Create after the app has a stable prod URL.
12. Repeat 1–8 for `pl-notebook-prod` when you launch.

---

## 2. CloudHike

### 2.1 Postgres

| Env | Value |
| --- | --- |
| `DATABASE_URL` | `postgresql://…@…/app?sslmode=require` |

- `postgres.js`: `postgres(process.env.DATABASE_URL, { max: 5, idle_timeout: 20, prepare: false })` — `prepare: false` keeps compatibility with poolers.
- Free plan: 500 MB, sleeps after 6 h idle (wakes on first query, ~1 s). Pro: never sleeps.
- Backups: 3 days Free / 15 days Pro. Take a manual snapshot before launch.

### 2.2 Auth (CloudHike Auth — alternative; current build uses Better Auth)

| Env | Use |
| --- | --- |
| `AUTH_URL` | `https://…/api/auth-service/<slug>` (browser-safe) |
| `AUTH_PUBLISHABLE_KEY` | `x-api-key` header on every auth call (browser-safe) |
| `AUTH_SECRET_KEY` | admin endpoints only, server only |

Endpoints used: `POST /sign-up/email`, `POST /sign-in/email`, `GET /get-session`, `POST /sign-out`, social redirect `${AUTH_URL}/social/google?to=…`.

**Cookie pattern**

```ts
// src/lib/auth/session.ts
import { SignJWT, jwtVerify } from "jose";
const key = new TextEncoder().encode(process.env.AUTH_SECRET);

export async function issueSession(userId: string, chToken: string) {
  return new SignJWT({ uid: userId, ch: chToken })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(key);
}
export async function readSession(cookie?: string) {
  if (!cookie) return null;
  try { return (await jwtVerify(cookie, key)).payload as { uid: string; ch: string }; }
  catch { return null; }
}
```

Set cookie: `httpOnly: true, secure: NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60*60*24*30`.

Google: enable in CloudHike Auth → Providers → Google, add callback `<AUTH_URL>/callback/google`, and add every site origin (localhost + prod) under "Sites users can return to".

Gotchas:
- `get-session` returns 503 while storage is moving — retry once, then show a friendly error.
- Social sign-in is a **navigation**; the token arrives in the URL fragment. Read it client-side, POST it to `/api/auth/session` to set the cookie, then `history.replaceState` to clear the fragment.
- Passwords ≥ 8 chars; surface CloudHike's `{ message }` errors, translated.

### 2.3 Storage

| Env | Value |
| --- | --- |
| `S3_ENDPOINT` | bucket endpoint |
| `S3_REGION` | region string |
| `S3_BUCKET` | `proj-…` |
| `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | server only |

```ts
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export const s3 = new S3Client({
  endpoint: process.env.S3_ENDPOINT,
  region: process.env.S3_REGION,
  forcePathStyle: true,
  requestChecksumCalculation: "WHEN_REQUIRED", // critical for browser PUT
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY_ID!,
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
  },
});
```

- Key convention: `u/<userId>/<kind>/<uuid>.<ext>` (no user content in keys).
- Presign PUT with `ContentType` + `ContentLength`; presign GET with `ResponseContentDisposition` for downloads.
- CORS: add the exact origins in Storage → Settings → Allowed upload domains; `localhost:*` is already allowed in dev environments.
- Bucket is private; never expose access keys or public URLs.

### 2.4 AI models

| Env | Value |
| --- | --- |
| `AI_BASE_URL` | e.g. `https://…/v1` |
| `AI_API_KEY` | server only |
| `AI_MODEL_FAST` | e.g. `anthropic/claude-haiku-4.5` |
| `AI_MODEL_AGENT` | e.g. `anthropic/claude-sonnet-4.5` |
| `AI_MODEL_CHEAP` | e.g. `google/gemini-2.5-flash` |
| `AI_MODEL_VISION` | e.g. `google/gemini-2.5-flash` |

```ts
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
const cloudhike = createOpenAICompatible({
  name: "cloudhike",
  baseURL: process.env.AI_BASE_URL!,
  apiKey: process.env.AI_API_KEY!,
});
export const fast = cloudhike(process.env.AI_MODEL_FAST!);
```

- **Chat Completions only** — do not use the OpenAI Responses API.
- Free plan does not include AI models. Budget Pro ($10/mo, includes monthly credits).
- 20 req/min on Free, 300 on Pro; add app-side rate limits rather than relying on 429s.
- 5-minute request timeout; stop streaming early if the client disconnects (you pay for generated tokens).
- Verify model IDs at boot: `GET {AI_BASE_URL}/models`, cache 10 min, warn (dev) / fail (prod) on unknown IDs.

### 2.5 Jobs

| Env | Value |
| --- | --- |
| `JOBS_API_URL` | jobs base URL |
| `JOBS_API_KEY` | server only; also the HMAC key |
| `JOBS_TASK_SECRET` | shared bearer secret for our run-task endpoint (generate `openssl rand -hex 32`) |

- Create one schedule per task: `POST /schedules` with `{ name, cron, timezone: "Asia/Dhaka", url, headers, body, retries }`.
- Free: 5-min timeout, 50 000 runs/mo, 50 schedules/project, 15-min minimum interval. Pro: 60 min.
- Verify every inbound call: `x-cloudhike-signature: t=…,v1=HMAC_SHA256(JOBS_API_KEY, t + "." + rawBody)`, reject timestamps older than 300 s, and de-duplicate with `x-cloudhike-run-id`.
- Runs are delivered at least once — the idempotency key on `task_runs` is mandatory.
- Runs keep results 3 days (Free) / 7 days (Pro).

### 2.6 Hosted App (worker)

- Dockerfile at repo root; app listens on `0.0.0.0:$PORT`.
- Small (512 MB) is the minimum for Stagehand; Medium (1 GB) is safer once PDF/OCR lands.
- Turn on **Always on** (Pro) so the worker never sleeps mid-run.
- Only `PORT` is exposed; no volume needed.
- Deploy from GitHub or Docker; env vars pasted as `KEY=value` lines.
- Health endpoint `/api/health` returns `{ ok, role, version, checks:{db,storage,ai} }`.

---

## 3. Browserbase + Stagehand

| Env | Value |
| --- | --- |
| `BROWSERBASE_API_KEY` | project API key |
| `BROWSERBASE_PROJECT_ID` | project id |
| `BROWSERBASE_CONTEXT_REGION` | `ap-southeast-1` (default) |

**Session launch**

```ts
const browser = await browserbase.launch({
  apiKey: process.env.BROWSERBASE_API_KEY!,
  region: "ap-southeast-1",
  keepAlive: true,              // required to survive request/connection boundaries
  timeout: 600,
  browserSettings: { blockAds: true, solveCaptchas: true, viewport: { width: 1280, height: 800 } },
  userMetadata: { userId, runId },
});
const stagehand = await Stagehand.create({ browser, model: { generate: generateWithCloudHike } });
```

**Live view**

```ts
const { debuggerFullscreenUrl } = await bb.sessions.debug(session.id);
const liveUrl = `${debuggerFullscreenUrl}&navbar=false`;
```

Iframe: `sandbox="allow-same-origin allow-scripts"`, `allow="clipboard-read; clipboard-write"`, `pointer-events:none` for watch-only; remove it for take-control. Listen for `message === "browserbase-disconnected"`.

**Close**

`POST https://api.browserbase.com/v1/sessions/{id}` with `{ status: "REQUEST_RELEASE" }`, or `browser.close()`. With `keepAlive: true`, `browser.close()` is what actually ends it.

Gotchas:
- **`keepAlive: true` is a Startup-plan feature.** Without it, any CDP disconnect (function return, process exit) kills the session — acceptable only for single-request research, and it disables take-control across requests.
- **Cost/plan trap:** a $20–99 Browserbase tier plus model tokens can dominate the monthly bill. Two mitigations, decide before Phase 7:
  1. **Single-request mode** on a lower tier: the worker runs the whole browser task in one request (≤ 5 min) and keeps the live view open only during that window; "Take control" works, but the run cannot pause for hours.
  2. **CloudHike Cloud Computer** as an alternative provider (REST actions, live preview iframe, native takeover, $0.10/hr Basic): cheaper for interactive sessions, but no Browserbase stealth/proxies/contexts. Wrap the provider behind a `BrowserProvider` interface so both can be swapped.
- Stagehand validates model names against five providers and has **no baseURL**. To bill through CloudHike, pass a `generate` callback (OpenAI-compatible JSON-schema call); otherwise omit `model` to use Browserbase Model Gateway.
- Live view URLs expire after ~1 hour; refresh before handing them out again.
- Concurrency is plan-limited; queue before failing.
- `recordSession`/`verified` may be gated by plan.

---

## 4. Fish Audio

| Env | Value |
| --- | --- |
| `FISH_API_KEY` | server only |
| `FISH_ASR_MODEL` | `transcribe-2-pro` |
| `FISH_API_URL` | `https://api.fish.audio` (overridable) |

**File transcription (v1)**

```ts
const form = new FormData();
form.append("audio", new Blob([bytes], { type: "audio/webm" }), "clip.webm");
form.append("language", "bn");
form.append("diarize", "false");
form.append("tag_audio_events", "false");

const res = await fetch(`${process.env.FISH_API_URL}/v1/asr`, {
  method: "POST",
  headers: { Authorization: `Bearer ${process.env.FISH_API_KEY}`, model: "transcribe-2-pro" },
  body: form,
});
```

- `model` is an **HTTP header**, not a form field; a typo silently falls back to `transcribe-1`.
- WebM/Opus from `MediaRecorder` is supported by the Pro models — no conversion needed.
- 60-minute max, 60-second max per realtime turn, compressed audio recommended.
- Node's built-in `fetch` waits max 5 minutes; use `undici` with a longer dispatcher for long files (our clips are short, so fine).
- Errors: branch on `code` (`invalid_audio`, `audio_too_short`, `429` concurrency, 5xx retry).
- **Realtime**: `wss://api.fish.audio/v1/asr/realtime`, MessagePack frames, `transcribe-stream-1/2`. Browser-direct requires a short-lived `ek-fish-` token minted server-side; `transcribe-stream-2` needs a server relay. Plan: file API first, relay on the worker later.
- Pricing: `transcribe-stream-1` $0.36/session-hour; `transcribe-stream-2` $0.26 (launch $0.12 through 2026-12-31). Meter minutes.

---

## 5. Stripe

| Env | Value |
| --- | --- |
| `STRIPE_SECRET_KEY` | server only |
| `STRIPE_WEBHOOK_SECRET` | `whsec_…` |
| `STRIPE_PRICE_MONTHLY` | `price_…` ($5/mo) |
| `STRIPE_PRICE_YEARLY` | `price_…` ($39.99/yr) |
| `STRIPE_PORTAL_CONFIG_ID` | optional |

- Checkout: `mode: "subscription"`, `customer` reused, `success_url` → `/dashboard/billing?checkout=success`, `cancel_url` → `/pricing`.
- Portal: `billingPortal.sessions.create({ customer, return_url })`.
- Webhook: raw body (`await req.text()`), `stripe.webhooks.constructEvent`, handle `checkout.session.completed`, `customer.subscription.created/updated/deleted`, `invoice.payment_failed`.
- Idempotency: store `event.id` in `audit_logs` (or a `webhook_events` table) before processing.
- Grace period: `past_due` keeps access for 3 days, then downgrade.
- Nightly reconciliation: `subscriptions.list({ status: "all" })` diff against DB.

> **⚠ Bangladesh eligibility.** Stripe's supported-country list has historically excluded Bangladesh; merchants usually need a foreign entity (US/UK/SG) plus a matching bank account. Verify at `stripe.com/global` **before** building billing. If unavailable, launch with manual **bKash Send Money** (Phase 10 optional) and/or a merchant-of-record (Paddle, Lemon Squeezy). That is exactly why `PaymentProvider` is an interface and entitlement logic never imports Stripe types.

---

## 6. CloudHike Connect (BYO backend)

| Env | Value |
| --- | --- |
| `CLOUDHIKE_CLIENT_ID` | `cha_…` (developer app) |
| `CLOUDHIKE_CLIENT_SECRET` | `chs_…` (server only, shown once) |
| `CLOUDHIKE_CONNECT_URL` | `https://cloudhike.dev/connect` |
| `CLOUDHIKE_API_URL` | `https://cloudhike.dev/api` |
| `ENCRYPTION_KEY` | 32-byte base64 for AES-256-GCM |

Flow:
1. `GET /api/connect/start` → random `state` in a signed cookie → redirect to `${CONNECT_URL}?client_id&redirect_uri&state`.
2. User allows → `${redirect_uri}?code&state`.
3. Verify state → `POST ${API_URL}/connect/token` with `{ code, redirect_uri, client_id, client_secret }` → `{ access_token, mcp_url, api_url }`.
4. Encrypt token, upsert `connections`, then `GET ${API_URL}/v1/projects/{id}/env` to detect services.
5. Status scan: Postgres / Storage / AI / Jobs present? Store `services` jsonb with `ready | missing | error`.
6. Disconnect: delete local row + tell the user to revoke in CloudHike Settings → API & apps → Connected apps.

Security: the token can create projects and read `.env` (including secrets) on the user's workspace. Treat it like a password: encrypted at rest, never logged, never sent to the browser, scoped use (status checks only in v1), and a visible disconnect.

**v1 scope:** Connect verifies services, unlocks platform limits, and can route AI requests to the user's `AI_BASE_URL`/`AI_API_KEY`. It does **not** move notebook rows or files into their project. Full data-plane routing and a self-host image are later options — see ADR-11.

External keys the user must supply themselves (show "needs a key from …" in the status matrix):
- Browserbase → `browserbase.com` dashboard.
- Fish Audio → `fish.audio` developer settings.
- Google OAuth (if they use their own) → Google Cloud Console.

---

## 7. Redis, observability, email

| Env | Purpose |
| --- | --- |
| `REDIS_URL` | rate limits, agent run locks, SSE fan-out, session cache |
| `SENTRY_DSN` | errors (web + worker) |
| `POSTHOG_KEY` / `POSTHOG_HOST` | product analytics |
| `RESEND_API_KEY` (or CloudHike Email) | share invites, receipts |

If Redis is absent, fall back to an in-memory limiter per instance (acceptable for single-instance worker, not for Vercel).

---

## 8. `.env.example`

See [`../.env.example`](../.env.example) — the full contract, grouped and commented.

---

## 9. Webhooks and internal endpoints

| Endpoint | Auth | Body | Notes |
| --- | --- | --- | --- |
| `POST /api/webhooks/stripe` | Stripe signature | Stripe event | raw body |
| `POST /api/jobs/run-task` | `Authorization: Bearer JOBS_TASK_SECRET` + `x-cloudhike-signature` | `{ taskId }` | worker; idempotent |
| `POST /api/jobs/extract-document` | same | `{ documentId }` | worker |
| `POST /api/internal/agent/stream` | `Authorization: Bearer <run JWT>` | `{ threadId, notebookId, pageId, message, attachments, mode }` | worker SSE |
| `POST /api/internal/browser/:runId/resume` | run JWT | `{}` | resumes after takeover |
| `POST /api/connect/callback` | state cookie | `?code&state` | exchanges token |
| `GET /api/health` | none | — | `{ ok, role, version, checks }` |

---

## 10. Deployment runbook

### 10.1 Local → GitHub

```bash
pnpm install
pnpm typecheck && pnpm lint && pnpm test
git init && git add . && git commit -m "feat: initial scaffold"
gh repo create pl-agentic-notebook --private --source=. --push
```

### 10.2 Vercel (web)

```bash
vercel link
vercel env pull .env.local          # or paste in dashboard
vercel --prod
```

- Framework preset: Next.js (Vinext uses the Next output); Node 22.x.
- Set `APP_ROLE=web`, `NEXT_PUBLIC_APP_URL=https://<prod>` (no trailing slash).
- Add every server env from `.env.example` (not the worker-only ones unless needed).
- Stripe webhook URL: `https://<prod>/api/webhooks/stripe`.
- If using Deployment Protection, add a bypass for automation before wiring webhooks.

### 10.3 CloudHike (worker)

```bash
docker build -t pl-notebook-worker .
# push to GHCR or use CloudHike "Web App (GitHub)" with Dockerfile detection
```

- Hosted App → Docker (or GitHub with `Dockerfile`), port from `PORT`.
- `APP_ROLE=worker`, `WORKER_PUBLIC_URL=https://<worker-host>`, `APP_URL=https://<prod>`.
- Always on; Small (512 MB) minimum, Medium for OCR.
- Verify `curl https://<worker>/api/health`.

### 10.4 Wire the two together

1. Web env: `WORKER_PUBLIC_URL`, `AGENT_SIGNING_KEY` (same value on both), `JOBS_TASK_SECRET` (same on both + CloudHike schedule headers).
2. Worker env: `APP_URL` for CORS allowlist.
3. CloudHike Jobs: create schedules pointing at `https://<worker>/api/jobs/run-task`.
4. Update CloudHike Connect app callbacks: `https://<prod>/api/connect/callback` (+ localhost dev).
5. Update Google OAuth return sites with the prod origin.
6. Re-run migrations against prod: `DATABASE_URL=<prod> pnpm db:migrate`.

### 10.5 Smoke tests (prod, fresh account)

- [ ] Sign up, verify session cookie is `HttpOnly` + `Secure`.
- [ ] Create notebook, draw, reload, export PDF.
- [ ] Agent write, Keep, undo once.
- [ ] Upload 2 MB Bangla PDF → ask a question → citation.
- [ ] Browser research → preview → close.
- [ ] Schedule a task 5 minutes out → run appears in history.
- [ ] Stripe test checkout → plan badge changes.
- [ ] Share link in incognito.
- [ ] 360 px viewport, no overflow.

---

## 11. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Browser upload fails with CORS | origin missing in Storage settings | add exact origin, no path/trailing slash |
| Presigned PUT 403 | checksum signed into URL | `requestChecksumCalculation: "WHEN_REQUIRED"` |
| Auth 503 | DB moving/asleep | retry once, wake DB, check CloudHike status |
| AI 402 | credits/spend cap | top up; check model prices |
| AI 429 | 20/min Free limit | queue + backoff; upgrade |
| Agent stops at 20 steps | default `stopWhen` | set explicit `isStepCount(n)` |
| Browser session dies immediately | `keepAlive` false + connection closed | enable keepAlive (Startup plan) |
| Stagehand "Unsupported model" | bare model name / wrong provider | use `provider/model`, pin SDK |
| Stagehand can't reach CloudHike | no baseURL support | use `model: { generate }` callback |
| Fish returns no speaker markers | wrong `model` header casing | exact `transcribe-2-pro` |
| Fish 413 | uncompressed long audio | send MP3/Opus, < 60 min |
| PDF text empty | scanned PDF | OCR path / vision model |
| PDF extraction OOM | huge PDF | 5 MB cap, stream, page limit |
| SSE dies at 60 s | Vercel Hobby / proxy timeout | worker direct + heartbeat comments |
| Worker 502 after idle | app slept | enable Always on |
| Webhook 400 | body parsed before signature | use raw text |
| Jobs never fire | schedule paused / project limit | check `lastError`, plan limits |

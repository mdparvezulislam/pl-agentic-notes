# 08 · Security, Quotas & Unit Economics

## 1. Assets and actors

| Asset | Why it matters |
| --- | --- |
| Notebook content (notes, PDFs, handwriting) | Private study/company material; may contain personal data |
| Account + billing state | Money and access |
| CloudHike Connect token | Can create projects and read `.env` (secrets) on the user's workspace |
| Provider keys (AI, Browserbase, Fish, Stripe) | Direct financial loss if leaked |
| Browser contexts | Logged-in sessions to third-party sites |
| Admin role | Can grant plans and read payment data |

Actors: anonymous visitor, free user, paid user, malicious user, compromised account, external attacker, and **untrusted content** (PDFs, web pages) that can try to steer the agent.

---

## 2. Threat model and controls

| # | Threat | Control |
| --- | --- | --- |
| 1 | IDOR: read another user's notebook/page/asset | Every query scoped by `user_id`; `getNotebookOrThrow` returns 404 (not 403) on mismatch; share tokens are the only exception and are read-only by default |
| 2 | XSS via note content / link cards / agent markdown | React escaping; no `dangerouslySetInnerHTML` for user content; markdown rendered by our own renderer (no raw HTML); link cards only allow `http/https`; CSP |
| 3 | Stolen session cookie | `HttpOnly`, `Secure`, `SameSite=Lax`, 30-day expiry, JWT signed with `AUTH_SECRET`; rotate secret = invalidate all |
| 4 | Auth token leakage to client | CloudHike bearer token only inside the encrypted JWT cookie; never in `localStorage` or `NEXT_PUBLIC_*` |
| 5 | Upload abuse (malware, oversized, wrong type) | Presigned PUT with content-length + content-type; HEAD verification; 5 MB PDF / 2 MB image caps; extension + magic-byte check; no execution; private bucket |
| 6 | Signed URL sharing | 1-hour expiry; download URLs set `Content-Disposition`; never expose bucket keys |
| 7 | Prompt injection (PDF/web/page text) | Content is data; system prompt says so; tools are allowlisted; no destructive tools; no secret-reading tool; high-risk actions require UI confirmation |
| 8 | SSRF via browser/fetch tools | Browser navigation allowlist (http/https, block localhost, RFC1918, link-local, metadata IPs); no generic `fetch_url` tool |
| 9 | Agent deletes content | `delete_elements` capped and confirmable; no `delete_notebook` tool; scheduled runs cannot delete |
| 10 | Runaway agent cost | Step cap, wall-clock cap, token cap, per-user rate limit, plan quotas |
| 11 | Quota bypass via API | Server-side `assertPlanAllows()` in every relevant route; client checks are UX only |
| 12 | Webhook forgery | Stripe signature; CloudHike HMAC + timestamp window; constant-time compare; idempotency |
| 13 | Connect token compromise | AES-256-GCM at rest, never logged, decrypt only for status calls, revocable, least privilege |
| 14 | Admin escalation | `role` set only from `ADMIN_EMAILS` at login; admin routes require `role==='admin'`; every admin action audited |
| 15 | Dependency supply chain | `pnpm audit` in CI, lockfile committed, `--frozen-lockfile`, no postinstall scripts without review |
| 16 | DoS / scraping free tier | Rate limits per IP + user, Cloudflare/Vercel WAF, bot checks on sign-up, device fingerprint for free-tier abuse |
| 17 | Data exfiltration through browser agent | Browser sessions are per user; never load another user's context; block `file://`, `chrome://`; no downloads to shared paths |
| 18 | Secret in logs | Structured logging with redaction; never log headers, tokens, document text |
| 19 | CSRF on state-changing routes | SameSite=Lax + `Origin` check on POST/PATCH/DELETE; no GET mutations |
| 20 | Tenant mixing in worker | Worker re-reads user/plan from DB; signed token contains userId but is never the only check |

### Headers (web)

```
Content-Security-Policy: default-src 'self'; img-src 'self' data: blob: https:;
  script-src 'self' 'unsafe-inline' https://*.posthog.com;
  connect-src 'self' https://*.cloudhike.dev https://*.browserbase.com https://api.fish.audio https://*.posthog.com https://*.sentry.io;
  frame-src https://browserbase.com https://*.browserbase.com; style-src 'self' 'unsafe-inline'; font-src 'self' data:;
Strict-Transport-Security: max-age=63072000; includeSubDomains
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: microphone=(self), camera=(), geolocation=()
```

Adjust `connect-src`/`frame-src` when the live view domain differs. CSP is report-only for one week before enforcing.

### AI-specific rules

1. The model never receives `user_id`, API keys, internal URLs or other users' data.
2. Tool arguments are zod-validated; unknown fields stripped; IDs re-checked against the current user.
3. Tool results are truncated (≤ 4 000 chars) and labelled as untrusted when they come from web/PDF.
4. Write tools are disabled in `chat` mode and for shared view links.
5. Scheduled runs use a service token tied to one task; scope is that user's notebooks only.
6. Any tool that spends money (browser, OCR, long generation) checks the quota **before** the external call.
7. Log `tool_name`, duration, token counts — never arguments containing user text.

---

## 3. Quota enforcement

### 3.1 Counters

`usage_events` is the ledger (auditable). For fast checks, maintain atomic counters:

```sql
CREATE TABLE usage_counters (
  user_id text NOT NULL,
  period  text NOT NULL,          -- YYYY-MM in Asia/Dhaka
  kind    text NOT NULL,          -- ai_action | ai_page | document | browser_minute | voice_minute
  used    numeric NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, period, kind)
);
```

`assertAndConsume(user, kind, amount)`:

```ts
await db.transaction(async (tx) => {
  const limit = limitFor(user.plan, kind);            // byo → Infinity (safety caps still apply)
  const row = await tx.execute(sql`
    INSERT INTO usage_counters (user_id, period, kind, used)
    VALUES (${user.id}, ${period}, ${kind}, ${amount})
    ON CONFLICT (user_id, period, kind)
    DO UPDATE SET used = usage_counters.used + ${amount}, updated_at = now()
    RETURNING used`);
  if (row.used > limit) throw new QuotaError({ kind, limit, used: row.used });
  await tx.insert(usageEvents).values({ ... });        // ledger, source platform|byo
});
```

- The upsert + check in one transaction prevents the classic "10 parallel requests all pass" overspend.
- Counter reset is implicit: new `period` = new row.
- Refunds (failed run) insert a negative ledger row and decrement the counter, flagged `meta.refund = true`.
- A nightly job recomputes counters from the ledger and repairs drift.

### 3.2 Where each check runs

| Action | Check | Amount |
| --- | --- | --- |
| Create notebook | `notebooks` count | 1 |
| AI chat turn | `ai_action` | 1 (charged on first token) |
| AI write | `ai_action` + `ai_page` | 1 + pages touched |
| PDF upload | `document` + storage | 1 |
| Browser session | `browser_minute` | pre-authorise 5 min, settle actual |
| Voice | `voice_minute` | pre-authorise 1 min, settle actual |
| Schedule create | `schedules` count | 1 |
| Export ZIP | storage/CPU cap | free |

### 3.3 Plan table (single source: `src/lib/plans.ts`)

Keep limits in code, not in the DB, so a deploy is the only way to change them. Show them in the pricing page from the same object.

---

## 4. Unit economics

> All numbers are **assumptions to verify**, not quotes. Update after the first 100 runs with real `agent_runs.costUsd`.

### 4.1 Assumptions

| Item | Assumption |
| --- | --- |
| CloudHike AI markup | provider price + 20 % |
| Cheap chat model | $0.30/M in, $2.50/M out (Gemini Flash class) |
| Fast model | $1/M in, $5/M out (Haiku class) |
| Agent model | $3/M in, $15/M out (Sonnet class) |
| Chat turn | 3 000 in, 400 out on fast model |
| Write run | 8 000 in, 1 500 out on agent model |
| Browser | $0.12 / browser-hour + ~15k Stagehand tokens/session |
| Fish ASR | $0.36 / session-hour (file) |
| Storage | $0.08 / GB-month |
| Stripe | 2.9 % + $0.30 per charge |

### 4.2 Per-action cost

| Action | Calculation | Cost |
| --- | --- | --- |
| Chat turn (fast) | (3k×$1 + 0.4k×$5)/1M × 1.2 | **$0.006** |
| Chat turn (cheap) | (3k×$0.30 + 0.4k×$2.50)/1M × 1.2 | **$0.0023** |
| Write run (1 page) | (8k×$3 + 1.5k×$15)/1M × 1.2 | **$0.056** |
| Write run (3 pages) | +2 × 2k in / 1k out | **$0.10** |
| PDF ingest (20 pages) | extraction ~free + summary 20k in / 600 out cheap | **$0.009** |
| PDF Q&A | 6k in / 500 out cheap | **$0.003** |
| Browser 5 min | 5/60×$0.12 + 15k tokens (~$0.006) | **$0.016** |
| Voice 10 min | 10/60×$0.36 | **$0.06** |

### 4.3 Plan margin (as specified)

| Plan | Revenue/mo | Typical usage | Cost/mo | Gross margin |
| --- | --- | --- | --- | --- |
| Free | $0 | 5 chats (fast), 10 voice min, 1 PDF | $0.10 | **−$0.10** |
| Monthly $5 | $5.00 | 300 chats (cheap), 20 pages, 30 browser min, 120 voice min, 20 PDFs | $2.82 | **$1.73 (35 %)** after Stripe |
| Yearly $39.99 | $3.33 | 400 chats (cheap), 30 pages, 45 browser min, 180 voice min, 30 PDFs | $4.12 | **−$0.79 (−24 %)** before fees |

The yearly plan as specified is **underwater** if someone uses all caps. Fixes, in order of preference:
1. Cap voice at 90/120 min (monthly/yearly): saves $0.18 / $0.36 per maxed user.
2. Keep the cheap model as the chat default (already assumed above; saves ~$1.10 vs fast on monthly).
3. Price yearly at **$49.99** (still "2 months free" vs $5×12) — brings a maxed yearly user to roughly break-even.
4. Add a fair-use throttle after 60 % of any cap (soft warning, slower queue).

Recommended adjusted caps: chat 250/300, pages 20/30 (keep), browser 30/45, voice **90/120**, PDF 20/30. Recompute after beta.

### 4.4 Fixed monthly infrastructure

| Item | Cost |
| --- | --- |
| CloudHike Pro (AI + 10 projects + always-on) | $10 |
| Worker app Small, always on | ~$5.84 |
| Vercel Pro (needed for duration/analytics) | $20 |
| Browserbase (starter/developer tier) | $20–99 |
| Domain + email | ~$2 |
| Sentry/PostHog | $0 (free tiers) |
| **Total** | **~$58–137 / month** |

Break-even at the $5 plan: **~35–85 paying users** (fixed $58–137 ÷ ~$1.6 margin), before your time. At 2.5 % conversion that is roughly **1,400–3,400 sign-ups** — which is why the yearly price and voice cap must be fixed before spending on acquisition.

### 4.5 Cost guardrails

- Hard caps in code; no plan can exceed 3× its AI-page cap in a day.
- Per-user daily spend ceiling ($0.50 free, $2 paid) with a friendly pause.
- Alert at 70 % of monthly CloudHike credits; auto-degrade to cheap models.
- Cache summaries and document answers per thread; never re-summarise on every message.
- Stagehand action caching where safe; reuse browser contexts.
- Reap idle browser sessions aggressively (2 min).

---

## 5. Abuse prevention

| Abuse | Detection | Response |
| --- | --- | --- |
| Multiple free accounts | Email domain + device fingerprint + IP velocity | Limit to 1 free plan per device; require email verification |
| Free-tier AI farming | Usage anomalies (> 5 actions/day free) | Hard stop, upgrade prompt |
| Browser used for scraping/spam | Domain allowlist + per-user minutes + rate limit | Suspend browser tool, review |
| Prompt-injection attacks | Tool-call patterns (mass delete, secret requests) | Refuse + audit log |
| Uploading illegal/abusive content | Report flow, hash matching later | Manual review, account action |
| Payment fraud (Stripe) | Radar rules, 3DS, velocity | Block, refund, revoke |

Terms of service must prohibit scraping behind logins, spamming, and reselling AI output as a service. Keep a takedown email.

---

## 6. Observability

### SLOs

| SLO | Target |
| --- | --- |
| Web availability | 99.5 % monthly |
| Autosave success | 99.9 % |
| Agent run success (non-user error) | ≥ 97 % |
| p95 agent first token | < 3 s |
| p95 PDF answer (ready doc) | < 8 s |
| Worker health | 99.5 % |

### Alerts

- 5xx rate > 2 % for 5 min.
- Agent error rate > 5 % for 15 min.
- Browser session failure > 10 % / hour.
- CloudHike AI 402/429 spike.
- Stripe webhook failures > 0 for 10 min.
- Job runs `failed` > 3 in an hour.
- p95 autosave > 1 s.
- Daily AI spend > 120 % of 7-day average.

### Logging

Structured JSON: `ts, level, route, userIdHash, runId, durationMs, status, errorCode`. Never content. Client errors go to Sentry with `notebookId` hashed.

---

## 7. Backup, restore, retention

| Data | Backup | Restore test |
| --- | --- | --- |
| Postgres | CloudHike daily (3/15/30 days) + manual pre-release snapshot | Quarterly: restore to a branch, run smoke tests |
| Storage | Versioning if available; otherwise nightly key listing | Restore 10 random objects |
| Agent messages | 90-day retention | Not backed up (derived) |
| Secrets | Password manager + Vercel/CloudHike env export | On-call runbook |

Account deletion: revoke sessions → delete storage objects → delete DB rows (cascade) → delete Browserbase context → audit log entry. Target < 24 h.

Export: user can download all notebooks (ZIP of PDFs + JSON of elements) on request.

---

## 8. Incident response (lightweight)

1. **Detect** (alert/Sentry/user report) → acknowledge in 15 min.
2. **Contain** (disable the affected tool/route via env flag, rotate key if leaked).
3. **Assess** (which users/data, cost impact).
4. **Fix + verify** (deploy, smoke test).
5. **Communicate** (status page/email if user data or > 30 min outage).
6. **Post-mortem** within 48 h: timeline, cause, prevention, owner.

Kill switches (env flags, default on):
`AGENT_WRITES_ENABLED`, `BROWSER_ENABLED`, `VOICE_ENABLED`, `SCHEDULER_ENABLED`, `SIGNUPS_ENABLED`.

---

## 9. Launch security checklist

- [ ] Every route has auth + ownership + zod validation
- [ ] Direct API calls by a free user are blocked at every quota gate
- [ ] `NEXT_PUBLIC_*` audited (no keys)
- [ ] Cookie flags verified in prod (DevTools)
- [ ] CSP enforced (after a week of report-only)
- [ ] Presigned upload rejects wrong MIME and oversize
- [ ] Webhook signature + replay tests
- [ ] Agent prompt-injection eval passes
- [ ] Browser tool blocks private IPs and `file://`
- [ ] Connect token encrypted; decrypt only server-side; disconnect works
- [ ] Admin route inaccessible to normal users
- [ ] Rate limits active on auth, AI, upload, browser
- [ ] Sentry scrubbing rules for text/tokens
- [ ] Dependency audit clean (no high/critical)
- [ ] Backup restored once successfully
- [ ] Kill switches tested

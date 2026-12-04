# 01 · Product Plan

## 1. Vision

**"A notebook that thinks with you — in Bangla, on any device, at a price a Bangladeshi student can afford."**

Most note apps are either static paper (GoodNotes) or chat-first (NotebookLM). PL Agentic Notebook combines a real paper workspace with an agent that can *act inside the page* — write aligned notes, draw diagrams, read your PDF, browse the live web, and keep working on a schedule.

### Target users (in order)

| # | Persona | Job to be done | What matters |
| --- | --- | --- | --- |
| 1 | **HSC / SSC student** | Turn a lecture, a PDF or a YouTube class into exam-ready notes; practise CQ/MCQ | Bangla, low-end Android, cheap, offline-ish |
| 2 | **University student / researcher** | Read papers, summarize, keep a research log with sources | Citations, PDF handling, export |
| 3 | **Teacher** | Prepare lecture sheets, diagrams, question banks; share with students | Templates, sharing, print quality |
| 4 | **Creator / indie builder** | Plan content, projects, ideas; daily automated research | Scheduler, web research, canvas |
| 5 | **General user** | Personal notes, budgets, plans, quick AI answers | Speed, simplicity |

### Jobs we explicitly solve

- "আমি লেকচারের কথা বলে নোট বানাতে চাই" → voice note → structured notes.
- "এই PDF থেকে প্রশ্ন হবে, সাপোর্টিং নোট লিখে দাও" → PDF Q&A + notes with page citations.
- "আজকের দাম/খবর/ট্রেন্ড নোট করো" → live web research with sources.
- "প্রতিদিন সকালে আমার জন্য নোট তৈরি হয়ে থাকুক" → scheduled agent.
- "এই লেখাটা সহজ বাংলায় বুঝিয়ে দাও" → AI cursor explanation as a sticky note.

### Why this wins locally

1. **Bangla + English mixed (Banglish)** input and output, not translation.
2. **Pen-first**, not chat-first: the agent writes *on the page*, aligned, never covering content.
3. **NCTB-aware templates** (CQ, MCQ, lecture sheet, formula sheet) — no global competitor ships these.
4. **bKash-friendly pricing** (planned local fallback) and a generous free tier.
5. **Own-backend option** via CloudHike Connect for power users and institutions.

---

## 2. Scope

### In scope for v1 (public launch)

- Auth (email/password + Google), onboarding, profile.
- Notebook shelf: create, rename, duplicate, delete, cover, category, search, sort.
- 17 page templates across Basic / Planners / Creators / Learning / Developers.
- Workspace: pages, zoom, pan, pen/pencil/highlighter/eraser, shapes, lasso, text, sticky, image/file, table, link card, code, equation, lists.
- Autosave, undo/redo, copy/paste, page thumbnails, duplicate/delete/reorder pages.
- AI agent: chat + write-to-notebook, tool loop, preview/keep/discard, suggestions, selection popover.
- PDF upload (≤5 MB) + question answering with citations + note writing.
- Browserbase research with live preview, take control, expand, CAPTCHA/login handoff.
- Scheduled tasks + run history + pause/resume/delete.
- Voice notes (VAD + transcription).
- AI cursor (explain / ask).
- Share (link + email invite, view/edit) and export (PDF, PNG, ZIP).
- Plans, Stripe checkout/portal/webhooks, quotas, upgrade dialogs.
- Settings incl. CloudHike Connect (BYO backend) with service status.
- Dark mode, responsive down to 360 px, keyboard shortcuts.

### Out of scope for v1 (deliberately)

- Real-time multi-user collaboration (CRDT/Yjs) — schema is compatible, not implemented.
- Native mobile apps (PWA only).
- Marketplace / community templates.
- Offline-first sync engine (we do optimistic UI + autosave, not full offline conflict resolution).
- Audio/video note recording beyond transcription.
- Teams/organisations, SSO, SCIM.
- Automated bKash verification (manual admin approval only, Phase 10 optional).
- Public API / developer platform.

### Later candidates

OCR for handwriting search, semantic search over all notebooks, flashcard/SRS generation, print-perfect CQ sheets, Bengali TTS read-back, classroom mode, template marketplace, Yjs collaboration, mobile share-sheet capture.

---

## 3. Feature inventory

Priority: **P0** = launch blocker, **P1** = launch good-to-have, **P2** = post-launch.
Phase numbers refer to [`06-ROADMAP.md`](06-ROADMAP.md).

| Area | Feature | P | Phase |
| --- | --- | --- | --- |
| Auth | Email/password, Google, session cookie, sign-out, account delete | P0 | 1 |
| Shelf | Grid, greeting, search, category tabs, empty state | P0 | 1 |
| Shelf | Create notebook dialog, 16 covers, custom cover upload, template picker + preview | P0 | 1 |
| Shelf | 3-dot menu: rename, duplicate, delete, share, export | P0 | 1 |
| Canvas | A4 paper pages, 17 templates, zoom 25–400 %, pan | P0 | 2 |
| Canvas | Pressure pen, pencil texture, highlighter, eraser (stroke/pixel), 3D tray | P0 | 2 |
| Canvas | Text box (Bangla/English fonts), sticky notes, shapes, lasso | P0 | 2 |
| Canvas | Undo/redo, copy/paste, delete, multi-select, alignment nudge | P0 | 3 |
| Canvas | Autosave 1.5 s debounce + "Saving…/Saved", restore on reload | P0 | 3 |
| Canvas | Page thumbnails, add/duplicate/delete/reorder, change template | P0 | 3 |
| Media | Image upload + resize/rotate; file card download | P0 | 4 |
| Insert | Table, link/video preview, code block, KaTeX equation, ordered/unordered/checklist | P0 | 4 |
| Share | Public view link, editable link, email invite, permission switch | P0 | 4 |
| Export | Current page PNG/PDF, all pages ZIP, whole notebook PDF, progress modal | P0 | 4 |
| AI | Agent sidebar, streaming, suggestions, page context refresh | P0 | 5 |
| AI | Write to notebook with tools, free-space placement, auto page, preview/keep/discard, one undo step | P0 | 5 |
| AI | Reply toggle (chat vs write), selection → add/ask | P1 | 5 |
| AI | Diagram generation (flowchart, mindmap, cycle) | P1 | 5 |
| PDF | Upload ≤5 MB, extract, summary, Q&A with citations, write notes | P0 | 6 |
| Browser | Session, live iframe, take control, expand, close, idle timeout, context persistence | P0 | 7 |
| Browser | Login/CAPTCHA detection + user handoff | P0 | 7 |
| Scheduler | CRUD, cron + timezone, pause/resume, run now, history | P0 | 8 |
| Scheduler | Dashboard agent can create schedules via generative UI form | P1 | 8 |
| Voice | Record, waveform, pause/resume/stop, VAD, transcript → page | P0 | 10 |
| Cursor | Select elements → Explain (sticky) / Ask AI (attached to chat) | P0 | 10 |
| Billing | Stripe checkout, portal, webhooks, entitlements, upgrade dialogs | P0 | 9 |
| Billing | Usage meters per plan; fair-use caps; BYO unlock | P0 | 9 |
| Settings | Profile, appearance, notifications, billing, connections, danger zone | P0 | 9 |
| Connect | CloudHike Connect OAuth, token storage, service status matrix | P1 | 9 |
| Marketing | Landing page, demo, pricing, FAQ, changelog | P1 | 11 |
| Admin | User lookup, usage, manual plan grant; bKash approvals (optional) | P1 | 9/11 |

---

## 4. Plans, metering and limits

### Tiers

| | **Free** | **Monthly** | **Yearly** |
| --- | --- | --- | --- |
| Price | $0 | **$5 / month** | **$39.99 / year** (best value, badge) |
| Notebooks | 2 | Unlimited | Unlimited |
| AI actions (agent turns) | **5 / month** | 300 / month fair use | 400 / month fair use |
| AI page writes | — | **20 / month** | **30 / month** |
| PDF documents | 1 (≤5 MB) | 20 / month | 30 / month |
| Browser research | — | 30 min / month | 45 min / month |
| Voice transcription | 10 min / month | 120 min / month | 180 min / month |
| Scheduled tasks | — | 5 | 10 |
| Storage | 50 MB | 2 GB | 3 GB |
| Export | page PNG/PDF | all + ZIP | all + ZIP |
| CloudHike Connect (BYO backend) | **Unlocks all limits** | Unlocks | Unlocks |

> The public pricing page shows the three headline limits only (notebooks, AI pages/uses, price). The table above is the internal entitlement matrix and is enforced by `lib/quotas.ts`.

### Definitions (must match UI copy)

- **AI action** — one completed agent run that produces at least one token of output (chat reply or write). A failed run with no output is not charged; a user abort after the first token is charged.
- **AI page** — each distinct page the agent writes elements to during a run. Writing 3 pages in one run consumes 3 AI pages but 1 AI action.
- **Browser minute** — wall-clock while a Browserbase session is `running`, rounded up per minute.
- **Voice minute** — audio seconds sent to Fish, rounded up per minute.

### Why these numbers

Free costs us roughly $0.03–0.10 per active user per month (see [`08-SECURITY-COST.md`](08-SECURITY-COST.md)); $5 monthly with 20 AI pages at ~$0.02–0.05/page is margin-positive if browser and voice caps hold. Yearly is priced at ~8 months' value to drive cash flow for GPU/API credits.

> **Caps are a v1 proposal, not final.** The unit economics in [`08-SECURITY-COST.md`](08-SECURITY-COST.md) show the yearly plan can go underwater if a user maxes voice and pages. Expect to tune voice/browser minutes (and possibly the yearly price) after the first 100 active users. The pricing page must read from `src/lib/plans.ts`, never hard-code numbers.

### Upgrade moments (contextual, not nagging)

1. Creating a 3rd notebook on Free.
2. 6th AI action on Free.
3. Using a gated feature (browser, scheduler, ZIP export, PDF #2).
4. Hitting a fair-use cap on a paid plan (message: "fair-use limit, resets on X").
5. After a successful AI demo on the landing page (soft prompt only).

### CloudHike Connect entitlement rule

If `connections.status = 'active'` for the user **and** required services (Postgres, Storage, AI) are healthy, platform limits are bypassed (`source = 'byo'` in usage events). Platform safety limits still apply: 20 req/min per user, 50 MB per file, 30 min per agent run, 10 concurrent browser sessions per user. Disconnecting restores the plan limits immediately.

**Scope of v1 Connect (important for copy):** the user connects their CloudHike workspace, we verify services and **route AI calls to their key** (the real cost unlock). Notebook rows, auth and uploaded files remain in the platform's Postgres/storage until the self-host path ships. Do not claim "your data never touches our servers" — see ADR-11 in [`02-ARCHITECTURE.md`](02-ARCHITECTURE.md).

---

## 5. Hybrid UI language rules

### Rules

1. **Tool names, buttons, headings, plan names:** English. (`Create Notebook`, `AI Agent`, `Voice Note`, `Export PDF`, `Upgrade`)
2. **Descriptions, tooltips, placeholders, empty states, errors, helper text:** simple Bangla.
3. **Never translate both in the same string.** One English label + one Bangla line below.
4. **Numbers and dates:** Bangla digits optional per user setting; default Western digits for prices ($5, ৳599) and page numbers.
5. **Technical nouns stay English inside Bangla sentences:** "PDF আপলোড করুন", "AI Agent দিয়ে নোট লিখুন".
6. **Tone:** polite, direct, no jargon. Use "আপনি", never "তুমি".

### Copy bank (source of truth for strings)

| English label | Bangla helper |
| --- | --- |
| Create Notebook | নতুন নোটবুক বা প্রজেক্ট প্ল্যান তৈরি করুন |
| AI Agent | পড়া, লেখা বা রিসার্চে সাহায্য নিন |
| Voice Note | কথা বলুন, নোট নিজে থেকে লেখা হবে |
| AI Cursor | যেকোনো অংশ সিলেক্ট করে সহজ ব্যাখ্যা পান |
| Export PDF | নোটবুকটি প্রিন্ট-রেডি PDF হিসেবে নামান |
| Scheduled Tasks | প্রতিদিন নির্দিষ্ট সময়ে AI নিজেই কাজ করবে |
| Upgrade to Pro | বেশি AI পেজ, ব্রাউজার রিসার্চ ও শিডিউলার |
| Connect CloudHike | নিজের সার্ভার ও ডাটাবেস ব্যবহার করুন |
| Saved | সব পরিবর্তন সেভ হয়েছে |
| Saving… | সেভ হচ্ছে… |
| Nothing here yet | এখনো কিছু নেই। শুরু করতে নিচের বাটনে চাপুন। |

Keep all strings in `src/lib/i18n/strings.ts` with `en` and `bn` fields so a future full-localisation pass is mechanical.

---

## 6. Success metrics

### North star
**Weekly notebooks with at least one AI-written page** (proves the core loop).

### Funnel

| Stage | Metric | Launch target (90 days) |
| --- | --- | --- |
| Acquisition | Landing → sign-up | ≥ 8 % |
| Activation | Sign-up → first notebook created | ≥ 60 % |
| Core loop | First notebook → first AI write | ≥ 35 % |
| Retention | D7 / D30 returning | ≥ 25 % / ≥ 10 % |
| Monetisation | Free → paid | ≥ 2.5 % |
| Quality | AI write accepted (Keep) vs discarded | ≥ 80 % keep |
| Performance | p75 LCP mobile / agent first token | < 2.5 s / < 1.8 s |

### Guardrail metrics
- Agent runs ending in error < 3 %.
- Browser sessions with no output < 10 %.
- Average AI cost per active user < $0.12/month.
- Crash-free sessions > 99.5 %.
- Export success > 98 % (files < 100 pages).

### Instrumentation
PostHog events: `notebook_created`, `page_created`, `element_added`, `agent_run_started/finished`, `agent_write_kept/discarded`, `pdf_uploaded`, `browser_session_started/ended`, `task_scheduled`, `task_run_finished`, `export_completed`, `share_link_created`, `upgrade_viewed`, `checkout_started`, `checkout_completed`. Properties never include notebook content.

---

## 7. Naming and brand

- Product: **PL Agentic Notebook** (short: **PL Notebook**).
- Company line: *by Projukti Labs*.
- Repo/package: `pl-agentic-notebook`.
- Voice: calm, helpful, slightly playful; Bangla copy is warm but not childish.
- Domain suggestion: `notebook.projuktilabs.com` (or `plnotebook.app`).
- Social handle: `@projuktilabs`.

---

## 8. Launch definition (v1)

A launch is approved only when **all** are true:

1. A new user can sign up, create a notebook, draw, reload, export, and share it without a single console error.
2. The agent can write a 3-section Bangla note and a diagram without overlapping existing elements, in under 20 s.
3. A 5 MB Bangla PDF can be uploaded and questioned with page citations in under 6 s.
4. A browser research task completes, shows live preview, and produces a sourced note.
5. A scheduled task runs from CloudHike Jobs and appears in Run History.
6. Billing gates work server-side (verified with a Free account and a test Stripe subscription).
7. Mobile 360 px, tablet and desktop layouts pass the responsive checklist.
8. All P0 acceptance criteria in [`06-ROADMAP.md`](06-ROADMAP.md) are checked.

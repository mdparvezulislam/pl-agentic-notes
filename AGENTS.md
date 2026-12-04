# AGENTS.md — working in this repo

This file is for AI coding agents (Claude Code, Codex, Cursor, DSH) and humans. Read it before touching code.

## 1. Read first

| If you are… | Read |
| --- | --- |
| Any task | This file + [`docs/02-ARCHITECTURE.md`](docs/02-ARCHITECTURE.md) |
| Changing data | [`docs/03-DATA-MODEL.md`](docs/03-DATA-MODEL.md) |
| Touching AI/agent | [`docs/04-AGENT-SYSTEM.md`](docs/04-AGENT-SYSTEM.md) |
| UI work | [`docs/05-UX-SPEC.md`](docs/05-UX-SPEC.md) |
| Integration work | [`docs/07-INTEGRATIONS-ENV.md`](docs/07-INTEGRATIONS-ENV.md) |
| Security/quotas | [`docs/08-SECURITY-COST.md`](docs/08-SECURITY-COST.md) |

## 2. Commands

```bash
pnpm dev            # web (vinext)
pnpm dev:worker     # agent worker
pnpm build          # production build
pnpm typecheck      # tsc --noEmit
pnpm lint           # eslint
pnpm test           # vitest
pnpm test:e2e       # playwright
pnpm db:generate    # drizzle-kit generate
pnpm db:migrate     # apply migrations
pnpm db:push        # local only, never prod
```

A change is not done until `pnpm typecheck && pnpm lint && pnpm test` pass. If you cannot run them, say so explicitly.

## 3. Non-negotiable rules

1. **Ownership on every query.** Use `getNotebookOrThrow(userId, id)` / `getPageOrThrow` from `lib/notebooks/access.ts`. Never query by id alone.
2. **Validate at the boundary.** Every route body and every AI tool input goes through zod. No `as` casts on external data.
3. **No layout overlap.** Agent output must go through `lib/notebooks/placement.ts`; never emit raw coordinates from a model.
4. **One undo step per agent run.** Client applies previews inside a single transaction.
5. **Quotas server-side.** `assertPlanAllows()` before any AI, upload, browser or schedule action. The client is not trusted.
6. **Secrets stay server-side.** `NEXT_PUBLIC_*` only for `APP_URL` and other non-secrets.
7. **No new heavy dependency** without a note in `docs/02-ARCHITECTURE.md` (ADR) and a bundle-size check.
8. **Bangla-first UI.** English tool labels + Bangla helper text; `lang="bn"` on Bangla nodes; line-height ≥ 1.7.
9. **Next-compatible imports only.** No Vinext-only APIs, no Cloudflare Workers APIs.
10. **Web and worker share code.** Worker-only code imports must be dynamic and guarded by `APP_ROLE` so the web bundle never pulls Stagehand/PDF/canvas.

## 4. Code conventions

- TypeScript strict; no `any` (use `unknown` + narrowing).
- File names `kebab-case.tsx`; components `PascalCase`; hooks `use-*.ts`.
- Server code in `src/lib/**` must start with `import "server-only";` when it touches secrets or DB.
- Prefer server components; add `"use client"` only at the leaf that needs interactivity.
- Zustand stores: one store per domain (`use-notebook-doc`, `use-ui`); actions are pure and testable.
- Errors: typed `AppError` with `code`, `status`, `messageBn`, `messageEn`; route handlers map to JSON `{ error: { code, message } }`.
- Dates: store UTC, render `Asia/Dhaka`; use `Intl.DateTimeFormat("bn-BD")` for Bangla.
- IDs: `crypto.randomUUID()`.
- No `console.log` in committed code; use `lib/log.ts`.

## 5. Where things go

| Concern | Path |
| --- | --- |
| Route handlers | `src/app/api/**/route.ts` |
| DB schema | `src/db/schema.ts` (never edit applied migrations) |
| Element types/zod | `src/lib/notebooks/elements.ts` |
| Placement | `src/lib/notebooks/placement.ts` |
| Templates | `src/lib/notebooks/templates.ts` + `components/workspace/template-renderer.tsx` |
| Agent tools | `src/lib/ai/tools/*.ts` |
| Prompts | `src/lib/ai/prompts/*.ts` |
| Quotas | `src/lib/quotas.ts` |
| Worker | `src/worker/**` |
| Strings | `src/lib/i18n/strings.ts` |

## 6. Testing expectations

- New placement logic → unit tests with fixtures (overlap, overflow, sticky).
- New tool → schema test + one live eval case.
- New route → auth/ownership test (user A cannot read user B).
- Bug fix → regression test that fails before the fix.
- UI → Playwright happy path + keyboard path for new dialogs.

## 7. Design guardrails

- Use tokens from `tokens.css`; no hard-coded hex in components.
- Hugeicons only; 20 px default.
- Respect `prefers-reduced-motion`.
- Every interactive element has a visible focus state and an accessible name.
- No modal for a value that fits inline; no toast for something the user must act on.

## 8. Agent-specific rules

- When asked to implement a phase, follow [`docs/06-ROADMAP.md`](docs/06-ROADMAP.md) acceptance criteria and report which boxes you ticked.
- Do not silently change the stack, schema or pricing. Propose it in a short note first.
- Do not add features outside the current phase.
- When touching prompts or tools, run the agent evals you can afford and report pass/fail.
- When unsure about an external API, fetch its docs instead of guessing (CloudHike `/docs/md/*`, Browserbase `llms.txt`, Fish `llms.txt`, AI SDK docs).

## 9. Definition of done (PR)

- [ ] Implements one phase item, no drive-by refactors
- [ ] Typecheck, lint, tests pass
- [ ] New tests for risky logic
- [ ] Docs updated if behaviour/config changed
- [ ] Screenshots for UI changes (light + dark, 360 px + desktop)
- [ ] No new secrets, no `NEXT_PUBLIC` leaks
- [ ] Rollback note in the PR (what to revert, any migration caveat)

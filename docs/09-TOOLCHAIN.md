# 09 · Build Toolchain: Agents, MCP Servers & Plugins

How to build this project fast without letting agents wreck it. This covers the **coding** agents (outside the product) and the **plugin architecture** for the product's own agent tools.

---

## 1. Recommended coding setup

| Role | Tool | Why |
| --- | --- | --- |
| Primary implementer | **Claude Code** (or Codex CLI) | Long-context edits, terminal use, MCP support, good at multi-file refactors |
| Second opinion / reviewer | **A different model** (Codex reviewing Claude's PR, or vice versa) | Catches the class of bugs the author model is blind to |
| IDE pair | **Cursor** | Fast inline edits, visual diff, terminal |
| Orchestrator (optional) | **DSH** (this harness) | Fan-out across files, workflow scripts, subagents |
| Visual QA | **Playwright MCP** + screenshots | Catches layout breakage that typecheck cannot |

**Model pairing that works well:** strong reasoning model for architecture/schema/agent loop; fast model for mechanical UI and tests; a third model for review. Never let the same model both write and approve a security-sensitive change.

### Rules of engagement

- One phase item per branch. If a PR touches more than ~12 files, split it.
- Agent writes code → **you** read the diff → CI verifies. No auto-merge, even for docs.
- Every agent session starts by reading `AGENTS.md` + the relevant doc; do not paste the whole spec into the prompt.
- Prefer `git worktree` per task so parallel agents never share a working tree.
- Ask for a plan first on anything touching schema, auth, billing, or agent tools.

---

## 2. MCP servers worth installing

MCP (Model Context Protocol) gives the coding agent live tools. Install only what you will actually use; each server adds context and risk.

| Server | Use in this project | Notes |
| --- | --- | --- |
| **CloudHike MCP** | Create projects, deploy Postgres/Auth/Storage/AI/Jobs, read `.env` | Official; connect via the dashboard or `npx cloudhike init`. Highest-value server here |
| **Context7** | Up-to-date docs for Vinext, AI SDK, Drizzle, Stagehand, Stripe | Avoids hallucinated APIs; pin the library version in the query |
| **Playwright MCP** | Drive the real app, screenshot, check console, test canvas flows | Essential for UI phases; run against `pnpm dev` |
| **Browserbase / Stagehand MCP** | Prototype browser tools and inspect sessions | Optional; the product itself uses the SDK, this is for development |
| **shadcn MCP** | Browse and add shadcn components correctly | Keeps the registry usage consistent |
| **GitHub MCP** | PRs, checks, issues without leaving the agent | Use a scoped token |
| **Vercel MCP** | Deployments, env vars, logs | Read-only first |
| **Sentry MCP** | Inspect prod errors and stack traces | After launch |
| **Postgres (read-only)** | Inspect schema/query plans | Never give write credentials to an agent |

Setup sketch (verify each server's current docs; flags change):

```bash
# Claude Code examples
claude mcp add context7 -- npx -y @upstash/context7-mcp
claude mcp add playwright -- npx -y @playwright/mcp@latest
claude mcp add shadcn -- npx -y shadcn@latest mcp
```

Do **not** install a generic "browser automation" server with filesystem access and a production API key. Use `BROWSERBASE_API_KEY` scoped to a dev project.

---

## 3. Skills and project rules

- **Vinext skill:** `npx skills add cloudflare/vinext` — teaches the agent Vinext's Next compatibility gaps and the Cloudflare setup. Use it before the scaffold and before any routing/build change.
- **Design/QA skills** (if using DSH): `frontend-design-engineering`, `impeccable`, `taste-skill`, `accessibility-verification`, `responsive-optimization`, `real-browser-testing`. Load them for Phase 2/4/10, not for backend work.
- **`AGENTS.md`** is the contract: ownership, zod, placement, quotas, Bangla rules. Keep it under one page; add rules only after a real failure.
- **`docs/`** is the context pack. Agents should read one doc, not the whole repo.

### Prompt recipes

**Start a phase**
```text
Read AGENTS.md, docs/06-ROADMAP.md Phase 3, and docs/03-DATA-MODEL.md.
Propose a file-by-file plan for the autosave engine. Do not write code yet.
Call out the conflict-rebase strategy and the tests you will add.
```

**Add an agent tool**
```text
Read docs/04-AGENT-SYSTEM.md §5 and src/lib/ai/tools/add-elements.ts.
Add `set_page_template` following the same pattern: zod schema, ownership check,
placement guard, unit test, one eval case. No changes outside the tool registry.
```

**Review a risky diff**
```text
Review this diff against docs/08-SECURITY-COST.md §2 and AGENTS.md §3.
Look only for: missing ownership check, unvalidated input, quota bypass,
secret exposure, and overlap with existing elements. List findings with file:line.
```

**Visual QA**
```text
Run the app, open a notebook at 360px and 1440px, draw a stroke, add a sticky,
open the AI panel, and screenshot. Report overflow, focus traps, and console errors.
Do not fix anything yet.
```

---

## 4. Product plugin architecture (agent tools)

Treat tools as internal plugins so features can be added without touching the loop.

```ts
// src/lib/ai/tools/registry.ts
export type ToolPlugin = {
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
  modes: Mode[];                 // chat | write | research | document | scheduled
  requires?: Entitlement[];      // e.g. ["browser", "ai_write"]
  dangerous?: boolean;           // needs UI confirmation
  execute: (args: unknown, ctx: ToolContext) => Promise<ToolResult>;
};

export const registry = new Map<string, ToolPlugin>();
export function register(plugin: ToolPlugin) { registry.set(plugin.name, plugin); }
export function toolsFor(mode: Mode, user: User) { /* filter by mode + entitlement */ }
```

Rules:
- A tool never receives `userId` from the model; it comes from `ToolContext`.
- A tool returns `{ ok, data }` or `{ ok:false, error:{ code, message } }`; it never throws raw errors to the model.
- Every tool declares its mode(s) and entitlements; the registry filters before the model sees them (smaller prompt, fewer failure modes).
- `dangerous` tools are surfaced in the UI as confirmation cards, not executed inline.
- Adding a tool requires: schema, ownership check, unit test, eval case, one line in `docs/04-AGENT-SYSTEM.md`.

Future: expose a curated read-only subset as an MCP server so power users can drive notebooks from Claude/Cursor. Not v1.

---

## 5. What not to install

- Random "AI agent" VS Code extensions with broad filesystem/network access.
- A second ORM, state manager, or UI kit "just in case".
- A self-hosted browser stack in development (use Browserbase dev sessions; local Chromium only for Stagehand debugging).
- Analytics or session-replay SDKs that capture canvas/PDF content (privacy + weight).
- Cron libraries once CloudHike Jobs is wired (local dev tick is enough).

---

## 6. Weekly workflow

| Day | Focus |
| --- | --- |
| Mon | Plan the phase item, write acceptance tests first, one branch |
| Tue–Thu | Implement with the primary agent; run typecheck/lint/test after every 2–3 files |
| Thu | Review with the second model; fix findings |
| Fri | Browser QA (Playwright MCP), screenshots, merge, deploy preview |
| Fri | Update roadmap checkboxes + one-line changelog |

Keep a `docs/10-CHANGELOG.md` (create when the first feature ships) with date, phase, what changed, and any migration note. Agents read it to avoid redoing work.

---

## 7. UI audit — `pnpm ui:audit`

`scripts/ui-audit.mjs` is the closed-loop check for anything typecheck cannot see. It signs in
once (reusing the cookies), then walks every route at eight viewports —
320 / 360 / 390 / 430 / 768 / 1024 / 1440 / 1920 — and reports:

| Check | Threshold |
| --- | --- |
| Horizontal overflow | `scrollWidth > clientWidth + 1`, ignoring children of scroll rails |
| Touch targets | below 24 × 24 (WCAG 2.1 AA, 2.5.8) |
| Rendered text | below 11 px |
| Accessible name | icon-only controls with no `aria-label`/`title`/text |
| Colour contrast | below 4.5:1 normal / 3:1 large text |
| Images | missing `alt` |
| Console + page errors | excluding the 404 route's own document status |

It needs Playwright with a Chrome/Chromium binary:

```bash
npx playwright install chromium   # once
pnpm ui:audit                     # or: node scripts/ui-audit.mjs http://127.0.0.1:3000
```

Requires a seeded account; override with `AUDIT_EMAIL` / `AUDIT_PASSWORD`. Run it after any
layout, token or typography change — the pass condition is an empty "Detailed findings" section.

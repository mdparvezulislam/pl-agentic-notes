# 05 · UX & Design Spec

Design direction: **"Paper & Ink"** — a warm, physical notebook feel with precise software manners. The canvas should feel like paper; the chrome should feel like a well-made tool, not a dashboard template.

---

## 1. Design principles

1. **Paper is the hero.** Chrome recedes: thin borders, warm neutrals, no gradients on content surfaces.
2. **One accent, used sparingly.** Marigold marks the primary action and the active tool; teal marks AI.
3. **Physical affordances.** The tool tray looks like objects; selected tools lift; pages feel stacked.
4. **Quiet density.** Generous whitespace on marketing, compact but breathable in the workspace.
5. **Bangla is a first-class script.** Never shrink line-height or letter-spacing to fit; design around longer strings.
6. **Motion explains, never decorates.** 120–220 ms, ease-out; off with `prefers-reduced-motion`.

---

## 2. Design tokens

`src/styles/tokens.css` (CSS variables, consumed by Tailwind theme).

### Colour — light

| Token | Value | Use |
| --- | --- | --- |
| `--paper` | `#FBF7EE` | app background |
| `--paper-deep` | `#F3ECDD` | rails, hover |
| `--surface` | `#FFFFFF` | cards, dialogs, page |
| `--ink` | `#1B1712` | primary text |
| `--ink-soft` | `#4A4239` | secondary text |
| `--muted` | `#7A7064` | helper text, placeholders |
| `--line` | `#E6DDCE` | borders, rules |
| `--line-strong` | `#D3C7B4` | inputs, dividers |
| `--accent` | `#D98324` | primary buttons, active tool |
| `--accent-ink` | `#5C3208` | text on accent-tint |
| `--accent-tint` | `#FBEBD6` | selected rows, chips |
| `--ai` | `#0F766E` | AI actions, agent messages |
| `--ai-tint` | `#E3F2EF` | AI chips, tool cards |
| `--danger` | `#B42318` | destructive |
| `--success` | `#15803D` | saved, approved |
| `--warning` | `#B45309` | limits, OCR notice |
| `--info` | `#0369A1` | tips |

### Colour — dark

| Token | Value |
| --- | --- |
| `--paper` | `#14110E` |
| `--paper-deep` | `#1C1814` |
| `--surface` | `#201B16` |
| `--ink` | `#F4EDE1` |
| `--ink-soft` | `#D6CCBD` |
| `--muted` | `#A2957F` |
| `--line` | `#2E2821` |
| `--line-strong` | `#40382E` |
| `--accent` | `#F0A24A` |
| `--accent-tint` | `#3A2A17` |
| `--ai` | `#4FD1C5` |
| `--ai-tint` | `#12312E` |

Sticky palette (light / dark text):
`yellow #FFE79A / #3A2E00`, `pink #FFD3E0 / #3A0F1F`, `blue #CFE6FF / #0B2A45`, `green #D6F3D0 / #12300C`, `purple #E5D8FF / #241040`, `orange #FFDCC2 / #3A1B00`.

### Type

| Role | Family | Size / line-height |
| --- | --- | --- |
| Latin UI | **Inter Tight** (fallback Inter, system) | 13/18, 14/20, 16/24 |
| Bangla UI | **Hind Siliguri** | 14/24, 16/28 |
| Display (marketing) | Inter Tight 600, -0.02em | 40/48, 56/60 |
| Handwriting on page | **Galada** (Bangla), **Caveat** (Latin) | 20–28 / 1.6 |
| Page serif option | **Noto Serif Bengali** | 18/32 |
| Mono | JetBrains Mono | 13/22 |

Bangla rules:
- Minimum 16 px for body copy, 14 px only for meta labels.
- `line-height` ≥ 1.7 for Bangla paragraphs (conjuncts and descenders need room).
- Never `letter-spacing` on Bangla; never `text-transform: uppercase`.
- Use `lang="bn"` on Bangla nodes so the browser picks correct shaping.
- Avoid `text-overflow: ellipsis` on Bangla labels in narrow rails; wrap instead.
- Numerals: Western by default; optional Bangla digits setting.

### Space, radius, shadow

- Spacing scale: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64.
- Radii: `sm 6`, `md 10`, `lg 16`, `xl 24`, `full`.
- Shadow `paper`: `0 1px 2px rgba(27,23,18,.06), 0 8px 24px rgba(27,23,18,.08)`.
- Shadow `lift` (dialogs): `0 24px 60px rgba(27,23,18,.22)`.
- Shadow `tool` (3D tray): layered inset highlights + `0 6px 10px rgba(0,0,0,.25)`.

---

## 3. Screens

### 3.1 Landing (`/`)

- Hero: product name, one-line Bangla promise, primary `Start free`, secondary `Watch demo`.
- Live canvas demo (read-only, plays a 20 s scripted agent run; respects reduced motion, has a play button).
- Three feature blocks: *Write with AI*, *Read any PDF*, *Research the live web*.
- Template strip (6 templates), pricing teaser, FAQ, footer.
- No sign-up wall to view the demo.

### 3.2 Auth (`/login`, `/register`)

- Split layout: left form (max 400 px), right paper texture with a rotating note sample.
- Email/password + `Continue with Google`; inline validation; error text in Bangla below the field.
- Password rules shown as a checklist, not a toast.
- Loading state on the button (spinner + disabled), never a full-page spinner.

### 3.3 Dashboard (`/dashboard`)

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ ◈ PL Agentic Notebook        [Search notebooks…]  [+ Create Notebook] (avatar)│
├──────────────────────────────────────────────────────────────────────────────┤
│ ভালো দুপুর, পারভেজ 👋                             [Connect CloudHike]         │
│ আপনার ৭টি নোটবুক · Freemium plan · 3/5 AI ব্যবহার                            │
│                                                                              │
│ [ Notebooks ] [ Scheduled Tasks ] [ Run History ]                            │
│                                                                              │
│ ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐                                  │
│ │ + New  │ │ cover  │ │ cover  │ │ cover  │   ← 16:10 cards, 3-dot menu      │
│ │notebook│ │ title  │ │ title  │ │ title  │                                  │
│ └────────┘ └────────┘ └────────┘ └────────┘                                  │
└──────────────────────────────────────────────────────────────────────────────┘
```

- Grid: 4 cols ≥ 1440, 3 ≥ 1100, 2 ≥ 720, 1 < 720. Card = cover (16:10), title (2 lines max), category chip, relative time.
- 3-dot menu: Rename, Duplicate, Share, Export, Delete (danger, confirm dialog).
- Search: debounced 200 ms, matches title + description, shows "no results" with a clear button.
- Category tabs: All / Study / Project / Idea / Personal, counts.
- Empty state: illustration + `Create your first notebook` + 3 template shortcuts.
- Header avatar menu: Settings, Pricing & Billing, What's New, Connect CloudHike, Sign out.
- Usage pill: `3/5 AI` with a tooltip explaining reset date; turns warning colour at 0.

### 3.4 Create Notebook dialog

- Two columns (stacked on mobile): left = name, category, cover; right = template picker.
- Covers: 16 presets in a 4×4 grid, `Upload` tile (≤ 2 MB, JPG/PNG/WebP), selected = accent ring + check.
- Templates grouped: Basic / Planners / Creators / Learning / Developers, each tile a **real mini preview** rendered by the same template renderer (not a screenshot).
- Template preview hover: 1.02 scale, no layout shift. Selected: border 2 px accent + check badge.
- Bottom bar: `Cancel` · `Create Notebook` (disabled until name ≥ 1 char). Creating state: spinner in button, dialog stays open on error with inline message.
- Fixed height 620 px, covers and templates scroll independently; footer always visible.
- Mobile: full-screen sheet, sticky footer, cover grid 3 cols.

### 3.5 Workspace (`/notebook/[id]`)

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ ← │ ☰ │ HSC Physics — ২য় পত্র     Cursor AI Text Sticky Image File …   − 100% + │ 56px
│                                    │ + Page │ Share │ ⋯ │  AI Agent ▸          │
├──────┬───────────────────────────────────────────────────────┬───────────────┤
│ p1 ▢ │                                                       │  AI Agent     │
│ p2 ▢ │              ┌─────────────────────┐                  │  ─────────    │
│ p3 ▣ │              │  A4 page (paper)     │                  │  [chat]       │
│ p4 ▢ │              │  template lines      │                  │  suggestions  │
│ +    │              │  elements            │                  │  messages     │
│      │              └─────────────────────┘                  │  composer     │
│      │        ╭──────────────────────────────╮               │               │
│      │        │  ✎ ✏ ▮ ◻ ⌫   (floating tray) │               │               │
│      │        ╰──────────────────────────────╯               │               │
└──────┴───────────────────────────────────────────────────────┴───────────────┘
```

- Header: back, rail toggle, editable title (click to rename, Enter to save), tool group, zoom stepper, add page, share, overflow (export, duplicate, delete, template).
- Rail: thumbnails 112×158, page number, drag handle, 3-dot (duplicate, delete, change template). Collapsible to 56 px icon rail; state persisted per user.
- Canvas: pages stacked with 32 px gap, centered; active page has a subtle ring; scroll = vertical, `Ctrl/Cmd + scroll` = zoom; zoom 25–400 % with fit-width shortcut (`5`? no — `Shift+1`).
- Page paper: A4 ratio, 1 px border `--line`, shadow on hover, no shadow while drawing (perf).
- Bottom tray: floating, draggable to bottom-left / bottom-center / bottom-right; remembers position. Hidden in select/hand mode? No — always visible but dimmed when a text box is focused.
- AI panel: resizable 320–480 px (drag handle), toggle collapses to a 48 px rail with an AI icon. Open state persisted.

### 3.6 Tool tray (3D)

- Tools: Pen, Pencil, Highlighter, Marker, Eraser, Lasso, Shapes, Sticky, Text.
- Each is an inline SVG object (barrel gradient, metal clip, wood tip, felt nib, rubber wedge) with a soft ground shadow; 44×56 px hit area.
- Selected: `translateY(-10px) rotate(-4deg)`, stronger shadow, accent ring; others sit flat at 0.92 opacity.
- Clicking the **active** tool opens its settings popover:
  - 8 swatches + custom colour (`<input type="color">` styled), recent colours row.
  - Thickness: 3 dots with live preview stroke.
  - Highlighter: opacity slider 15–45 %.
  - Eraser: segmented `Stroke` / `Pixel`.
  - Pencil: hardness segmented `2B / HB / 2H`.
- Popover 280 px, anchored above the tool, flips below if clipped; `Esc` closes.
- Keyboard: `P` pen, `B` pencil, `H` highlighter, `E` eraser, `L` lasso, `S` shapes, `N` sticky, `T` text, `V` select, `Space` pan, `Esc` deselect.
- Mobile: tray becomes a horizontally scrollable strip above the safe-area; settings in a bottom sheet.
- Reduced motion: no lift/rotate, only ring + shadow.

### 3.7 AI panel

Header: `AI Agent` · model chip (`Fast` / `Agent`) · `New chat` · close.
Context chip: `Page 3 · 12 elements` (click refreshes).
Suggestions (computed from page content, 4 chips): `Summarize page`, `Make notes`, `Draw a diagram`, `Explain code` / `Translate to Bangla`.
Messages: user bubbles right (surface), assistant left (no bubble, full width), tool calls as compact cards (`🔎 Searched 8 chunks · 240 ms`), sources as chips.
Browser preview card: 16:10 iframe, live badge, `Take control`, `Expand`; when `needs_user`: warning banner + `Take control` primary.
Write preview: dashed outlined elements on canvas + bottom bar `Keep 8 elements` / `Discard`.
Composer: attachment (PDF ≤ 5 MB, image), mic, mode toggle `Reply in chat | Write to notebook`, send; disabled reasons shown as tooltip (`AI limit reached`, `Upload still processing`).
Footer: `3 204 tokens · 12s` in dev; `AI সীমা: 3/5` for free users with upgrade link.

### 3.8 Share dialog

Tabs: **Link** and **Email**.
- Link: permission segmented (`Anyone with link can view` / `can edit`), URL + Copy, `Revoke link`.
- Email: input + role select + `Invite`, list of invited people with role + remove.
- Privacy note in Bangla. Editing requires sign-in; view works logged out.

### 3.9 Export dialog

Radio cards: `Current page (PNG)`, `Current page (PDF)`, `All pages (ZIP)`, `Whole notebook (PDF)`.
Range selector for PDF; quality (Standard 1.5× / High 2×).
Progress: determinate bar, page `7/24`, `Cancel`. Success: `Download` + `Open folder` hint.
Errors: per-page failure list with retry.

### 3.10 Pricing (`/pricing`)

- 3 cards; yearly highlighted with `Best value` badge and `৳` equivalent hint.
- Feature table below, grouped (Notebooks, AI, Research, Voice, Export, Support).
- FAQ: bKash/Stripe, refunds, what counts as an AI page, BYO backend.
- Logged-in users see current plan + `Manage billing`.

### 3.11 Settings

Left nav: Profile, Account, Appearance, Notifications, Billing, Connections, Danger zone.
- Appearance: theme (light/dark/system), Bangla digits, reduce motion, page serif.
- Billing: plan card, usage meters (AI actions, AI pages, storage, browser minutes), `Manage in Stripe`.
- Connections: CloudHike status card with per-service rows and `Connect` / `Reconnect` / `Disconnect`; Browserbase and Fish show "managed by Projukti" or "using your own key".
- Danger zone: delete account (type email to confirm).

### 3.12 CloudHike Connect dialog

Three steps:
1. **Why connect** — own database/storage/AI/jobs, no platform limits, data stays in your account. (Icon list, 4 bullets.)
2. **What's needed** — checklist with statuses: Postgres `Required`, Storage `Required for uploads`, AI `Required for AI`, Jobs `Required for schedules`, Browserbase `Optional · needs a key from browserbase.com`, Fish Audio `Optional · key from fish.audio`. Each row: status dot, short why, `Fix` link.
3. **Connect** — primary button opens CloudHike OAuth; after return, show success + service scan; `Disconnect` with confirm.

### 3.13 Admin (optional)

Payments table (bKash manual), users table, usage; gated by `role='admin'`.

---

## 4. Component inventory

`components/ui` (shadcn): button, input, textarea, select, dialog, sheet, popover, dropdown-menu, tooltip, tabs, badge, progress, switch, radio-group, checkbox, slider, scroll-area, resizable, sonner (toast), skeleton, alert.

`components/workspace`: `WorkspaceHeader`, `PageRail`, `PageThumb`, `CanvasStage`, `PageSurface`, `ElementLayer`, `ElementFrame`, `TextEditor`, `StickyNote`, `ShapeLayer`, `StrokeLayer`, `SelectionBox`, `LassoOverlay`, `ToolTray`, `ToolPopover`, `ZoomControl`, `TemplateRenderer`, `ExportDialog`, `ShareDialog`, `PageMenu`.

`components/ai`: `AgentPanel`, `AgentMessage`, `ToolCallCard`, `SuggestionChips`, `BrowserPreview`, `SelectionPopover`, `WritePreviewBar`, `ScheduleDraftForm`, `UsageBadge`.

`components/dashboard`: `NotebookCard`, `CreateNotebookDialog`, `CoverPicker`, `TemplatePicker`, `ShelfGrid`, `EmptyState`, `DashboardTabs`, `ScheduleTable`, `RunHistoryTable`, `DashboardAgentLauncher`.

---

## 5. States

| State | Treatment |
| --- | --- |
| Loading (page) | Skeleton cards matching final layout; no spinners |
| Loading (canvas) | Paper outline + shimmer lines |
| Saving | Header pill `Saving…` (muted) → `Saved` (success, 1.5 s fade) |
| Offline | Amber pill `Offline — changes will retry`; queue in memory |
| Empty shelf | Illustration + primary CTA + template shortcuts |
| Empty page | Faint centred hint `T দিয়ে লিখুন, P দিয়ে আঁকুন` (auto-hides after 3 s) |
| Empty AI | 4 suggestion chips + one-line capability note |
| Error | Inline alert with `Retry` + `Copy details` (dev), never a raw stack |
| Quota hit | Inline upgrade card, not a modal, unless the action is blocked |
| Uploading | Progress ring on the element placeholder |
| Document processing | Chip `Processing 4/12` with polling; ask disabled with tooltip |
| Browser needs user | Amber banner in preview + primary `Take control` |

---

## 6. Responsive rules

| Breakpoint | Layout |
| --- | --- |
| ≥ 1440 | rail 176, AI 400, canvas max 980 |
| 1100–1439 | rail 176, AI 360, canvas fluid |
| 900–1099 | rail 56 (icons), AI overlay drawer |
| 720–899 | rail drawer (hamburger), AI bottom sheet 70vh |
| < 720 | single page fit-width, tray horizontal, header condensed (title truncates, tools in overflow) |

- Minimum touch target 44×44.
- No horizontal scrolling anywhere; the canvas itself pans.
- Sticky elements never cover the active tool or the composer.
- Test at 360×640, 390×844, 768×1024, 1280×800, 1440×900.

---

## 7. Accessibility

- Colour contrast ≥ 4.5:1 for text, 3:1 for UI borders/icons; verify amber on paper.
- Visible `:focus-visible` ring (`2px var(--accent)`, offset 2) on every interactive element.
- Canvas elements are keyboard-reachable: each rendered element is a `div` with `role="figure"` (or `button` when interactive), `tabIndex=0`, `aria-label` describing type + first 80 chars.
- Selection supports arrow-key nudge (1 px, 10 px with Shift) and Delete/Backspace.
- Save status and agent streaming use `aria-live="polite"` (throttled to 1 update/2 s to avoid screen-reader spam).
- Tool tray buttons have `aria-pressed`; mode toggle is a real `role="switch"`.
- Dialogs trap focus, restore on close, close on `Esc`.
- `prefers-reduced-motion` disables all transforms/durations > 0 except opacity.
- Errors are announced and linked with `aria-describedby`, not colour-only.
- Keyboard shortcuts discoverable via `?` dialog.
- Images: user-provided alt text; agent diagrams get generated alt text.

---

## 8. Copy and tone

- Buttons: verb-first, English (`Create Notebook`, `Export PDF`, `Take control`).
- Bangla helper: one sentence, ends with `।`, no exclamation marks.
- Errors: what happened + what to do (`PDF প্রসেস করা যায়নি। ফাইলটি ৫ MB-এর কম কি না দেখুন।`).
- No "Oops!", no jokes in errors, no blame.
- Empty states: inviting, not cute.

---

## 9. Iconography

- **Hugeicons** exclusively for product UI; 20 px default, 1.5 px stroke.
- Custom SVG only for the 3D tool tray objects and the logo.
- Never mix icon families; no emoji in chrome (allowed in marketing).

---

## 10. Visual QA checklist

- [ ] Paper colour and ink pass contrast in both themes.
- [ ] Bangla text never clipped at any breakpoint; no awkward line breaks in buttons.
- [ ] Tool tray selection state is obvious in grayscale.
- [ ] Page thumbnails match the page content (not stale).
- [ ] Table/code/equation overflow gracefully at 25 % and 400 % zoom.
- [ ] Agent preview outlines are visible on yellow sticky and on dark paper.
- [ ] No layout shift when the save pill changes text.
- [ ] Focus ring visible on the AI composer and canvas elements.
- [ ] Everything usable with keyboard only, including opening a notebook and drawing a shape.
- [ ] Reduced motion leaves no stuck transforms.

# DESIGN.md — PL Agentic Notebook ("Paper & Ink")

> **Design Direction:** **"Paper & Ink"** — a warm, physical notebook feel with precise software manners. Paper is the hero; chrome recedes behind thin borders and warm neutrals.

## 1. Color System (`src/styles/tokens.css`)

### Light Mode (Default)
- `--paper`: `#FBF7EE` (App background)
- `--paper-deep`: `#F3ECDD` (Side rails, hover states)
- `--surface`: `#FFFFFF` (Cards, dialogs, notebook page)
- `--ink`: `#1B1712` (Primary text)
- `--ink-soft`: `#4A4239` (Secondary text)
- `--muted`: `#7A7064` (Helper text, placeholders)
- `--line`: `#E6DDCE` (Borders, rules)
- `--line-strong`: `#D3C7B4` (Inputs, dividers)
- `--accent`: `#D98324` (Marigold — primary actions, active tool)
- `--accent-ink`: `#5C3208` (Text on accent-tint)
- `--accent-tint`: `#FBEBD6` (Selected rows, chips)
- `--ai`: `#0F766E` (Teal — AI actions, agent messages)
- `--ai-tint`: `#E3F2EF` (AI chips, tool cards)
- `--danger`: `#B42318` | `--success`: `#15803D` | `--warning`: `#B45309` | `--info`: `#0369A1`

### Dark Mode (`.dark`)
- `--paper`: `#14110E`
- `--paper-deep`: `#1C1814`
- `--surface`: `#201B16`
- `--ink`: `#F4EDE1`
- `--ink-soft`: `#D6CCBD`
- `--muted`: `#A2957F`
- `--line`: `#2E2821`
- `--line-strong`: `#40382E`
- `--accent`: `#F0A24A`
- `--accent-tint`: `#3A2A17`
- `--ai`: `#4FD1C5`
- `--ai-tint`: `#12312E`

### Sticky Note Palette (Light BG / Dark Text)
- Yellow: `#FFE79A` / `#3A2E00`
- Pink: `#FFD3E0` / `#3A0F1F`
- Blue: `#CFE6FF` / `#0B2A45`
- Green: `#D6F3D0` / `#12300C`
- Purple: `#E5D8FF` / `#241040`
- Orange: `#FFDCC2` / `#3A1B00`

## 2. Typography
- **Latin UI:** `Inter Tight` (fallback `Inter`, system-ui)
- **Bangla UI & Notes:** `Hind Siliguri` (min 16px body, `line-height >= 1.7`, `lang="bn"`, never uppercase or letter-spaced)
- **Handwriting:** `Galada` (Bangla), `Caveat` (Latin)
- **Page Serif:** `Noto Serif Bengali`
- **Code:** `JetBrains Mono`

## 3. Spacing, Radii & Shadows
- **Radii:** `sm: 6px`, `md: 10px`, `lg: 16px`, `xl: 24px`, `full: 9999px`
- **Shadows:** `--shadow-paper`, `--shadow-lift`, `--shadow-tool`
- **Icons:** Hugeicons (`@hugeicons/react`) at `20px` default stroke.
- **Motion:** `120ms–220ms ease-out`; disabled under `@media (prefers-reduced-motion: reduce)`.

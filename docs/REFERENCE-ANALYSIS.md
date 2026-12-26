# Whiteboard Canvas Reference Analysis

Concise technical audit of the whiteboard and notebook canvas capabilities currently implemented in this workspace. Every item below is verified against the codebase (`src/components/workspace/`, `src/lib/notebooks/`, `src/store/use-notebook-doc.ts`, and `src/app/api/notebooks/[id]/elements/route.ts`).

---

## 1. Core Architecture & Data Model

- **Page geometry**: Fixed A4 sheet coordinates (`794 × 1123` px @ 96 DPI in `src/lib/notebooks/geometry.ts`), supporting 16 page templates across 5 categories (`Basic`, `Planners`, `Creators`, `Learning`, `Developers`) via `src/lib/notebooks/templates.ts` and `TemplateRenderer`.
- **Element schema (`src/lib/notebooks/elements.ts`)**: 13 Zod-validated element kinds (`stroke`, `text`, `sticky`, `shape`, `image`, `file`, `table`, `code`, `equation`, `link`, `list`, `divider`, `diagram`) with `ElementStyleSchema` supporting `color`, `backgroundColor`, `fillColor`, `strokeWidth` (0.5–64), `strokeStyle` (`solid` | `dashed` | `dotted`), `opacity` (0–1), `roughness` (0–2), `locked` (boolean), `fontFamily`, `fontSize`, `textAlign`, `stickyColor`, and `tool`.
- **State & history (`src/store/use-notebook-doc.ts`)**: Zustand + Immer store (`useNotebookDoc`) with 50-step undo/redo (`past`/`future`), single-step batch mutations (`addElementsBatch`, `updateElementsBatch`, `commitPreview`), clipboard copy/paste/duplicate, and per-page dirty tracking (`dirtyUpserts`, `dirtyDeletes`, `knownIds`).
- **Autosave (`src/components/workspace/notebook-workspace.tsx`)**: Debounced (1200 ms) batched `PATCH /api/notebooks/[id]/elements` (chunks of ≤100 client-side, capped at 500 server-side), flush on `visibilitychange`, retry backoff on failure, and `beforeunload` guard for unsaved edits.
- **Non-overlapping AI placement (`src/lib/notebooks/placement.ts`)**: `placeElementsNonOverlapping`, `findStickyPlacementNextTo`, and `deduplicateCanvasElements` prevent agent-generated blocks from overlapping existing content.

---

## 2. Tools & Keyboard Shortcuts

Verified in `floating-drawing-dock.tsx`, `notebook-workspace.tsx`, `canvas-stage.tsx`, and `keyboard-shortcuts-dialog.tsx`:

- **Navigation & selection**: Select (`V`), Hand/Pan (`G`, or hold `Space` + drag with any tool), Lasso polygon select (`L`), Quick Find across all notebook pages (`Cmd/Ctrl+K`).
- **Shapes & connectors**: Rectangle (`R`), Diamond (`D`), Ellipse (`O`), Arrow/Connector (`A`), generic Shape (`S`), plus Line.
- **Freehand ink & eraser**: Pen (`P`), Pencil (`B`), Highlighter (`H` with `multiply` blend mode), Eraser (`E`) supporting both **stroke** (whole-stroke delete) and **pixel** (point-radius trim) modes.
- **Content blocks**: Text (`T`, or `Cmd/Ctrl+T` quick insert), Sticky notes (`N`, 6 palette colors), plus Insert Menu blocks (image, file, table, code, KaTeX equation, link/video embed, bullet/ordered/checklist, divider, diagram, and layout templates).
- **Editing & view shortcuts**: Undo (`Cmd/Ctrl+Z`), Redo (`Shift+Cmd/Ctrl+Z` / `Cmd/Ctrl+Y`), Copy/Paste (`Cmd/Ctrl+C`/`V`), Duplicate (`Cmd/Ctrl+D`), Select All (`Cmd/Ctrl+A`), Arrow-key nudge (2 px, or 10 px with `Shift`), Delete/Backspace, Save (`Cmd/Ctrl+S`), Zoom (`Cmd/Ctrl` + `+`/`-`/`0`/scroll), Grid Snap (`Alt+G`), Zen Mode (`Alt+Z`), Escape (cancel/clear empty block).

---

## 3. Bound Connectors & Auto-Spawn Ports

Verified in `src/lib/notebooks/connectors.ts`, `canvas-stage.tsx`, and `static-page-elements.tsx`:

- **Connectable nodes**: `text`, `sticky`, and closed `shape` elements (`rectangle`, `ellipse`, `diamond`).
- **Anchor ports & routing**: Each connectable node exposes 4 side ports (`top`, `right`, `bottom`, `left`). `pickBestAnchors` resolves explicit or `"auto"` closest-port pairs; `buildConnectorPath` generates straight segments or smooth cubic Bézier curves with tangent-aligned arrowheads and centered pill labels.
- **Drag-to-connect & auto-spawn**: Dragging from a port snaps to nearby target nodes (`findConnectTarget` + `nearestAnchorToPoint`). Clicking a port calls `spawnConnectedElement` + `computeSpawnedBoxPosition` to create a linked sibling shape/sticky clamped within page bounds and automatically binds an arrow between them.
- **Lifecycle**: Moving/resizing either endpoint dynamically recomputes the connector path; deleting a node cascades deletion to all bound arrows (`fromId` / `toId` cleanup in `deleteElementById` and `deleteSelected`). Bound connectors also render in static/shared/print views via `StaticConnectorsLayer`.

---

## 4. Dual-Layer 60fps Freehand Ink

Verified in `src/components/workspace/canvas-stage.tsx`:

- **Static backing canvas (`canvasRef`)**: Renders all committed `stroke` elements using `perfect-freehand` (`getStroke` + `Path2D`) at DPR capped at `2`. Never redrawn mid-stroke.
- **Live stroke canvas (`liveCanvasRef`)**: Captures pointer points in `livePointsRef` and schedules redraws via `requestAnimationFrame` (`scheduleLiveStrokeDraw`), avoiding React state updates per pointermove during active drawing.
- **Theme-aware ink**: `MutationObserver` watches theme class/attribute changes and invokes `syncThemeInk` so default ink stays readable across light and dark modes without overwriting user-picked custom colors.

---

## 5. Marquee Multi-Select, Styling & Element Locking

Verified in `src/components/workspace/canvas-stage.tsx`, `static-page-elements.tsx`, and `use-notebook-doc.ts`:

- **Marquee selection**: Dragging on empty canvas while `activeTool === "select"` draws a selection rectangle and selects all intersecting non-locked elements on pointer-up.
- **Multi-element group drag**: Dragging any selected element moves the entire unlocked selection together in one undoable batch via `updateElementsBatch`. A compact multi-select action bar provides Duplicate and Delete.
- **Per-element style controls**: Selected elements expose controls for stroke style (`solid`, `dashed`, `dotted` via `strokeDashArrayFor`), token-based `fillColor` swatches, opacity cycling (`100%` / `75%` / `50%` / `25%`), z-order (`bringForward` / `sendBackward`), `duplicateSelected`, and `toggleLock`.
- **Locking**: Locked elements (`style.locked === true`) display a lock indicator and ignore move, resize, marquee capture, and double-click editing until unlocked.

---

## 6. Grid Snap, Zen Mode & Quick Find

- **Grid Snap (`Alt+G`)**: Toggled in `WorkspaceHeader` More menu or via `Alt+G`. Snaps element move, resize, and shape creation to a 16 px grid (`snapToGrid`) and renders a subtle `data-editor-chrome` dot-grid overlay on the active page.
- **Zen Mode (`Alt+Z`)**: Toggled in `WorkspaceHeader` More menu or via `Alt+Z`. Hides header chrome (replaced by a subtle corner **Exit Zen** pill), page sidebar, AI drawer, floating drawing dock, desk grid, page badges, and hover-only anchor ports.
- **Quick Find (`Cmd/Ctrl+K`)**: Lightweight modal in `notebook-workspace.tsx` searching text, sticky, and shape labels across all pages in the notebook, jumping to the matching page and selecting the target element.

---

## 7. Export & Import

- **JSON scene backup & import (`src/lib/notebooks/scene-io.ts` + `workspace-header.tsx`)**:
  - `exportPageSceneJson(page, elements)` exports a versioned (`format: "pl-notebook-scene"`, `version: 1`) JSON snapshot of the active page.
  - `parseSceneJson(raw)` Zod-validates imported JSON (`PageSceneSchema`, checking `type === content.kind`). On import, `workspace-header.tsx` remaps element IDs and updates bound connector `fromId`/`toId` references before inserting.
- **Standalone SVG export (`src/lib/notebooks/scene-io.ts` + `workspace-header.tsx`)**: `exportPageSvg(page, elements)` generates a standalone `794 × 1123` SVG including template backgrounds (`lined`, `grid`, `dotted`) and page elements.
- **PDF, PNG/JPG & ZIP export (`export-share-modal.tsx`, `export-utils.ts`, `printable-notebook.tsx`)**:
  - Supports single-page image (PNG/JPG), single-page A4 PDF, all-pages ZIP archive, and full-notebook A4 PDF with **Compact** (`1.75x`, JPEG) and **Print A4 HD** (`2.2x`, PNG) presets and progress tracking.
  - `PrintableNotebook` mounts a hidden 1:1 A4 vector print root (`#print-notebook-root`) for browser `window.print()` output.

---

## 8. Responsive Behavior & Accessibility

- **Responsive zoom & touch**: `ResizeObserver` auto-fits page width (`computeFitZoom`, `0.35x`–`1.9x`) when `zoomMode === "fit"`; manual zoom supports `0.25x`–`4.0x` via header controls, `Cmd/Ctrl + wheel` (cursor-anchored), and two-finger touch pinch-to-zoom.
- **Adaptive layout**: Page sidebar collapses automatically on narrow viewports (`useIsDesktop`), desktop supports resizable split panels (`react-resizable-panels`), and `FloatingDrawingDock` stays horizontally scrollable inside `calc(100vw - 16px)` with safe-area bottom insets and no page-level horizontal overflow from 320 px to 1920 px.
- **Bangla-first & tokens**: Bangla text nodes set `lang="bn"` with `line-height >= 1.7`; UI chrome uses CSS custom properties from `tokens.css`, Hugeicons, and visible focus states.

---

## 9. Security, Ownership & Validation

- **ACL enforcement (`src/lib/notebooks/access.ts`, `src/lib/notebooks/share-access.ts`)**: All notebook/page reads use `getNotebookForRead` / `getPageForRead` (`owner`, `edit`, `view`); mutations require `getNotebookForWrite` / `getPageForWrite` (`owner`, `edit`); unauthorized lookups return `404` to avoid existence leaks.
- **IDOR protections (`src/app/api/notebooks/[id]/elements/route.ts`)**: `PATCH` verifies `page.notebookId === notebookId`, checks every upserted element ID against existing DB rows to prevent cross-page overwrites (`ELEMENT_PAGE_MISMATCH`), scopes deletes by `pageId`, and stamps `userId` from the authenticated session (`requireUser()`).
- **Boundary validation**: All element upserts (`BatchElementsSchema`), share invites (`ShareInviteSchema`), and scene JSON imports (`PageSceneSchema`) are validated with Zod before use.

---

## 10. Honest Remaining Gaps

Verified gaps not yet implemented in the current codebase:

1. **Sketchy / hand-drawn shape rendering (`roughness`)**: `ElementStyleSchema` accepts `roughness` (`0..2`) for forward compatibility, but `CanvasStage`, `StaticElementBody`, and `exportPageSvg` currently render clean geometric SVG primitives rather than jittered/hand-drawn paths.
2. **SVG export fidelity for strokes & bound connectors**: `exportPageSvg` renders freehand strokes as uniform-width `<polyline>` elements (not `perfect-freehand` variable-width outlines) and renders arrows from their bounding box coordinates rather than `computeConnectorEndpoints` cubic Bézier paths.
3. **Real-time multi-user collaboration**: Sharing supports collaborator roles (`view` / `edit`), but live synchronization is debounced HTTP `PATCH` (last-write-wins per element); there is no WebSocket/CRDT presence or live cursor broadcasting.
4. **Canvas geometry ergonomics**: No interactive rotation handle on selected elements, no smart alignment/distribution snap guides between sibling elements (only fixed 16 px grid snap), and no element grouping/ungrouping container.
5. **Fixed A4 page model**: Canvas coordinates are bounded to A4 sheets (`794 × 1123` px) rather than an unbounded infinite whiteboard; multi-page notebooks paginate vertically as discrete sheets.

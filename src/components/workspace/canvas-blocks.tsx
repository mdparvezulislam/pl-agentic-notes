"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type TextareaHTMLAttributes,
} from "react";

function AutoGrowTextarea({
  value,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { value: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return <textarea ref={ref} rows={1} value={value} {...props} />;
}
import { escapeHtml, useKatex } from "@/lib/use-katex";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  Cancel01Icon,
  CodeIcon,
  Delete02Icon,
  ExternalLinkIcon,
  Globe02Icon,
  PlayIcon,
  VimeoIcon,
  YoutubeIcon,
} from "@hugeicons/core-free-icons";
import type { ElementContent, TextRun } from "@/lib/notebooks/elements";
import { getEffectiveRuns, normalizeRuns } from "@/lib/notebooks/text-runs";
import type { CanvasElement } from "@/store/use-notebook-doc";
import {
  detectVideoProvider,
  hostnameOf,
  isDirectImageUrl,
  toggleListItem,
  vimeoEmbedUrl,
  youtubeEmbedUrl,
} from "@/components/workspace/canvas-utils";

export interface TextSelectionRange {
  elementId: string;
  start: number;
  end: number;
}

export interface BlockProps {
  el: CanvasElement;
  selected: boolean;
  onPatchContent: (content: ElementContent, recordHistory?: boolean) => void;
  onBeginEdit: () => void;
  onEndEdit: () => void;
  onResize?: (width: number, height: number) => void;
  activeTextSelection?: TextSelectionRange | null;
  onTextSelectionChange?: (range: TextSelectionRange | null) => void;
}

const CHROME = { "data-editor-chrome": "1" } as const;

function hasBanglaText(value: string): boolean {
  return /[\u0980-\u09FF]/.test(value);
}

function fontFamilyFor(el: CanvasElement, text = ""): string {
  if (el.style.fontFamily === "bn" || hasBanglaText(text)) return "var(--font-bn)";
  return "var(--font-sans)";
}

function serializeRunsSig(text: string, runs?: ReadonlyArray<TextRun>): string {
  return `${text}::${JSON.stringify(runs ?? null)}`;
}

function renderRunsToDom(root: HTMLElement, text: string, runs?: ReadonlyArray<TextRun>) {
  root.textContent = "";
  const effective = getEffectiveRuns(text, runs);
  for (const run of effective) {
    const span = document.createElement("span");
    span.dataset.run = "1";
    if (run.color) span.style.color = run.color;
    if (typeof run.fontSize === "number") span.style.fontSize = `${run.fontSize}px`;
    if (run.fontWeight) span.style.fontWeight = run.fontWeight;
    if (run.backgroundColor) span.style.backgroundColor = run.backgroundColor;
    span.textContent = run.text;
    root.appendChild(span);
  }
}

function extractDomRuns(root: HTMLElement): { text: string; runs: TextRun[] } {
  const out: TextRun[] = [];
  const walk = (node: Node, inherited: Omit<TextRun, "text">) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const value = node.nodeValue ?? "";
      if (value) out.push({ text: value, ...inherited });
      return;
    }
    if (!(node instanceof HTMLElement)) return;
    if (node.tagName === "BR") {
      // Ignore the single trailing placeholder <br> browsers put in empty contentEditable.
      if (node !== root.lastChild || out.length > 0) {
        out.push({ text: "\n", ...inherited });
      }
      return;
    }

    const nextStyle: Omit<TextRun, "text"> = { ...inherited };
    if (node.dataset.run === "1" || node !== root) {
      if (node.style.color) nextStyle.color = node.style.color;
      if (node.style.fontSize) {
        const parsed = parseFloat(node.style.fontSize);
        if (!Number.isNaN(parsed) && parsed > 0) nextStyle.fontSize = Math.round(parsed);
      }
      if (node.style.fontWeight === "bold" || Number(node.style.fontWeight) >= 600) {
        nextStyle.fontWeight = "bold";
      }
      if (node.style.backgroundColor) nextStyle.backgroundColor = node.style.backgroundColor;
    }

    const isBlock =
      node !== root && (node.tagName === "DIV" || node.tagName === "P") && out.length > 0;
    if (isBlock) {
      const last = out[out.length - 1];
      if (!last.text.endsWith("\n")) out.push({ text: "\n", ...inherited });
    }
    for (const child of node.childNodes) {
      walk(child, nextStyle);
    }
  };

  walk(root, {});
  const normalized = normalizeRuns(out);
  const text = normalized.map((r) => r.text).join("");
  return { text, runs: normalized };
}

function computeSelectionOffsets(root: HTMLElement): { start: number; end: number } | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) {
    return null;
  }

  let charCount = 0;
  let start = 0;
  let end = 0;
  let foundStart = false;
  let foundEnd = false;

  const visit = (node: Node) => {
    if (foundStart && foundEnd) return;
    if (node === range.startContainer) {
      if (node.nodeType === Node.TEXT_NODE) {
        start = charCount + range.startOffset;
        foundStart = true;
      } else {
        let before = 0;
        for (let i = 0; i < range.startOffset; i++) {
          before += (node.childNodes[i]?.textContent ?? "").length;
        }
        start = charCount + before;
        foundStart = true;
      }
    }
    if (node === range.endContainer) {
      if (node.nodeType === Node.TEXT_NODE) {
        end = charCount + range.endOffset;
        foundEnd = true;
      } else {
        let before = 0;
        for (let i = 0; i < range.endOffset; i++) {
          before += (node.childNodes[i]?.textContent ?? "").length;
        }
        end = charCount + before;
        foundEnd = true;
      }
    }
    if (node.nodeType === Node.TEXT_NODE) {
      charCount += (node.nodeValue ?? "").length;
    } else if (node instanceof HTMLElement && node.tagName === "BR") {
      charCount += 1;
    } else {
      for (const child of node.childNodes) {
        visit(child);
      }
    }
  };

  visit(root);
  if (!foundStart || !foundEnd) return null;
  return start <= end ? { start, end } : { start: end, end: start };
}

function restoreSelectionOffsets(root: HTMLElement, start: number, end: number) {
  const sel = window.getSelection();
  if (!sel) return;
  const range = document.createRange();
  let cursor = 0;
  let startNode: Node | null = null;
  let startOff = 0;
  let endNode: Node | null = null;
  let endOff = 0;

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let current = walker.nextNode();
  while (current) {
    const len = (current.nodeValue ?? "").length;
    if (!startNode && cursor + len >= start) {
      startNode = current;
      startOff = Math.max(0, start - cursor);
    }
    if (!endNode && cursor + len >= end) {
      endNode = current;
      endOff = Math.max(0, end - cursor);
      break;
    }
    cursor += len;
    current = walker.nextNode();
  }

  if (startNode && endNode) {
    range.setStart(startNode, startOff);
    range.setEnd(endNode, endOff);
    sel.removeAllRanges();
    sel.addRange(range);
  }
}

interface RichEditableSurfaceProps {
  elementId: string;
  text: string;
  runs?: ReadonlyArray<TextRun>;
  placeholder: string;
  ariaLabel: string;
  lang: "bn" | "en";
  className: string;
  style: React.CSSProperties;
  activeTextSelection?: TextSelectionRange | null;
  onChangeTextAndRuns: (text: string, runs: TextRun[] | undefined) => void;
  onFocus: () => void;
  onBlur: () => void;
  onTextSelectionChange?: (range: TextSelectionRange | null) => void;
  onContentHeightChange?: (scrollHeight: number) => void;
}

function RichEditableSurface({
  elementId,
  text,
  runs,
  placeholder,
  ariaLabel,
  lang,
  className,
  style,
  activeTextSelection,
  onChangeTextAndRuns,
  onFocus,
  onBlur,
  onTextSelectionChange,
  onContentHeightChange,
}: RichEditableSurfaceProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastSigRef = useRef<string>("");
  const lastReportedRef = useRef<string>("");

  const hasPerRunStyling = Boolean(
    runs &&
      runs.some((r) => r.color || r.fontSize || r.fontWeight || r.backgroundColor),
  );

  useEffect(() => {
    const root = editorRef.current;
    if (!root) return;
    const incomingRuns = hasPerRunStyling ? runs : undefined;
    const sig = serializeRunsSig(text, incomingRuns);
    if (sig === lastSigRef.current) return;

    const wasFocused = document.activeElement === root;
    const liveSel = wasFocused ? computeSelectionOffsets(root) : null;
    renderRunsToDom(root, text, incomingRuns);
    lastSigRef.current = sig;

    const targetRange =
      activeTextSelection?.elementId === elementId && activeTextSelection.end > activeTextSelection.start
        ? activeTextSelection
        : liveSel;
    if (wasFocused && targetRange) {
      restoreSelectionOffsets(root, targetRange.start, targetRange.end);
    }
  }, [elementId, text, runs, hasPerRunStyling, activeTextSelection]);

  const reportSelection = useCallback(() => {
    const root = editorRef.current;
    if (!root || !onTextSelectionChange) return;
    const offsets = computeSelectionOffsets(root);
    if (offsets && offsets.end > offsets.start) {
      const key = `${elementId}:${offsets.start}:${offsets.end}`;
      if (key === lastReportedRef.current) return;
      lastReportedRef.current = key;
      onTextSelectionChange({ elementId, start: offsets.start, end: offsets.end });
    } else if (document.activeElement === root) {
      if (lastReportedRef.current === "") return;
      lastReportedRef.current = "";
      onTextSelectionChange(null);
    }
  }, [elementId, onTextSelectionChange]);

  useEffect(() => {
    const onSelectionChange = () => {
      const root = editorRef.current;
      if (!root) return;
      if (document.activeElement === root) {
        reportSelection();
      }
    };
    document.addEventListener("selectionchange", onSelectionChange);
    return () => document.removeEventListener("selectionchange", onSelectionChange);
  }, [reportSelection]);

  return (
    <div className="relative h-full w-full">
      {!text && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-1.5 top-1.5 select-none text-current/45"
          style={{ fontSize: style.fontSize, fontFamily: style.fontFamily, lineHeight: "1.7" }}
        >
          {placeholder}
        </span>
      )}
      <div
        ref={editorRef}
        data-no-drag="1"
        data-rich-editable="1"
        role="textbox"
        aria-multiline="true"
        aria-label={ariaLabel}
        lang={lang}
        contentEditable
        suppressContentEditableWarning
        onFocus={() => {
          onFocus();
          reportSelection();
        }}
        onBlur={() => {
          onBlur();
        }}
        onKeyUp={reportSelection}
        onMouseUp={reportSelection}
        onTouchEnd={reportSelection}
        onInput={(event) => {
          const root = event.currentTarget;
          const { text: nextText, runs: nextRuns } = extractDomRuns(root);
          const hasStyles = nextRuns.some(
            (r) => r.color || r.fontSize || r.fontWeight || r.backgroundColor,
          );
          const effectiveRuns = hasStyles ? nextRuns : undefined;
          lastSigRef.current = serializeRunsSig(nextText, effectiveRuns);
          onChangeTextAndRuns(nextText, effectiveRuns);
          onContentHeightChange?.(root.scrollHeight);
          reportSelection();
        }}
        onPaste={(event) => {
          event.preventDefault();
          const plain = event.clipboardData.getData("text/plain");
          document.execCommand("insertText", false, plain);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            event.currentTarget.blur();
          }
        }}
        style={style}
        className={className}
      />
    </div>
  );
}

/* ────────────────────────────── text ────────────────────────────── */

export function TextBlock({
  el,
  onPatchContent,
  onBeginEdit,
  onEndEdit,
  onResize,
  activeTextSelection,
  onTextSelectionChange,
}: BlockProps) {
  const content = el.content.kind === "text" ? el.content : null;
  const text = content?.text ?? "";
  const textColor = el.style.color ?? "var(--canvas-ink)";

  const isBn = content?.lang === "bn" || hasBanglaText(text);

  return (
    <RichEditableSurface
      elementId={el.id}
      text={text}
      runs={content?.runs}
      placeholder="এখানে লিখুন... / Type here…"
      ariaLabel="Text element"
      lang={isBn ? "bn" : "en"}
      activeTextSelection={activeTextSelection}
      onChangeTextAndRuns={(nextText, nextRuns) =>
        onPatchContent({
          kind: "text",
          text: nextText,
          lang: hasBanglaText(nextText) ? "bn" : (content?.lang ?? "en"),
          ...(nextRuns ? { runs: nextRuns } : {}),
        })
      }
      onFocus={onBeginEdit}
      onBlur={onEndEdit}
      onContentHeightChange={(scrollHeight) => {
        if (!onResize) return;
        const needed = Math.max(40, Math.min(980, scrollHeight + 16));
        if (needed > el.height + 6) {
          onResize(el.width, needed);
        }
      }}
      onTextSelectionChange={onTextSelectionChange}
      style={{
        fontFamily: fontFamilyFor(el, text),
        fontSize: el.style.fontSize ?? 16,
        color: textColor,
      }}
      className={`h-full w-full overflow-visible whitespace-pre-wrap break-words rounded-[var(--radius-sm)] border border-transparent bg-transparent p-1.5 ${
        (el.style.fontSize ?? 16) >= 18 ? "leading-[1.48]" : isBn ? "leading-[1.74]" : "leading-[1.65]"
      } focus:border-line-strong focus:bg-surface/70 focus:outline-none`}
    />
  );
}

/* ───────────────────────────── sticky ───────────────────────────── */

export function StickyBlock({
  el,
  onPatchContent,
  onBeginEdit,
  onEndEdit,
  onResize,
  activeTextSelection,
  onTextSelectionChange,
}: BlockProps) {
  const content = el.content.kind === "sticky" ? el.content : null;
  const colorName = el.style.stickyColor ?? "yellow";
  const bg = `var(--sticky-${colorName})`;
  const fg = `var(--sticky-${colorName}-ink)`;
  const text = content?.text ?? "";

  return (
    <div
      className="flex h-full w-full flex-col rounded-[var(--radius-md)] px-3 py-2.5 shadow-paper"
      style={{ backgroundColor: bg, color: fg }}
    >
      <RichEditableSurface
        elementId={el.id}
        text={text}
        runs={content?.runs}
        placeholder="স্টিকি নোট লিখুন... / Write a note…"
        ariaLabel="Sticky note text"
        lang={hasBanglaText(text) ? "bn" : (content?.lang ?? "en")}
        activeTextSelection={activeTextSelection}
        onChangeTextAndRuns={(nextText, nextRuns) => {
          onPatchContent({
            kind: "sticky",
            text: nextText,
            lang: hasBanglaText(nextText) ? "bn" : (content?.lang ?? "en"),
            ...(nextRuns ? { runs: nextRuns } : {}),
          });
        }}
        onContentHeightChange={(scrollHeight) => {
          if (!onResize) return;
          const needed = Math.max(56, Math.min(920, scrollHeight + 28));
          if (needed > el.height + 6) {
            onResize(el.width, needed);
          }
        }}
        onFocus={onBeginEdit}
        onBlur={onEndEdit}
        onTextSelectionChange={onTextSelectionChange}
        className="h-full w-full overflow-visible whitespace-pre-wrap break-words bg-transparent text-sm leading-[1.7] focus:outline-none"
        style={{
          color: fg,
          fontSize: el.style.fontSize ?? 14,
          fontFamily: hasBanglaText(text) ? "var(--font-bn)" : "var(--font-sans)",
        }}
      />
    </div>
  );
}

/* ───────────────────────────── table ───────────────────────────── */

export function TableBlock({ el, selected, onPatchContent }: BlockProps) {
  if (el.content.kind !== "table") return null;
  const { rows, hasHeader } = el.content;

  function patch(nextRows: string[][], recordHistory = true) {
    onPatchContent({ kind: "table", rows: nextRows, hasHeader }, recordHistory);
  }

  function updateCell(rowIndex: number, colIndex: number, value: string) {
    patch(
      rows.map((row, r) => (r === rowIndex ? row.map((cell, c) => (c === colIndex ? value : cell)) : row)),
      false,
    );
  }

  const columnCount = Math.max(1, ...rows.map((r) => r.length));

  return (
    <div className="flex h-full w-full flex-col overflow-visible">
      <div className="w-full overflow-visible rounded-[var(--radius-md)] border border-line bg-surface">
        <table className="w-full border-collapse text-xs">
          <tbody>
            {rows.map((row, rIdx) => (
              <tr key={rIdx} className={hasHeader && rIdx === 0 ? "bg-paper-deep font-semibold" : ""}>
                {Array.from({ length: columnCount }).map((_, cIdx) => (
                  <td key={cIdx} className="border border-line p-0 align-top">
                    <AutoGrowTextarea
                      data-no-drag="1"
                      value={row[cIdx] ?? ""}
                      onChange={(event) => updateCell(rIdx, cIdx, event.target.value)}
                      aria-label={`Table row ${rIdx + 1} column ${cIdx + 1}`}
                      className="block w-full resize-none overflow-hidden whitespace-pre-wrap break-words bg-transparent px-2 py-1.5 leading-[1.45] text-ink focus:bg-accent-tint/40 focus:outline-none"
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {selected && (
        <div {...CHROME} className="flex flex-wrap items-center gap-1 border-t border-line p-1">
          <button
            type="button"
            onClick={() => patch([...rows, Array.from({ length: columnCount }, () => "")])}
            className="rounded px-1.5 py-0.5 text-[11px] font-medium text-ink-soft hover:bg-paper-deep"
          >
            + Row
          </button>
          <button
            type="button"
            onClick={() => patch(rows.map((row) => [...row, ""]))}
            className="rounded px-1.5 py-0.5 text-[11px] font-medium text-ink-soft hover:bg-paper-deep"
          >
            + Column
          </button>
          {rows.length > 1 && (
            <button
              type="button"
              onClick={() => patch(rows.slice(0, -1))}
              className="rounded px-1.5 py-0.5 text-[11px] font-medium text-danger hover:bg-danger/10"
            >
              − Row
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* ────────────────────────── list / checklist ────────────────────────── */

export function ListBlock({ el, selected, onPatchContent }: BlockProps) {
  if (el.content.kind !== "list") return null;
  const { variant, items } = el.content;

  function patch(nextItems: { text: string; checked?: boolean }[], recordHistory = true) {
    onPatchContent({ kind: "list", variant, items: nextItems }, recordHistory);
  }

  return (
    <div className="flex h-full w-full flex-col overflow-visible rounded-[var(--radius-md)] border border-line bg-surface/95 p-2.5 text-sm text-ink">
      <ul className="flex-1 space-y-2">
        {items.map((item, idx) => (
          <li key={idx} className="flex items-start gap-2">
            {variant === "checklist" ? (
              <input
                data-no-drag="1"
                type="checkbox"
                checked={Boolean(item.checked)}
                onChange={(event) => {
                  // Pure new-array toggle: never clone an Immer draft.
                  patch(toggleListItem(items, idx, event.target.checked));
                }}
                aria-label={`Check item ${idx + 1}`}
                className="mt-1 h-3.5 w-3.5 shrink-0 accent-accent"
              />
            ) : variant === "ordered" ? (
              <span className="mt-0.5 w-4 shrink-0 text-right text-xs font-semibold text-muted">
                {idx + 1}.
              </span>
            ) : (
              <span className="mt-0.5 w-2 shrink-0 text-xs text-muted">•</span>
            )}
            <AutoGrowTextarea
              data-no-drag="1"
              lang={hasBanglaText(item.text) ? "bn" : "en"}
              value={item.text}
              onChange={(event) =>
                patch(
                  items.map((entry, i) =>
                    i === idx ? { ...entry, text: event.target.value } : entry,
                  ),
                  false,
                )
              }
              aria-label={`List item ${idx + 1}`}
              style={{
                fontFamily: hasBanglaText(item.text) ? "var(--font-bn)" : "var(--font-sans)",
              }}
              className={`min-w-0 flex-1 resize-none overflow-hidden whitespace-pre-wrap break-words bg-transparent leading-[1.6] focus:outline-none ${
                item.checked ? "text-muted line-through" : ""
              }`}
            />
            {selected && (
              <button
                {...CHROME}
                type="button"
                onClick={() => patch(items.filter((_, i) => i !== idx))}
                aria-label={`Remove item ${idx + 1}`}
                className="shrink-0 rounded p-0.5 text-muted hover:bg-danger/10 hover:text-danger"
              >
                <HugeiconsIcon icon={Cancel01Icon} size={12} />
              </button>
            )}
          </li>
        ))}
      </ul>
      {selected && (
        <button
          {...CHROME}
          type="button"
          onClick={() => patch([...items, { text: "", checked: false }])}
          className="mt-1 flex items-center gap-1 self-start rounded px-1 py-0.5 text-[11px] font-medium text-ink-soft hover:bg-paper-deep"
        >
          <HugeiconsIcon icon={Add01Icon} size={12} />
          Add item
        </button>
      )}
    </div>
  );
}

/* ────────────────────────────── code ────────────────────────────── */

export function CodeBlock({ el, onPatchContent }: BlockProps) {
  if (el.content.kind !== "code") return null;
  const { code, language } = el.content;

  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-[var(--radius-md)] border border-line bg-[#18181B]">
      <div
        {...CHROME}
        className="flex items-center justify-between border-b border-white/10 px-2 py-1 text-[11px] font-medium text-[#A1A1AA]"
      >
        <span className="flex items-center gap-1">
          <HugeiconsIcon icon={CodeIcon} size={12} />
          {language}
        </span>
        <span lang="bn">কোড এডিট করুন</span>
      </div>
      <textarea
        data-no-drag="1"
        value={code}
        spellCheck={false}
        onChange={(event) =>
          onPatchContent({ kind: "code", code: event.target.value, language }, false)
        }
        aria-label="Code editor"
        className="h-full w-full resize-none bg-transparent p-3 font-mono text-xs leading-relaxed text-[#F4F4F5] focus:outline-none"
      />
    </div>
  );
}

/* ──────────────────────────── equation ──────────────────────────── */

export function EquationBlock({ el, selected, onPatchContent }: BlockProps) {
  const [editing, setEditing] = useState(false);
  // KaTeX loads on demand — a notebook without equations never downloads it.
  const katex = useKatex();
  if (el.content.kind !== "equation") return null;
  const { latex, displayMode } = el.content;

  let html = "";
  if (katex) {
    try {
      html = katex.renderToString(latex || "\\text{ }", { throwOnError: false, displayMode });
    } catch {
      html = escapeHtml(latex);
    }
  } else {
    // Still loading: show the source so the block is never blank.
    html = escapeHtml(latex);
  }

  if (editing) {
    return (
      <div className="flex h-full w-full flex-col gap-1 rounded-[var(--radius-md)] border border-accent bg-surface p-2">
        <textarea
          data-no-drag="1"
          autoFocus
          value={latex}
          spellCheck={false}
          onChange={(event) =>
            onPatchContent(
              { kind: "equation", latex: event.target.value, displayMode },
              false,
            )
          }
          onBlur={() => setEditing(false)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.stopPropagation();
              setEditing(false);
            }
          }}
          aria-label="LaTeX equation source"
          className="min-h-8 w-full flex-1 resize-none rounded bg-paper p-1.5 font-mono text-[11px] text-ink focus:outline-none"
        />
        {/* Live KaTeX preview while typing. */}
        <div
          className="max-h-[55%] shrink-0 overflow-auto rounded border border-line bg-paper/60 px-1.5 py-1 text-[11px] text-ink"
          aria-live="polite"
          dangerouslySetInnerHTML={{ __html: html }}
        />
        <span className="shrink-0 text-[11px] text-muted" lang="bn">
          Esc চাপলে সেভ হবে
        </span>
      </div>
    );
  }

  return (
    <div className="group relative h-full w-full overflow-visible rounded-[var(--radius-md)] border border-line bg-surface p-2 text-ink">
      <div dangerouslySetInnerHTML={{ __html: html }} />
      {(selected || editing) && (
        <button
          {...CHROME}
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            setEditing(true);
          }}
          className="absolute right-1 top-1 rounded bg-surface/90 px-1.5 py-0.5 text-[11px] font-medium text-ink-soft shadow-sm hover:bg-paper-deep"
        >
          Edit LaTeX
        </button>
      )}
    </div>
  );
}

/* ────────────────────────────── link ────────────────────────────── */

export function LinkBlock({ el }: BlockProps) {
  const [playing, setPlaying] = useState(false);
  if (el.content.kind !== "link") return null;
  const { url, title, description, thumbnailUrl, provider } = el.content;

  const videoProvider =
    provider === "youtube" || provider === "vimeo" ? provider : detectVideoProvider(url);
  const embedUrl =
    videoProvider === "youtube"
      ? youtubeEmbedUrl(url)
      : videoProvider === "vimeo"
        ? vimeoEmbedUrl(url)
        : null;

  if (playing && embedUrl) {
    return (
      <div className="h-full w-full overflow-hidden rounded-[var(--radius-md)] border border-line bg-black">
        <iframe
          src={embedUrl}
          title={title ?? "Video embed"}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="h-full w-full"
        />
      </div>
    );
  }

  if (isDirectImageUrl(url)) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noreferrer noopener"
        aria-label={title ?? "Open image in a new tab"}
        className="block h-full w-full overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface"
      >
        <img
          src={url}
          alt={title ?? "Linked image"}
          className="h-full w-full object-cover"
        />
      </a>
    );
  }

  const ProviderIcon =
    videoProvider === "youtube" ? YoutubeIcon : videoProvider === "vimeo" ? VimeoIcon : Globe02Icon;

  if (embedUrl) {
    return (
      <div className="relative flex h-full w-full flex-col overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface shadow-sm">
        <button
          type="button"
          onClick={() => setPlaying(true)}
          aria-label={`Play ${title ?? "video"}`}
          className="group relative flex h-full w-full items-center justify-center overflow-hidden"
        >
          {thumbnailUrl ? (
                    <img
              src={thumbnailUrl}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <span className="absolute inset-0 bg-paper-deep" />
          )}
          <span className="relative z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-black/70 text-white shadow-lift transition-transform group-hover:scale-105">
            <HugeiconsIcon icon={PlayIcon} size={20} />
          </span>
          <span className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/75 to-transparent p-2 pt-6 text-left">
            <span className="block truncate text-xs font-semibold text-white">
              {title ?? url}
            </span>
            <span className="mt-0.5 flex items-center gap-1 text-[11px] text-white/80">
              <HugeiconsIcon icon={ProviderIcon} size={11} />
              {hostnameOf(url)}
            </span>
          </span>
        </button>
        {el.content.kind === "link" && (
          <a
            href={url}
            target="_blank"
            rel="noreferrer noopener"
            className="absolute right-1.5 top-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
            aria-label="Open video page in a new tab"
          >
            <HugeiconsIcon icon={ExternalLinkIcon} size={12} />
          </a>
        )}
      </div>
    );
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer noopener"
      className="flex h-full w-full flex-col overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface shadow-sm hover:border-accent"
    >
      <div className="flex min-h-0 flex-1">
        {thumbnailUrl && (
                <img
            src={thumbnailUrl}
            alt=""
            className="h-full w-28 shrink-0 object-cover"
          />
        )}
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 p-2.5">
          <span className="flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-muted">
            <HugeiconsIcon icon={ProviderIcon} size={11} />
            {hostnameOf(url)}
          </span>
          <p className="truncate text-xs font-semibold text-ink">{title ?? url}</p>
          <p className="line-clamp-2 text-[11px] leading-snug text-muted">
            {description ?? url}
          </p>
        </div>
      </div>
      <div
        {...CHROME}
        className="flex items-center justify-between border-t border-line px-2 py-1 text-[11px] text-muted"
      >
        <span lang="bn">নতুন ট্যাবে খুলবে</span>
        <HugeiconsIcon icon={ExternalLinkIcon} size={11} />
      </div>
    </a>
  );
}

/* ───────────────────────────── image/file ───────────────────────────── */

export function ImageBlock({ el }: BlockProps) {
  if (el.content.kind !== "image") return null;
  return (
    <img
      src={el.content.url}
      alt={el.content.alt ?? "Uploaded image"}
      className="h-full w-full rounded-[var(--radius-sm)] object-contain"
    />
  );
}

export function FileBlock({ el }: BlockProps) {
  if (el.content.kind !== "file") return null;
  return (
    <a
      href={el.content.url}
      download={el.content.fileName}
      target="_blank"
      rel="noreferrer noopener"
      className="flex h-full w-full items-center justify-between gap-2 rounded-[var(--radius-md)] border border-line bg-paper px-3 py-2 text-xs text-ink hover:bg-paper-deep"
    >
      <span className="min-w-0 truncate font-medium">{el.content.fileName}</span>
      <span className="shrink-0 rounded bg-accent-tint px-2 py-0.5 text-[11px] font-semibold text-accent-ink">
        Download
      </span>
    </a>
  );
}

/* ───────────────────────────── helpers ───────────────────────────── */

export function DeleteBlockButton({ onDelete }: { onDelete: () => void }) {
  return (
    <button
      {...CHROME}
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onDelete();
      }}
      aria-label="Delete block"
      className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-surface text-danger shadow-sm hover:bg-danger/10"
    >
      <HugeiconsIcon icon={Delete02Icon} size={12} />
    </button>
  );
}

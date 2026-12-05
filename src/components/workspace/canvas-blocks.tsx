"use client";

import { useState } from "react";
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
import type { ElementContent } from "@/lib/notebooks/elements";
import type { CanvasElement } from "@/store/use-notebook-doc";
import {
  detectVideoProvider,
  hostnameOf,
  isDirectImageUrl,
  toggleListItem,
  vimeoEmbedUrl,
  youtubeEmbedUrl,
} from "@/components/workspace/canvas-utils";

export interface BlockProps {
  el: CanvasElement;
  selected: boolean;
  onPatchContent: (content: ElementContent, recordHistory?: boolean) => void;
  onBeginEdit: () => void;
  onEndEdit: () => void;
  onResize?: (width: number, height: number) => void;
}

const CHROME = { "data-editor-chrome": "1" } as const;

function hasBanglaText(value: string): boolean {
  return /[\u0980-\u09FF]/.test(value);
}

function fontFamilyFor(el: CanvasElement, text = ""): string {
  if (el.style.fontFamily === "bn" || hasBanglaText(text)) return "var(--font-bn)";
  return "var(--font-sans)";
}

/* ────────────────────────────── text ────────────────────────────── */

export function TextBlock({ el, onPatchContent, onBeginEdit, onEndEdit }: BlockProps) {
  const content = el.content.kind === "text" ? el.content : null;
  const text = content?.text ?? "";
  const textColor = el.style.color ?? "var(--canvas-ink)";

  const isBn = content?.lang === "bn" || hasBanglaText(text);

  return (
    <textarea
      data-no-drag="1"
      lang={isBn ? "bn" : "en"}
      value={text}
      onChange={(event) =>
        onPatchContent({
          kind: "text",
          text: event.target.value,
          lang: hasBanglaText(event.target.value) ? "bn" : (content?.lang ?? "en"),
        })
      }
      onFocus={onBeginEdit}
      onBlur={onEndEdit}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          event.currentTarget.blur();
        }
      }}
      placeholder="এখানে লিখুন... / Type here…"
      aria-label="Text element"
      style={{
        fontFamily: fontFamilyFor(el, text),
        fontSize: el.style.fontSize ?? 16,
        color: textColor,
      }}
      className="h-full w-full resize-none whitespace-pre-wrap break-words rounded-[var(--radius-sm)] border border-transparent bg-transparent p-1.5 leading-[1.7] focus:border-line-strong focus:bg-surface/70 focus:outline-none"
    />
  );
}

/* ───────────────────────────── sticky ───────────────────────────── */

export function StickyBlock({ el, onPatchContent, onBeginEdit, onEndEdit, onResize }: BlockProps) {
  const content = el.content.kind === "sticky" ? el.content : null;
  const colorName = el.style.stickyColor ?? "yellow";
  const bg = `var(--sticky-${colorName})`;
  const fg = `var(--sticky-${colorName}-ink)`;
  const text = content?.text ?? "";

  function syncHeight(textarea: HTMLTextAreaElement) {
    if (!onResize) return;
    const prev = textarea.style.height;
    textarea.style.height = "auto";
    const needed = Math.max(56, Math.min(420, textarea.scrollHeight + 20));
    textarea.style.height = prev;
    if (Math.abs(needed - el.height) > 6) {
      onResize(el.width, needed);
    }
  }

  return (
    <div
      className="flex h-full w-full flex-col rounded-[var(--radius-md)] px-3 py-2.5 shadow-paper"
      style={{ backgroundColor: bg, color: fg }}
    >
      <textarea
        data-no-drag="1"
        lang={hasBanglaText(text) ? "bn" : (content?.lang ?? "en")}
        value={text}
        onChange={(event) => {
          onPatchContent({
            kind: "sticky",
            text: event.target.value,
            lang: hasBanglaText(event.target.value) ? "bn" : (content?.lang ?? "en"),
          });
          syncHeight(event.currentTarget);
        }}
        onFocus={onBeginEdit}
        onBlur={onEndEdit}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            event.currentTarget.blur();
          }
        }}
        placeholder="স্টিকি নোট লিখুন... / Write a note…"
        aria-label="Sticky note text"
        className="h-full w-full resize-none overflow-hidden bg-transparent text-sm leading-relaxed placeholder:text-current/50 focus:outline-none"
        style={{
          color: fg,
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
    <div className="flex h-full w-full flex-col overflow-auto rounded-[var(--radius-md)] border border-line bg-surface">
      <table className="w-full border-collapse text-xs">
        <tbody>
          {rows.map((row, rIdx) => (
            <tr key={rIdx} className={hasHeader && rIdx === 0 ? "bg-paper-deep font-semibold" : ""}>
              {Array.from({ length: columnCount }).map((_, cIdx) => (
                <td key={cIdx} className="border border-line p-0 align-top">
                  <input
                    data-no-drag="1"
                    value={row[cIdx] ?? ""}
                    onChange={(event) => updateCell(rIdx, cIdx, event.target.value)}
                    aria-label={`Table row ${rIdx + 1} column ${cIdx + 1}`}
                    className="w-full bg-transparent px-2 py-1.5 text-ink focus:bg-accent-tint/40 focus:outline-none"
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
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
    <div className="flex h-full w-full flex-col overflow-auto rounded-[var(--radius-md)] border border-line bg-surface/95 p-2.5 text-sm text-ink">
      <ul className="flex-1 space-y-1.5">
        {items.map((item, idx) => (
          <li key={idx} className="flex items-center gap-2">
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
                className="h-3.5 w-3.5 shrink-0 accent-accent"
              />
            ) : variant === "ordered" ? (
              <span className="w-4 shrink-0 text-right text-xs font-semibold text-muted">
                {idx + 1}.
              </span>
            ) : (
              <span className="w-2 shrink-0 text-xs text-muted">•</span>
            )}
            <textarea
              data-no-drag="1"
              rows={Math.max(1, item.text.split("\n").length)}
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
              className={`min-w-0 flex-1 resize-none whitespace-pre-wrap break-words bg-transparent leading-[1.65] focus:outline-none ${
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
    <div className="group relative h-full w-full overflow-auto rounded-[var(--radius-md)] border border-line bg-surface p-2 text-ink">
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

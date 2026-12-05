"use client";

import { useEffect, useState } from "react";

type KatexNamespace = typeof import("katex");
type Katex = KatexNamespace["default"];

/**
 * KaTeX is ~264 kB of JS plus ~28 kB of CSS. Almost no page needs it on first
 * paint, so it is loaded on demand the first time an equation is rendered and
 * then cached for the rest of the session.
 */
let cached: Katex | null = null;
let pending: Promise<Katex> | null = null;

function loadKatex(): Promise<Katex> {
  if (cached) return Promise.resolve(cached);
  if (!pending) {
    pending = Promise.all([import("katex"), import("katex/dist/katex.min.css")])
      .then(([mod]) => {
        cached = mod.default;
        return cached;
      })
      .catch((error: unknown) => {
        // Allow the next mount to retry instead of caching a failure.
        pending = null;
        throw error;
      });
  }
  return pending;
}

/**
 * Returns the KaTeX module as soon as it has loaded, `null` before that.
 * Callers must render a plain-text fallback while it is `null`.
 */
export function useKatex(): Katex | null {
  const [katex, setKatex] = useState<Katex | null>(cached);

  useEffect(() => {
    if (cached) return;
    let alive = true;
    loadKatex()
      .then((mod) => {
        if (alive) setKatex(mod);
      })
      .catch(() => {
        // Keep the raw-LaTeX fallback; nothing else to do offline.
      });
    return () => {
      alive = false;
    };
  }, []);

  return katex;
}

/** Escape user LaTeX so the fallback can never inject markup. */
export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

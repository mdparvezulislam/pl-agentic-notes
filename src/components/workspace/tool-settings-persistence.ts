"use client";

import { useEffect } from "react";
import {
  useNotebookDoc,
  type NotebookToolSettings,
  type PersistedToolSettings,
  type StickyColorName,
} from "@/store/use-notebook-doc";

export const TOOL_SETTINGS_STORAGE_KEY = "pan.toolSettings.v1";
const SERVER_PERSIST_DEBOUNCE_MS = 900;

/**
 * `/api/settings` only accepts `name | locale | banglaDigits` today, so a
 * `toolSettings` PATCH succeeds but is silently stripped. We probe once, then
 * stop calling the server and keep localStorage as the source of truth. If the
 * route starts accepting the field, server persistence resumes automatically.
 */
let serverPersistDisabled = false;

function sanitizeEntry(value: unknown): PersistedToolSettings[string] | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const source = value as Record<string, unknown>;
  const entry: PersistedToolSettings[string] = {};
  if (typeof source.color === "string" && source.color.trim()) entry.color = source.color.trim();
  if (typeof source.strokeWidth === "number" && Number.isFinite(source.strokeWidth)) {
    entry.strokeWidth = source.strokeWidth;
  }
  if (typeof source.opacity === "number" && Number.isFinite(source.opacity)) {
    entry.opacity = source.opacity;
  }
  if (typeof source.fontSize === "number" && Number.isFinite(source.fontSize)) {
    entry.fontSize = source.fontSize;
  }
  return Object.keys(entry).length > 0 ? entry : null;
}

/** Validates an untrusted (localStorage/JSON) blob before it reaches the store. */
export function sanitizePersistedToolSettings(value: unknown): PersistedToolSettings | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const out: PersistedToolSettings = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    const entry = sanitizeEntry(raw);
    if (entry) out[key] = entry;
  }
  return Object.keys(out).length > 0 ? out : null;
}

export function parseStoredToolSettings(raw: string | null): PersistedToolSettings | null {
  if (!raw) return null;
  try {
    return sanitizePersistedToolSettings(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** Maps the live store shape onto the JSON persisted in users.settings + localStorage. */
export function toPersistedToolSettings(
  toolSettings: NotebookToolSettings,
  stickyColor: StickyColorName,
): PersistedToolSettings {
  const pick = (config: { color: string; strokeWidth: number; opacity?: number }) => ({
    color: config.color,
    strokeWidth: config.strokeWidth,
    ...(typeof config.opacity === "number" ? { opacity: config.opacity } : {}),
  });

  return {
    pen: pick(toolSettings.pen),
    pencil: pick(toolSettings.pencil),
    highlighter: pick(toolSettings.highlighter),
    shape: pick(toolSettings.shape),
    eraser: { strokeWidth: toolSettings.eraser.strokeWidth },
    text: { color: toolSettings.text.color, fontSize: toolSettings.text.fontSize },
    sticky: { color: stickyColor },
  };
}

function readLocal(): PersistedToolSettings | null {
  if (typeof window === "undefined") return null;
  try {
    return parseStoredToolSettings(window.localStorage.getItem(TOOL_SETTINGS_STORAGE_KEY));
  } catch {
    return null;
  }
}

function writeLocal(payload: PersistedToolSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TOOL_SETTINGS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Storage can be unavailable (private mode / quota); in-memory state still works.
  }
}

async function persistToServer(payload: PersistedToolSettings): Promise<void> {
  if (serverPersistDisabled) return;
  try {
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toolSettings: payload }),
    });
    if (!res.ok) {
      serverPersistDisabled = true;
      return;
    }
    const data = (await res.json()) as {
      user?: { settings?: { toolSettings?: unknown } };
    };
    // The route stripped the unknown field — keep localStorage as source of truth.
    if (!data.user?.settings?.toolSettings) serverPersistDisabled = true;
  } catch {
    serverPersistDisabled = true;
  }
}

/**
 * Loads saved tool settings (localStorage wins over the server seed) and keeps
 * both places in sync as the user changes colours/thickness.
 */
export function useToolSettingsPersistence(seed: PersistedToolSettings | null): void {
  useEffect(() => {
    const state = useNotebookDoc.getState();
    const local = readLocal();
    state.hydrateToolSettings(local ?? seed);

    let timer: ReturnType<typeof setTimeout> | null = null;
    let lastPayload = "";

    const unsubscribe = useNotebookDoc.subscribe((next, previous) => {
      // Ignore element/save updates: only tool settings and sticky colour matter.
      if (
        next.toolSettings === previous.toolSettings &&
        next.stickyColor === previous.stickyColor
      ) {
        return;
      }
      const payload = toPersistedToolSettings(next.toolSettings, next.stickyColor);
      writeLocal(payload);

      const serialized = JSON.stringify(payload);
      if (serialized === lastPayload) return;
      lastPayload = serialized;

      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        void persistToServer(payload);
      }, SERVER_PERSIST_DEBOUNCE_MS);
    });

    return () => {
      unsubscribe();
      if (timer) clearTimeout(timer);
    };
  }, [seed]);
}

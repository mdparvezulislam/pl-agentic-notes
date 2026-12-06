"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type SpeechLangMode = "bn-BD" | "en-US";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

interface WindowWithSpeech extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

function getSpeechConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as WindowWithSpeech;
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export interface UseLiveSpeechOptions {
  lang: SpeechLangMode;
  onFinalText: (text: string) => void;
  onError?: (message: string) => void;
}

interface PendingInterim {
  entries: Array<{ index: number; fullText: string; delta: string }>;
}

/**
 * Reliable continuous Web Speech API hook for mobile & desktop:
 * - Tracks committed text per `resultIndex` so interim flushes on pause NEVER
 *   force `rec.stop()` and NEVER duplicate words when `isFinal` arrives later.
 * - Retries transient `start()`/`onend` races cleanly on mobile Chrome & Safari.
 */
export function useLiveSpeech({ lang, onFinalText, onError }: UseLiveSpeechOptions) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState("");

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const shouldListenRef = useRef(false);
  const onFinalTextRef = useRef(onFinalText);
  const onErrorRef = useRef(onError);
  const langRef = useRef(lang);

  const committedByIndexRef = useRef<Map<number, string>>(new Map());
  const pendingInterimRef = useRef<PendingInterim>({ entries: [] });
  const lastCommittedRef = useRef<{ text: string; at: number }>({ text: "", at: 0 });
  const flushTimerRef = useRef<number | null>(null);
  const restartTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setSupported(getSpeechConstructor() !== null);
  }, []);

  useEffect(() => {
    onFinalTextRef.current = onFinalText;
  }, [onFinalText]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  const clearTimers = useCallback(() => {
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  const commitText = useCallback((raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    const now = Date.now();
    if (
      lastCommittedRef.current.text === clean &&
      now - lastCommittedRef.current.at < 1200
    ) {
      return;
    }
    lastCommittedRef.current = { text: clean, at: now };
    onFinalTextRef.current(clean);
  }, []);

  const flushInterim = useCallback(() => {
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    const entries = pendingInterimRef.current.entries;
    if (entries.length === 0) return;
    pendingInterimRef.current = { entries: [] };
    setInterimText("");

    const parts: string[] = [];
    for (const entry of entries) {
      committedByIndexRef.current.set(entry.index, entry.fullText);
      if (entry.delta) parts.push(entry.delta);
    }
    if (parts.length > 0) {
      commitText(parts.join(" "));
    }
  }, [commitText]);

  const stop = useCallback(() => {
    shouldListenRef.current = false;
    clearTimers();
    flushInterim();
    committedByIndexRef.current.clear();
    setListening(false);
    setInterimText("");
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        // Ignore stop errors on cleanup
      }
    }
  }, [clearTimers, flushInterim]);

  useEffect(() => {
    langRef.current = lang;
    // Restart active recognition when switching Bangla/English mid-session.
    if (shouldListenRef.current && recognitionRef.current) {
      flushInterim();
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors during restart
      }
    }
  }, [lang, flushInterim]);

  const start = useCallback(() => {
    const Ctor = getSpeechConstructor();
    if (!Ctor) {
      onErrorRef.current?.("এই ব্রাউজারে লাইভ ভয়েস সাপোর্ট নেই — AI Auto মোড ব্যবহার করুন।");
      return false;
    }

    stop();
    shouldListenRef.current = true;
    setListening(true);

    const launch = (attempt = 0) => {
      if (!shouldListenRef.current) return;
      committedByIndexRef.current.clear();
      pendingInterimRef.current = { entries: [] };

      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = langRef.current;

      rec.onresult = (event) => {
        if (flushTimerRef.current !== null) {
          window.clearTimeout(flushTimerRef.current);
          flushTimerRef.current = null;
        }

        const finalizedParts: string[] = [];
        const interimEntries: Array<{ index: number; fullText: string; delta: string }> = [];
        const interimDisplayParts: string[] = [];

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const res = event.results[i];
          const alt = res?.[0];
          const fullText = alt?.transcript ?? "";
          if (!fullText.trim()) continue;

          const alreadyCommitted = committedByIndexRef.current.get(i) ?? "";
          const delta = fullText.startsWith(alreadyCommitted)
            ? fullText.slice(alreadyCommitted.length).trim()
            : fullText.trim();

          if (res.isFinal) {
            committedByIndexRef.current.set(i, fullText);
            if (delta) finalizedParts.push(delta);
          } else if (delta) {
            interimEntries.push({ index: i, fullText, delta });
            interimDisplayParts.push(delta);
          }
        }

        if (finalizedParts.length > 0) {
          commitText(finalizedParts.join(" "));
        }

        pendingInterimRef.current = { entries: interimEntries };
        const preview = interimDisplayParts.join(" ").trim();
        setInterimText(preview);

        if (preview) {
          // Commit uncommitted interim text after 1.6s pause without tearing down the mic.
          flushTimerRef.current = window.setTimeout(() => {
            flushInterim();
          }, 1600);
        }
      };

      rec.onerror = (event) => {
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          shouldListenRef.current = false;
          clearTimers();
          pendingInterimRef.current = { entries: [] };
          setListening(false);
          setInterimText("");
          onErrorRef.current?.("মাইক্রোফোনের অনুমতি পাওয়া যায়নি। ব্রাউজার সেটিংস থেকে Allow করুন।");
          return;
        }
        if (event.error === "audio-capture") {
          shouldListenRef.current = false;
          clearTimers();
          pendingInterimRef.current = { entries: [] };
          setListening(false);
          setInterimText("");
          onErrorRef.current?.("মাইক্রোফোন পাওয়া যায়নি।");
        }
        // Transient errors like "no-speech", "aborted", "network" recover via onend.
      };

      rec.onend = () => {
        flushInterim();
        if (recognitionRef.current === rec) {
          recognitionRef.current = null;
        }
        if (shouldListenRef.current) {
          restartTimerRef.current = window.setTimeout(() => {
            if (shouldListenRef.current) launch(0);
          }, 220);
        } else {
          setListening(false);
        }
      };

      recognitionRef.current = rec;
      try {
        rec.start();
        setListening(true);
      } catch {
        if (shouldListenRef.current && attempt < 3) {
          restartTimerRef.current = window.setTimeout(() => {
            if (shouldListenRef.current) launch(attempt + 1);
          }, 300);
        } else {
          shouldListenRef.current = false;
          setListening(false);
          onErrorRef.current?.("ভয়েস সেশন চালু করা যায়নি — AI Auto মোড ব্যবহার করুন।");
        }
      }
    };

    launch(0);
    return true;
  }, [clearTimers, commitText, flushInterim, stop]);

  useEffect(() => stop, [stop]);

  return {
    supported,
    listening,
    interimText,
    start,
    stop,
  };
}

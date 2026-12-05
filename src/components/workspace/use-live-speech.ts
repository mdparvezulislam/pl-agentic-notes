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

/**
 * Reliable Web Speech API hook for mobile & desktop:
 * - Commits `isFinal` segments immediately
 * - Flushes uncommitted `interim` text on 1.5s pause, on `onend`, and on `stop()`
 *   so spoken words are never lost when mobile Chrome/Safari resets interim buffers.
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

  const latestInterimRef = useRef("");
  const lastCommittedRef = useRef<{ text: string; at: number }>({ text: "", at: 0 });
  const flushTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setSupported(getSpeechConstructor() !== null);
  }, []);

  useEffect(() => {
    onFinalTextRef.current = onFinalText;
  }, [onFinalText]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  const clearFlushTimer = useCallback(() => {
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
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
    clearFlushTimer();
    const pending = latestInterimRef.current.trim();
    if (!pending) return;
    latestInterimRef.current = "";
    setInterimText("");
    commitText(pending);
  }, [clearFlushTimer, commitText]);

  useEffect(() => {
    langRef.current = lang;
    // Flush & restart active recognition when switching Bangla/English mid-session.
    if (shouldListenRef.current && recognitionRef.current) {
      flushInterim();
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors during restart
      }
    }
  }, [lang, flushInterim]);

  const stop = useCallback(() => {
    shouldListenRef.current = false;
    flushInterim();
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
  }, [flushInterim]);

  const start = useCallback(() => {
    const Ctor = getSpeechConstructor();
    if (!Ctor) {
      onErrorRef.current?.("এই ব্রাউজারে লাইভ ভয়েস সাপোর্ট নেই — AI Auto মোড ব্যবহার করুন।");
      return false;
    }

    stop();
    shouldListenRef.current = true;
    setListening(true);

    const launch = () => {
      if (!shouldListenRef.current) return;
      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = langRef.current;

      rec.onresult = (event) => {
        clearFlushTimer();
        let interim = "";
        const finalized: string[] = [];

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const res = event.results[i];
          const alt = res?.[0];
          if (!alt?.transcript) continue;
          if (res.isFinal) {
            const clean = alt.transcript.trim();
            if (clean) finalized.push(clean);
          } else {
            interim += alt.transcript;
          }
        }

        if (finalized.length > 0) {
          latestInterimRef.current = "";
          setInterimText("");
          commitText(finalized.join(" "));
        }

        const cleanInterim = interim.trim();
        if (cleanInterim) {
          latestInterimRef.current = cleanInterim;
          setInterimText(cleanInterim);
          // Auto-commit interim text if user pauses 1.5s without browser firing isFinal.
          flushTimerRef.current = window.setTimeout(() => {
            flushInterim();
            if (shouldListenRef.current && recognitionRef.current === rec) {
              try {
                rec.stop();
              } catch {
                // Will restart via onend
              }
            }
          }, 1500);
        } else if (finalized.length > 0) {
          latestInterimRef.current = "";
          setInterimText("");
        }
      };

      rec.onerror = (event) => {
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          shouldListenRef.current = false;
          clearFlushTimer();
          latestInterimRef.current = "";
          setListening(false);
          setInterimText("");
          onErrorRef.current?.("মাইক্রোফোনের অনুমতি পাওয়া যায়নি। ব্রাউজার সেটিংস থেকে Allow করুন।");
          return;
        }
        if (event.error === "audio-capture") {
          shouldListenRef.current = false;
          clearFlushTimer();
          latestInterimRef.current = "";
          setListening(false);
          setInterimText("");
          onErrorRef.current?.("মাইক্রোফোন পাওয়া যায়নি।");
        }
      };

      rec.onend = () => {
        flushInterim();
        // Android Chrome stops recognition after a pause; keep it alive while active.
        if (shouldListenRef.current) {
          window.setTimeout(() => {
            if (shouldListenRef.current) launch();
          }, 120);
        } else {
          setListening(false);
        }
      };

      recognitionRef.current = rec;
      try {
        rec.start();
      } catch {
        shouldListenRef.current = false;
        setListening(false);
      }
    };

    launch();
    return true;
  }, [clearFlushTimer, commitText, flushInterim, stop]);

  useEffect(() => stop, [stop]);

  return {
    supported,
    listening,
    interimText,
    start,
    stop,
  };
}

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

export function useLiveSpeech({ lang, onFinalText, onError }: UseLiveSpeechOptions) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState("");

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const shouldListenRef = useRef(false);
  const onFinalTextRef = useRef(onFinalText);
  const onErrorRef = useRef(onError);
  const langRef = useRef(lang);

  useEffect(() => {
    setSupported(getSpeechConstructor() !== null);
  }, []);

  useEffect(() => {
    onFinalTextRef.current = onFinalText;
  }, [onFinalText]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    langRef.current = lang;
    // Restart active recognition when the user switches Bangla/English mid-session.
    if (shouldListenRef.current && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors during restart
      }
    }
  }, [lang]);

  const stop = useCallback(() => {
    shouldListenRef.current = false;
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
  }, []);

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

        setInterimText(interim.trim());
        if (finalized.length > 0) {
          onFinalTextRef.current(finalized.join(" "));
        }
      };

      rec.onerror = (event) => {
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          shouldListenRef.current = false;
          setListening(false);
          setInterimText("");
          onErrorRef.current?.("মাইক্রোফোনের অনুমতি পাওয়া যায়নি। ব্রাউজার সেটিংস থেকে Allow করুন।");
          return;
        }
        if (event.error === "audio-capture") {
          shouldListenRef.current = false;
          setListening(false);
          setInterimText("");
          onErrorRef.current?.("মাইক্রোফোন পাওয়া যায়নি।");
        }
      };

      rec.onend = () => {
        setInterimText("");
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
  }, [stop]);

  useEffect(() => stop, [stop]);

  return {
    supported,
    listening,
    interimText,
    start,
    stop,
  };
}

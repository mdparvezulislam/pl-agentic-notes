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

function hasMediaRecorderSupport(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  return Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== "undefined";
}

function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  for (const mime of [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ]) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return "";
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
 * Reliable continuous voice dictation hook for mobile & desktop:
 * 1. Uses free browser Web Speech API (`SpeechRecognition`) for instant live captions.
 * 2. Automatically falls back to `MediaRecorder` -> `/api/voice/transcribe` (free Gemini STT)
 *    when `SpeechRecognition` is unavailable or returns `network` / `service-not-allowed` /
 *    `language-not-supported` (common on Brave, Firefox, iOS WebViews, and restricted Chromium).
 */
export function useLiveSpeech({ lang, onFinalText, onError }: UseLiveSpeechOptions) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [interimText, setInterimText] = useState("");

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const recorderStartedAtRef = useRef<number>(0);

  const shouldListenRef = useRef(false);
  const activeEngineRef = useRef<"speech" | "recorder" | null>(null);
  const onFinalTextRef = useRef(onFinalText);
  const onErrorRef = useRef(onError);
  const langRef = useRef(lang);

  const committedByIndexRef = useRef<Map<number, string>>(new Map());
  const pendingInterimRef = useRef<PendingInterim>({ entries: [] });
  const lastCommittedRef = useRef<{ text: string; at: number }>({ text: "", at: 0 });
  const flushTimerRef = useRef<number | null>(null);
  const restartTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setSupported(getSpeechConstructor() !== null || hasMediaRecorderSupport());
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

  const stopMediaStream = useCallback(() => {
    const stream = mediaStreamRef.current;
    mediaStreamRef.current = null;
    if (stream) {
      stream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
    }
  }, []);

  const stopSpeechRecognition = useCallback(() => {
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

  const startRecorder = useCallback(async (): Promise<boolean> => {
    if (!hasMediaRecorderSupport()) {
      shouldListenRef.current = false;
      activeEngineRef.current = null;
      setListening(false);
      setInterimText("");
      onErrorRef.current?.("এই ব্রাউজারে মাইক্রোফোন রেকর্ডিং সাপোর্ট নেই।");
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!shouldListenRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return false;
      }

      mediaStreamRef.current = stream;
      audioChunksRef.current = [];
      const mimeType = pickSupportedAudioMime();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        stopMediaStream();
        const chunks = audioChunksRef.current;
        audioChunksRef.current = [];
        mediaRecorderRef.current = null;

        const durationSec = Math.max(
          1,
          Math.round((Date.now() - recorderStartedAtRef.current) / 1000),
        );
        const blob = new Blob(chunks, {
          type: mimeType || recorder.mimeType || "audio/webm",
        });

        if (blob.size < 400) {
          setInterimText("");
          return;
        }

        setTranscribing(true);
        setInterimText("ভয়েস টেক্সট করা হচ্ছে…");

        const form = new FormData();
        form.append("audio", blob, "speech.webm");
        form.append("durationSec", String(durationSec));

        void fetch("/api/voice/transcribe", {
          method: "POST",
          body: form,
        })
          .then(async (res) => {
            const data = (await res.json().catch(() => ({}))) as {
              text?: string;
              error?: { messageBn?: string; message?: string };
            };
            if (!res.ok) {
              throw new Error(
                data.error?.messageBn ?? data.error?.message ?? "ভয়েস ট্রান্সক্রিপশন ব্যর্থ হয়েছে।",
              );
            }
            if (data.text?.trim()) {
              commitText(data.text);
            } else {
              onErrorRef.current?.("কোনো কথা শোনা যায়নি, আবার বলুন।");
            }
          })
          .catch((err: unknown) => {
            onErrorRef.current?.(
              err instanceof Error ? err.message : "ভয়েস ট্রান্সক্রিপশন ব্যর্থ হয়েছে।",
            );
          })
          .finally(() => {
            setTranscribing(false);
            setInterimText("");
          });
      };

      activeEngineRef.current = "recorder";
      mediaRecorderRef.current = recorder;
      recorderStartedAtRef.current = Date.now();
      recorder.start(250);
      setListening(true);
      setInterimText("ভয়েস রেকর্ড হচ্ছে… কথা শেষে আবার ক্লিক করুন");
      return true;
    } catch {
      shouldListenRef.current = false;
      activeEngineRef.current = null;
      stopMediaStream();
      setListening(false);
      setInterimText("");
      onErrorRef.current?.("মাইক্রোফোনের অনুমতি পাওয়া যায়নি। ব্রাউজার সেটিংস থেকে Allow করুন।");
      return false;
    }
  }, [commitText, stopMediaStream]);

  const stop = useCallback(() => {
    shouldListenRef.current = false;
    activeEngineRef.current = null;
    clearTimers();
    flushInterim();
    committedByIndexRef.current.clear();
    setListening(false);
    setInterimText("");
    stopSpeechRecognition();

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        stopMediaStream();
      }
    } else {
      stopMediaStream();
    }
  }, [clearTimers, flushInterim, stopMediaStream, stopSpeechRecognition]);

  useEffect(() => {
    langRef.current = lang;
    if (shouldListenRef.current && activeEngineRef.current === "speech" && recognitionRef.current) {
      flushInterim();
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors during restart
      }
    }
  }, [lang, flushInterim]);

  const start = useCallback(() => {
    stop();
    shouldListenRef.current = true;
    setListening(true);

    const Ctor = getSpeechConstructor();
    if (!Ctor) {
      void startRecorder();
      return true;
    }

    activeEngineRef.current = "speech";

    const launch = (attempt = 0) => {
      if (!shouldListenRef.current || activeEngineRef.current !== "speech") return;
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
          flushTimerRef.current = window.setTimeout(() => {
            flushInterim();
          }, 1500);
        }
      };

      rec.onerror = (event) => {
        if (event.error === "not-allowed") {
          shouldListenRef.current = false;
          activeEngineRef.current = null;
          clearTimers();
          pendingInterimRef.current = { entries: [] };
          setListening(false);
          setInterimText("");
          onErrorRef.current?.("মাইক্রোফোনের অনুমতি পাওয়া যায়নি। ব্রাউজার সেটিংস থেকে Allow করুন।");
          return;
        }
        if (event.error === "audio-capture") {
          shouldListenRef.current = false;
          activeEngineRef.current = null;
          clearTimers();
          pendingInterimRef.current = { entries: [] };
          setListening(false);
          setInterimText("");
          onErrorRef.current?.("মাইক্রোফোন পাওয়া যায়নি।");
          return;
        }
        if (
          event.error === "network" ||
          event.error === "service-not-allowed" ||
          event.error === "language-not-supported"
        ) {
          // Seamless fallback to MediaRecorder + /api/voice/transcribe when browser speech service fails.
          clearTimers();
          stopSpeechRecognition();
          if (shouldListenRef.current) {
            void startRecorder();
          }
        }
      };

      rec.onend = () => {
        flushInterim();
        if (recognitionRef.current === rec) {
          recognitionRef.current = null;
        }
        if (shouldListenRef.current && activeEngineRef.current === "speech") {
          restartTimerRef.current = window.setTimeout(() => {
            if (shouldListenRef.current && activeEngineRef.current === "speech") launch(0);
          }, 220);
        } else if (!shouldListenRef.current) {
          setListening(false);
        }
      };

      recognitionRef.current = rec;
      try {
        rec.start();
        setListening(true);
      } catch {
        if (shouldListenRef.current && attempt < 2) {
          restartTimerRef.current = window.setTimeout(() => {
            if (shouldListenRef.current && activeEngineRef.current === "speech") {
              launch(attempt + 1);
            }
          }, 280);
        } else if (shouldListenRef.current) {
          stopSpeechRecognition();
          void startRecorder();
        }
      }
    };

    launch(0);
    return true;
  }, [clearTimers, commitText, flushInterim, startRecorder, stop, stopSpeechRecognition]);

  useEffect(() => stop, [stop]);

  return {
    supported,
    listening,
    transcribing,
    interimText,
    start,
    stop,
  };
}

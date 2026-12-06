"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Mic01Icon, PauseIcon, PlayIcon, StopIcon } from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { placeElementsNonOverlapping } from "@/lib/notebooks/placement";
import { useNotebookDoc } from "@/store/use-notebook-doc";
import { useLiveSpeech, type SpeechLangMode } from "@/components/workspace/use-live-speech";

interface VoiceRecorderBarProps {
  open: boolean;
  onClose: () => void;
}

/** VAD: speech starts above max(floor*3, MIN_THRESHOLD); silence ends the phrase. */
const VAD_MIN_THRESHOLD = 0.014;
const VAD_MAX_THRESHOLD = 0.08;
const SILENCE_HANGOVER_MS = 1000;
const WAVEFORM_BARS = 16;

type VoiceStatus = "idle" | "listening" | "speaking" | "transcribing" | "paused";
type VoiceEngine = "live" | "ai";

/**
 * Dual-engine voice-to-text bar:
 * - "live": zero-latency device SpeechRecognition (Bangla bn-BD or English en-US)
 * - "ai": VAD-segmented audio sent to /api/voice/transcribe (Fish Audio or Gemini Audio auto-detect)
 * Appends directly into the selected Text/Sticky element if one is selected, or
 * maintains one continuous voice text element on the active page.
 */
export function VoiceRecorderBar({ open, onClose }: VoiceRecorderBarProps) {
  const [engine, setEngine] = useState<VoiceEngine>(() => {
    if (typeof window === "undefined") return "ai";
    const win = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
    return win.SpeechRecognition || win.webkitSpeechRecognition ? "live" : "ai";
  });
  const [speechLang, setSpeechLang] = useState<SpeechLangMode>("bn-BD");
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [levels, setLevels] = useState<number[]>(Array(WAVEFORM_BARS).fill(0.14));
  const [elapsedSec, setElapsedSec] = useState(0);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const voiceElementIdRef = useRef<string | null>(null);

  const pausedRef = useRef(false);
  const speechActiveRef = useRef(false);
  const speechStartRef = useRef(0);
  const lastVoiceTimeRef = useRef(0);
  const noiseFloorRef = useRef(0.008);
  const closeAfterTranscribeRef = useRef(false);
  const sessionStartRef = useRef(0);

function insertIntoFocusedEditable(text: string): boolean {
  if (typeof document === "undefined") return false;
  const active = document.activeElement;
  if (active instanceof HTMLElement && active.isContentEditable) {
    const existingText = active.textContent ?? "";
    const prefix = existingText.length > 0 && !/\s$/.test(existingText) ? " " : "";
    document.execCommand("insertText", false, `${prefix}${text}`);
    return true;
  }
  if (active instanceof HTMLTextAreaElement && !active.readOnly && !active.disabled) {
    const start = active.selectionStart ?? active.value.length;
    const end = active.selectionEnd ?? active.value.length;
    const before = active.value.slice(0, start);
    const after = active.value.slice(end);
    const prefix = before.length > 0 && !/\s$/.test(before) ? " " : "";
    const suffix = after.length > 0 && !/^\s/.test(after) ? " " : "";
    const nextValue = `${before}${prefix}${text}${suffix}${after}`;
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
    if (setter) {
      setter.call(active, nextValue);
      const nextCursor = start + prefix.length + text.length;
      active.setSelectionRange(nextCursor, nextCursor);
      active.dispatchEvent(new Event("input", { bubbles: true }));
      return true;
    }
  }
  if (
    active instanceof HTMLInputElement &&
    !active.readOnly &&
    !active.disabled &&
    (active.type === "text" || active.type === "search" || active.type === "url")
  ) {
    const start = active.selectionStart ?? active.value.length;
    const end = active.selectionEnd ?? active.value.length;
    const before = active.value.slice(0, start);
    const after = active.value.slice(end);
    const prefix = before.length > 0 && !/\s$/.test(before) ? " " : "";
    const nextValue = `${before}${prefix}${text}${after}`;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    if (setter) {
      setter.call(active, nextValue);
      const nextCursor = start + prefix.length + text.length;
      active.setSelectionRange(nextCursor, nextCursor);
      active.dispatchEvent(new Event("input", { bubbles: true }));
      return true;
    }
  }
  return false;
}

  const appendTranscript = useCallback((text: string) => {
    const clean = text.trim();
    if (!clean) return;

    // 1. Insert directly at cursor if user is typing in any textarea/input (Text, Sticky, Shape, AI Chat, Table, etc.)
    if (insertIntoFocusedEditable(clean)) {
      return;
    }

    const state = useNotebookDoc.getState();
    const pageId = state.activePageId;
    if (!pageId) return;
    const page = state.pages.find((p) => p.id === pageId);
    if (!page) return;
    const pageElements = state.elementsByPage[pageId] ?? [];

    // 2. If user selected a single Text, Sticky, or Shape element, dictate straight into it.
    if (state.selectedIds.length === 1) {
      const selected = pageElements.find((el) => el.id === state.selectedIds[0]);
      if (selected && (selected.content.kind === "text" || selected.content.kind === "sticky")) {
        const previous = selected.content.text.trim();
        const nextText = previous ? `${previous} ${clean}` : clean;
        const lang = selected.content.lang ?? (speechLang === "en-US" ? "en" : "bn");
        state.updateElement(
          selected.id,
          {
            content:
              selected.content.kind === "sticky"
                ? { kind: "sticky", text: nextText, lang }
                : { kind: "text", text: nextText, lang },
            height: Math.max(
              selected.height,
              Math.ceil(nextText.length / 52) * 28 + 36,
            ),
          },
          false,
        );
        return;
      }
      if (selected && selected.content.kind === "shape") {
        const previous = (selected.content.label ?? "").trim();
        const nextLabel = previous ? `${previous} ${clean}` : clean;
        state.updateElement(
          selected.id,
          {
            content: {
              kind: "shape",
              shape: selected.content.shape,
              label: nextLabel,
            },
          },
          false,
        );
        return;
      }
    }

    const existingId = voiceElementIdRef.current;
    const existing = existingId
      ? pageElements.find((element) => element.id === existingId)
      : undefined;

    if (existing && existing.content.kind === "text") {
      const previous = existing.content.text.trim();
      const nextText = previous ? `${previous} ${clean}` : clean;
      state.updateElement(
        existing.id,
        {
          content: { kind: "text", text: nextText, lang: speechLang === "en-US" ? "en" : "bn" },
          height: Math.max(96, Math.ceil(nextText.length / 58) * 28 + 32),
        },
        previous.length === 0,
      );
      return;
    }

    const newId = crypto.randomUUID();
    const { placed } = placeElementsNonOverlapping({
      existing: pageElements,
      incoming: [
        {
          id: newId,
          pageId,
          type: "text",
          x: 56,
          y: 56,
          width: 620,
          height: Math.max(96, Math.ceil(clean.length / 58) * 28 + 32),
          rotation: 0,
          zIndex: (pageElements.at(-1)?.zIndex ?? 0) + 1,
          content: { kind: "text", text: clean, lang: speechLang === "en-US" ? "en" : "bn" },
          style: { fontFamily: speechLang === "en-US" ? "sans" : "bn", fontSize: 16 },
          createdBy: "voice",
        },
      ],
      template: page.template,
    });
    if (placed[0]) {
      state.addElement(placed[0]);
      voiceElementIdRef.current = placed[0].id;
    }
  }, [speechLang]);

  const {
    supported: liveSupported,
    interimText: liveInterimText,
    start: startLiveSpeech,
    stop: stopLiveSpeech,
  } = useLiveSpeech({
    lang: speechLang,
    onFinalText: appendTranscript,
    onError: (msg) => {
      toast.error(msg);
      if (engine === "live") {
        setEngine("ai");
      }
    },
  });

  // Timer when open
  useEffect(() => {
    if (!open) {
      setElapsedSec(0);
      return;
    }
    sessionStartRef.current = Date.now();
    const id = window.setInterval(() => {
      if (!pausedRef.current) {
        setElapsedSec(Math.floor((Date.now() - sessionStartRef.current) / 1000));
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [open]);

  // Live device SpeechRecognition lifecycle
  useEffect(() => {
    if (!open || engine !== "live") {
      stopLiveSpeech();
      return;
    }
    pausedRef.current = false;
    setStatus("listening");
    const started = startLiveSpeech();
    if (!started) {
      setEngine("ai");
    }
    return () => {
      stopLiveSpeech();
    };
  }, [open, engine, startLiveSpeech, stopLiveSpeech]);

  // AI Auto (VAD + /api/voice/transcribe) lifecycle
  useEffect(() => {
    if (!open || engine !== "ai") return;
    let cancelled = false;

    pausedRef.current = false;
    speechActiveRef.current = false;
    closeAfterTranscribeRef.current = false;
    noiseFloorRef.current = 0.008;
    voiceElementIdRef.current = null;
    sessionStartRef.current = Date.now();

    function finishClose() {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      setStatus("idle");
      onCloseRef.current();
    }

    function handleTranscribed(blob: Blob, mimeType: string) {
      setStatus("transcribing");
      const form = new FormData();
      form.append("audio", blob, mimeType.includes("ogg") ? "speech.ogg" : "speech.webm");
      const seconds = Math.max(1, Math.round((Date.now() - speechStartRef.current) / 1000));
      form.append("durationSec", String(seconds));

      void (async () => {
        try {
          const res = await fetch("/api/voice/transcribe", { method: "POST", body: form });
          const data = (await res.json()) as { text?: string; error?: { messageBn?: string } };
          if (!res.ok) {
            toast.error(data.error?.messageBn ?? "ভয়েস ট্রান্সক্রিপশন করা যায়নি।");
            return;
          }
          const text = data.text?.trim();
          if (text) appendTranscript(text);
        } catch {
          toast.error("ভয়েস ট্রান্সক্রিপশনে সমস্যা হয়েছে।");
        } finally {
          if (closeAfterTranscribeRef.current) {
            closeAfterTranscribeRef.current = false;
            finishClose();
          } else {
            setStatus(pausedRef.current ? "paused" : "listening");
          }
        }
      })();
    }

    async function startMic() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;

        const AudioCtx =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) throw new Error("AudioContext unavailable");
        const audioCtx = new AudioCtx();
        audioCtxRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.7;
        source.connect(analyser);

        const timeData = new Uint8Array(analyser.fftSize);
        const freqData = new Uint8Array(analyser.frequencyBinCount);
        const mimeType =
          typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
            ? "audio/webm;codecs=opus"
            : typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("audio/ogg;codecs=opus")
              ? "audio/ogg;codecs=opus"
              : "audio/webm";

        const startChunkRecorder = () => {
          chunksRef.current = [];
          const recorder = new MediaRecorder(stream, { mimeType });
          recorder.ondataavailable = (event) => {
            if (event.data.size > 0) chunksRef.current.push(event.data);
          };
          recorder.onstop = () => {
            const blob = new Blob(chunksRef.current, { type: mimeType });
            chunksRef.current = [];
            if (blob.size > 600) {
              handleTranscribed(blob, mimeType);
            } else if (closeAfterTranscribeRef.current) {
              closeAfterTranscribeRef.current = false;
              finishClose();
            } else {
              setStatus(pausedRef.current ? "paused" : "listening");
            }
          };
          recorderRef.current = recorder;
          recorder.start();
        };

        setStatus("listening");

        const loop = () => {
          if (cancelled) return;
          analyser.getByteTimeDomainData(timeData);
          analyser.getByteFrequencyData(freqData);

          let sumSquares = 0;
          for (let i = 0; i < timeData.length; i += 1) {
            const normalized = (timeData[i] - 128) / 128;
            sumSquares += normalized * normalized;
          }
          const rms = Math.sqrt(sumSquares / timeData.length);

          const step = Math.max(1, Math.floor(freqData.length / WAVEFORM_BARS));
          const bars: number[] = [];
          for (let i = 0; i < WAVEFORM_BARS; i += 1) {
            const val = freqData[i * step] ?? 0;
            bars.push(Math.max(0.14, val / 255));
          }
          setLevels(bars);

          if (!pausedRef.current) {
            const threshold = Math.min(
              VAD_MAX_THRESHOLD,
              Math.max(VAD_MIN_THRESHOLD, noiseFloorRef.current * 3),
            );
            const now = Date.now();
            if (rms > threshold) {
              lastVoiceTimeRef.current = now;
              if (!speechActiveRef.current) {
                speechActiveRef.current = true;
                speechStartRef.current = now;
                setStatus("speaking");
                startChunkRecorder();
              }
            } else {
              if (!speechActiveRef.current) {
                noiseFloorRef.current = noiseFloorRef.current * 0.96 + rms * 0.04;
              } else if (now - lastVoiceTimeRef.current > SILENCE_HANGOVER_MS) {
                speechActiveRef.current = false;
                if (recorderRef.current && recorderRef.current.state === "recording") {
                  recorderRef.current.stop();
                }
              }
            }
          }

          rafRef.current = requestAnimationFrame(loop);
        };

        rafRef.current = requestAnimationFrame(loop);
      } catch {
        toast.error("মাইক্রোফোনের অনুমতি পাওয়া যায়নি।");
        finishClose();
      }
    }

    void startMic();

    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        recorder.ondataavailable = null;
        recorder.onstop = null;
        try {
          recorder.stop();
        } catch {
          // Recorder already stopped by the browser.
        }
      }
      recorderRef.current = null;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      const audioCtx = audioCtxRef.current;
      audioCtxRef.current = null;
      if (audioCtx && audioCtx.state !== "closed") {
        void audioCtx.close().catch(() => undefined);
      }
      chunksRef.current = [];
    };
  }, [open, engine, appendTranscript]);

  if (!open) return null;

  function handleStop() {
    pausedRef.current = false;
    if (engine === "live") {
      stopLiveSpeech();
      onCloseRef.current();
      return;
    }
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      closeAfterTranscribeRef.current = true;
      setStatus("transcribing");
      try {
        recorder.stop();
      } catch {
        closeAfterTranscribeRef.current = false;
        onCloseRef.current();
      }
      return;
    }
    onCloseRef.current();
  }

  function togglePause() {
    const nextPaused = !pausedRef.current;
    pausedRef.current = nextPaused;
    if (engine === "live") {
      if (nextPaused) {
        stopLiveSpeech();
        setStatus("paused");
      } else {
        setStatus("listening");
        startLiveSpeech();
      }
      return;
    }
    setStatus(nextPaused ? "paused" : speechActiveRef.current ? "speaking" : "listening");
  }

  const minutes = Math.floor(elapsedSec / 60);
  const seconds = elapsedSec % 60;

  return (
    <div
      role="region"
      aria-label="Voice note recorder"
      onMouseDown={(event) => event.preventDefault()}
      className="fixed left-1/2 top-24 z-40 flex max-w-[calc(100vw-16px)] -translate-x-1/2 flex-col items-center gap-1.5 md:top-16"
    >
      <div className="flex flex-wrap items-center justify-center gap-2 rounded-full border border-ai/40 bg-surface/95 px-3 py-1.5 shadow-lift backdrop-blur-md sm:gap-2.5 sm:px-4 sm:py-2">
        <span
          className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
            status === "paused" ? "bg-paper-deep text-muted" : "bg-ai-tint text-ai"
          }`}
        >
          <HugeiconsIcon icon={Mic01Icon} size={15} />
        </span>

        {/* Engine switch: Live (Device) vs AI Auto */}
        <div className="flex items-center rounded-full border border-line bg-paper p-0.5 text-[11px] font-semibold">
          {liveSupported && (
            <button
              type="button"
              onClick={() => setEngine("live")}
              className={`rounded-full px-2 py-0.5 transition-colors ${
                engine === "live" ? "bg-ai text-white" : "text-ink-soft hover:text-ink"
              }`}
            >
              Live
            </button>
          )}
          <button
            type="button"
            onClick={() => setEngine("ai")}
            className={`rounded-full px-2 py-0.5 transition-colors ${
              engine === "ai" ? "bg-ai text-white" : "text-ink-soft hover:text-ink"
            }`}
          >
            AI Auto
          </button>
        </div>

        {/* Language toggle in Live mode */}
        {engine === "live" && (
          <button
            type="button"
            onClick={() => setSpeechLang((prev) => (prev === "bn-BD" ? "en-US" : "bn-BD"))}
            title="Switch live speech language"
            className="rounded-full border border-line bg-paper px-2 py-0.5 text-[11px] font-semibold text-ink hover:bg-paper-deep"
          >
            {speechLang === "bn-BD" ? "বাংলা+EN" : "English"}
          </button>
        )}

        {engine === "ai" && (
          <div className="hidden h-5 items-center gap-0.5 sm:flex" aria-hidden="true">
            {levels.map((level, index) => (
              <span
                key={index}
                className="w-1 rounded-full bg-ai"
                style={{ height: `${Math.max(3, Math.round(level * 20))}px` }}
              />
            ))}
          </div>
        )}

        <span className="text-xs font-medium text-ink" aria-live="polite">
          {status === "speaking"
            ? "Speaking…"
            : status === "transcribing"
              ? "Writing…"
              : status === "paused"
                ? "Paused"
                : "Listening"}
        </span>

        <span className="hidden text-[11px] tabular-nums text-muted sm:inline">
          {minutes}:{String(seconds).padStart(2, "0")}
        </span>

        <button
          type="button"
          onClick={togglePause}
          aria-label={status === "paused" ? "Resume recording" : "Pause recording"}
          aria-pressed={status === "paused"}
          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-paper text-ink hover:bg-paper-deep"
        >
          <HugeiconsIcon icon={status === "paused" ? PlayIcon : PauseIcon} size={14} />
        </button>

        <button
          type="button"
          onClick={handleStop}
          aria-label="Stop voice typing"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-danger text-white hover:opacity-90"
        >
          <HugeiconsIcon icon={StopIcon} size={14} />
        </button>
      </div>

      {/* Live interim transcript preview */}
      {engine === "live" && liveInterimText && (
        <div
          lang={speechLang === "bn-BD" ? "bn" : "en"}
          className="max-w-xs truncate rounded-full border border-ai/30 bg-surface/95 px-3 py-1 text-xs text-ink-soft shadow-paper backdrop-blur-sm sm:max-w-md"
        >
          {liveInterimText}…
        </div>
      )}
    </div>
  );
}

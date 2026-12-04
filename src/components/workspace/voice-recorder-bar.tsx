"use client";

import { useEffect, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Mic01Icon, PauseIcon, PlayIcon, StopIcon } from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { placeElementsNonOverlapping } from "@/lib/notebooks/placement";
import { useNotebookDoc } from "@/store/use-notebook-doc";

interface VoiceRecorderBarProps {
  open: boolean;
  onClose: () => void;
}

/** VAD: speech starts above max(floor*3, MIN_THRESHOLD); silence ends the phrase. */
const VAD_MIN_THRESHOLD = 0.014;
const VAD_MAX_THRESHOLD = 0.08;
const SILENCE_HANGOVER_MS = 1000;
const WAVEFORM_BARS = 20;

type VoiceStatus = "idle" | "listening" | "speaking" | "transcribing" | "paused";

/**
 * Continuous voice notes: each phrase is transcribed and appended to ONE text
 * element, so a long recording never spams the page with elements. The effect
 * depends only on `open`; every store read happens at call time, so element
 * updates never tear the recorder down mid-session.
 */
export function VoiceRecorderBar({ open, onClose }: VoiceRecorderBarProps) {
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [levels, setLevels] = useState<number[]>(Array(WAVEFORM_BARS).fill(0.12));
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

  useEffect(() => {
    if (!open) return;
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

    /** Appends a transcript to the single voice element for the active page. */
    function appendTranscript(text: string) {
      const state = useNotebookDoc.getState();
      const pageId = state.activePageId;
      if (!pageId) return;
      const page = state.pages.find((p) => p.id === pageId);
      if (!page) return;
      const pageElements = state.elementsByPage[pageId] ?? [];
      const existingId = voiceElementIdRef.current;
      const existing = existingId
        ? pageElements.find((element) => element.id === existingId)
        : undefined;

      if (existing && existing.content.kind === "text") {
        const previous = existing.content.text.trim();
        const nextText = previous ? `${previous}\n\n${text}` : text;
        state.updateElement(
          existing.id,
          {
            content: { kind: "text", text: nextText, lang: "bn" },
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
            height: Math.max(96, Math.ceil(text.length / 58) * 28 + 32),
            rotation: 0,
            zIndex: (pageElements.at(-1)?.zIndex ?? 0) + 1,
            content: { kind: "text", text, lang: "bn" },
            style: { fontFamily: "bn", fontSize: 16 },
            createdBy: "voice",
          },
        ],
        template: page.template,
      });
      if (placed[0]) {
        state.addElement(placed[0]);
        voiceElementIdRef.current = placed[0].id;
      }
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

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const mimeType = MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : MediaRecorder.isTypeSupported("audio/ogg")
            ? "audio/ogg"
            : "";
        const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
        recorderRef.current = recorder;

        recorder.ondataavailable = (event) => {
          if (event.data.size > 0) chunksRef.current.push(event.data);
        };

        recorder.onstop = () => {
          const blob = new Blob(chunksRef.current, {
            type: recorder.mimeType || "audio/webm",
          });
          chunksRef.current = [];
          if (blob.size < 1200) {
            if (closeAfterTranscribeRef.current) {
              closeAfterTranscribeRef.current = false;
              finishClose();
            } else {
              setStatus(pausedRef.current ? "paused" : "listening");
            }
            return;
          }
          handleTranscribed(blob, recorder.mimeType || "audio/webm");
        };

        setStatus("listening");

        const tick = () => {
          if (cancelled) return;
          analyser.getByteTimeDomainData(dataArray);
          let sumSq = 0;
          for (let index = 0; index < dataArray.length; index += 1) {
            const value = (dataArray[index] - 128) / 128;
            sumSq += value * value;
          }
          const rms = Math.sqrt(sumSq / dataArray.length);

          // Adaptive noise floor keeps the recorder usable in a noisy room.
          const threshold = Math.min(
            VAD_MAX_THRESHOLD,
            Math.max(VAD_MIN_THRESHOLD, noiseFloorRef.current * 3),
          );

          if (!pausedRef.current) {
            const barValue = Math.min(1, Math.max(0.1, (rms / VAD_MAX_THRESHOLD) * 0.9));
            setLevels((prev) => [...prev.slice(1), barValue]);
            setElapsedSec(Math.round((Date.now() - sessionStartRef.current) / 1000));

            const now = Date.now();
            if (rms > threshold) {
              lastVoiceTimeRef.current = now;
              if (!speechActiveRef.current && recorder.state === "inactive") {
                speechActiveRef.current = true;
                speechStartRef.current = now;
                chunksRef.current = [];
                recorder.start();
                setStatus("speaking");
              }
            } else {
              noiseFloorRef.current = noiseFloorRef.current * 0.92 + rms * 0.08;
              if (
                speechActiveRef.current &&
                now - lastVoiceTimeRef.current > SILENCE_HANGOVER_MS &&
                recorder.state === "recording"
              ) {
                speechActiveRef.current = false;
                recorder.stop();
              }
            }
          }

          rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);
      } catch {
        toast.error("মাইক্রোফোন অ্যাক্সেস পাওয়া যায়নি।");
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
  }, [open]);

  if (!open) return null;

  function handleStop() {
    pausedRef.current = false;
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
    pausedRef.current = !pausedRef.current;
    setStatus(pausedRef.current ? "paused" : speechActiveRef.current ? "speaking" : "listening");
  }

  const minutes = Math.floor(elapsedSec / 60);
  const seconds = elapsedSec % 60;

  return (
    <div
      role="region"
      aria-label="Voice note recorder"
      className="fixed left-1/2 top-16 z-40 flex -translate-x-1/2 items-center gap-2.5 rounded-full border border-ai/40 bg-surface px-3.5 py-2 shadow-lift sm:gap-3 sm:px-4"
    >
      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ai-tint text-ai">
        <HugeiconsIcon icon={Mic01Icon} size={15} />
      </span>

      <div className="flex h-6 items-center gap-0.5" aria-hidden="true">
        {levels.map((level, index) => (
          <span
            key={index}
            className="w-1 rounded-full bg-ai"
            style={{ height: `${Math.max(3, Math.round(level * 22))}px` }}
          />
        ))}
      </div>

      <span className="min-w-[64px] text-xs font-medium text-ink" aria-live="polite">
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
        className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-line bg-paper text-ink hover:bg-paper-deep"
      >
        <HugeiconsIcon icon={status === "paused" ? PlayIcon : PauseIcon} size={14} />
      </button>

      <button
        type="button"
        onClick={handleStop}
        aria-label="Stop recording and save transcript"
        className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-danger text-white hover:opacity-90"
      >
        <HugeiconsIcon icon={StopIcon} size={14} />
      </button>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Mic01Icon,
  PauseIcon,
  PlayIcon,
  StopIcon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { placeElementsNonOverlapping } from "@/lib/notebooks/placement";
import { useNotebookDoc } from "@/store/use-notebook-doc";

interface VoiceRecorderBarProps {
  open: boolean;
  onClose: () => void;
}

const VAD_THRESHOLD = 0.025;
const SILENCE_HANGOVER_MS = 1200;

export function VoiceRecorderBar({ open, onClose }: VoiceRecorderBarProps) {
  const { pages, activePageId, elementsByPage, addElement, updateElement } = useNotebookDoc();
  const activePage = pages.find((p) => p.id === activePageId) ?? pages[0];

  const [status, setStatus] = useState<"idle" | "listening" | "speaking" | "transcribing" | "paused">("idle");
  const [levels, setLevels] = useState<number[]>(Array(16).fill(0.15));

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const speechStartRef = useRef<number>(0);
  const lastVoiceTimeRef = useRef<number>(0);
  const isSpeechActiveRef = useRef(false);
  const pausedRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const voiceElementIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    async function startMic() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        const audioCtx = new AudioContext();
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const recorder = new MediaRecorder(stream, { mimeType: "audio/webm" });
        recorderRef.current = recorder;

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunksRef.current.push(ev.data);
        };

        recorder.onstop = async () => {
          const blob = new Blob(chunksRef.current, { type: "audio/webm" });
          chunksRef.current = [];
          if (blob.size < 1500) return;

          const durationSec = Math.max(1, Math.round((Date.now() - speechStartRef.current) / 1000));
          setStatus("transcribing");
          try {
            const form = new FormData();
            form.append("audio", blob, "speech.webm");
            form.append("durationSec", String(durationSec));
            const res = await fetch("/api/voice/transcribe", { method: "POST", body: form });
            const data = (await res.json()) as { text?: string; error?: { messageBn?: string } };
            if (!res.ok) {
              toast.error(data.error?.messageBn ?? "ভয়েস ট্রান্সক্রিপশন করা যায়নি।");
              return;
            }
            if (data.text && activePage) {
              const currentEls = useNotebookDoc.getState().elementsByPage[activePage.id] ?? [];
              const existingId = voiceElementIdRef.current;
              const existingEl = existingId ? currentEls.find((e) => e.id === existingId) : undefined;

              if (existingEl && existingEl.content.kind === "text") {
                const nextText = `${existingEl.content.text} ${data.text}`.trim();
                updateElement(
                  existingEl.id,
                  {
                    content: { kind: "text", text: nextText, lang: "bn" },
                    height: Math.max(80, Math.ceil(nextText.length / 60) * 28 + 32),
                  },
                  true,
                );
              } else {
                const newId = crypto.randomUUID();
                voiceElementIdRef.current = newId;
                const { placed } = placeElementsNonOverlapping({
                  existing: currentEls,
                  incoming: [
                    {
                      id: newId,
                      pageId: activePage.id,
                      type: "text",
                      x: 56,
                      y: 56,
                      width: 620,
                      height: 96,
                      rotation: 0,
                      zIndex: currentEls.length + 1,
                      content: { kind: "text", text: data.text, lang: "bn" },
                      style: { fontFamily: "bn", fontSize: 16 },
                      createdBy: "voice",
                    },
                  ],
                  template: activePage.template,
                });
                if (placed[0]) addElement(placed[0]);
              }
            }
          } finally {
            if (!pausedRef.current) setStatus("listening");
          }
        };

        setStatus("listening");

        const tick = () => {
          if (cancelled) return;
          analyser.getByteTimeDomainData(dataArray);
          let sumSq = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const v = (dataArray[i] - 128) / 128;
            sumSq += v * v;
          }
          const rms = Math.sqrt(sumSq / dataArray.length);

          if (!pausedRef.current) {
            const barVal = Math.min(1, Math.max(0.12, rms * 8));
            setLevels((prev) => [...prev.slice(1), barVal]);

            const now = Date.now();
            if (rms > VAD_THRESHOLD) {
              lastVoiceTimeRef.current = now;
              if (!isSpeechActiveRef.current && recorder.state === "inactive") {
                isSpeechActiveRef.current = true;
                speechStartRef.current = now;
                chunksRef.current = [];
                recorder.start();
                setStatus("speaking");
              }
            } else if (
              isSpeechActiveRef.current &&
              now - lastVoiceTimeRef.current > SILENCE_HANGOVER_MS &&
              recorder.state === "recording"
            ) {
              isSpeechActiveRef.current = false;
              recorder.stop();
            }
          }

          rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);
      } catch {
        toast.error("মাইক্রোফোন অ্যাক্সেস পাওয়া যায়নি।");
        onClose();
      }
    }

    void startMic();

    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (recorderRef.current && recorderRef.current.state === "recording") {
        recorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
      voiceElementIdRef.current = null;
    };
  }, [open, activePage, addElement, updateElement, onClose, elementsByPage]);

  if (!open) return null;

  function togglePause() {
    pausedRef.current = !pausedRef.current;
    setStatus(pausedRef.current ? "paused" : "listening");
  }

  return (
    <div className="fixed left-1/2 top-16 z-40 flex -translate-x-1/2 items-center gap-3 rounded-full border border-ai/40 bg-surface px-4 py-2 shadow-lift">
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-ai-tint text-ai">
        <HugeiconsIcon icon={Mic01Icon} size={15} />
      </span>

      {/* Live Waveform */}
      <div className="flex h-6 items-center gap-0.5" aria-hidden="true">
        {levels.map((lv, idx) => (
          <span
            key={idx}
            className="w-1 rounded-full bg-ai transition-all duration-75"
            style={{ height: `${Math.round(lv * 22)}px` }}
          />
        ))}
      </div>

      <span className="min-w-[82px] text-xs font-medium text-ink">
        {status === "speaking"
          ? "Speaking…"
          : status === "transcribing"
            ? "Writing…"
            : status === "paused"
              ? "Paused"
              : "Listening"}
      </span>

      <button
        type="button"
        onClick={togglePause}
        aria-label={status === "paused" ? "Resume recording" : "Pause recording"}
        className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-line bg-paper text-ink hover:bg-paper-deep"
      >
        <HugeiconsIcon icon={status === "paused" ? PlayIcon : PauseIcon} size={14} />
      </button>

      <button
        type="button"
        onClick={onClose}
        aria-label="Stop recording"
        className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-danger text-white hover:opacity-90"
      >
        <HugeiconsIcon icon={StopIcon} size={14} />
      </button>
    </div>
  );
}

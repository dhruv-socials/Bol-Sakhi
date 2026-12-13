"use client";

import * as React from "react";
import { LANGS, type Lang } from "@/lib/domain/types";
import { LANG_LABELS } from "@/lib/i18n";
import { SakhiVoice, type SakhiState } from "@/components/voice/SakhiVoice";
import { EvidenceTranscript } from "@/components/voice/EvidenceTranscript";
import { Segmented } from "@/components/ui/segmented";
import { Notice } from "@/components/ui/feedback";
import { Section } from "../_kit";
import { fieldsHi, fieldsVisit, transcriptHi, transcriptVisit } from "../_data";

const STATES: { state: SakhiState; caption?: string }[] = [
  { state: "idle" },
  { state: "listening", caption: "आज 28 बच्चे आए थे…" },
  { state: "processing" },
  { state: "clarifying", caption: "How many got hot meals?" },
  { state: "disambiguating", caption: "Which Meena?" },
  { state: "speaking", caption: "28 children, 26 meals. Save?" },
  { state: "awaiting_confirmation" },
  { state: "saving" },
  { state: "saved" },
  { state: "recovering" },
  { state: "offline" },
  { state: "cancelled" },
  { state: "paused" },
];

/** Real microphone level via Web Audio RMS. Only runs after the user asks. */
function useMicLevel() {
  const listeners = React.useRef(new Set<(l: number) => void>());
  const [status, setStatus] = React.useState<"off" | "on" | "denied">("off");
  const stopRef = React.useRef<() => void>(() => {});
  const start = React.useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new AudioContext();
      const src = ctx.createMediaStreamSource(stream);
      const an = ctx.createAnalyser();
      an.fftSize = 512;
      src.connect(an);
      const buf = new Float32Array(an.fftSize);
      let raf = 0;
      const loop = () => {
        an.getFloatTimeDomainData(buf);
        let sum = 0;
        for (const v of buf) sum += v * v;
        const rms = Math.sqrt(sum / buf.length);
        const level = Math.min(1, rms * 6);
        listeners.current.forEach((cb) => cb(level));
        raf = requestAnimationFrame(loop);
      };
      loop();
      stopRef.current = () => {
        cancelAnimationFrame(raf);
        stream.getTracks().forEach((t) => t.stop());
        void ctx.close();
      };
      setStatus("on");
    } catch {
      setStatus("denied");
    }
  }, []);
  const stop = React.useCallback(() => {
    stopRef.current();
    setStatus("off");
  }, []);
  React.useEffect(() => () => stopRef.current(), []);
  const subscribe = React.useCallback((cb: (l: number) => void) => {
    listeners.current.add(cb);
    return () => {
      listeners.current.delete(cb);
    };
  }, []);
  return { status, start, stop, subscribe };
}

export default function VoicePage() {
  const [lang, setLang] = React.useState<Lang>("hi");
  const [mode, setMode] = React.useState<"hands_free" | "push_to_talk">("hands_free");
  const mic = useMicLevel();
  const [demo, setDemo] = React.useState<SakhiState>("idle");

  const press = () => {
    if (mode === "push_to_talk") {
      if (mic.status !== "on") void mic.start();
      setDemo("listening");
      return;
    }
    if (demo === "listening") {
      mic.stop();
      setDemo("processing");
      setTimeout(() => setDemo("awaiting_confirmation"), 1400);
    } else {
      void mic.start();
      setDemo("listening");
    }
  };
  const release = () => {
    mic.stop();
    setDemo("processing");
    setTimeout(() => setDemo("awaiting_confirmation"), 1400);
  };

  return (
    <div className="flex flex-col gap-12">
      <header className="max-w-3xl">
        <h1 className="text-3xl font-bold" style={{ fontStretch: "88%" }}>
          Sakhi voice
        </h1>
        <p className="mt-2 text-lg text-ink-soft">
          One turmeric disc, thirteen states. Each state has its own icon and words, so it reads without colour or motion.
          While listening, the rings move only with the real microphone level.
        </p>
      </header>

      <Section id="live" title="Try it" note="Uses your microphone for the level only. Nothing is recorded or sent.">
        <div className="flex flex-wrap items-center gap-4">
          <Segmented
            label="Language"
            value={lang}
            onChange={setLang}
            options={LANGS.map((l) => ({ value: l, label: <span lang={l}>{LANG_LABELS[l]}</span> }))}
          />
          <Segmented
            label="Mode"
            value={mode}
            onChange={setMode}
            options={[
              { value: "hands_free", label: "Tap" },
              { value: "push_to_talk", label: "Hold" },
            ]}
          />
        </div>
        {mic.status === "denied" && <Notice tone="danger" title="Microphone permission denied" />}
        <div lang={lang} className="max-w-md rounded-lg bg-surface py-6 shadow-[var(--shadow-raised)]">
          <SakhiVoice
            state={demo}
            mode={mode}
            lang={lang}
            subscribeLevel={mic.status === "on" ? mic.subscribe : undefined}
            onPress={press}
            onRelease={release}
            onCancel={() => {
              mic.stop();
              setDemo("cancelled");
            }}
            caption={demo === "awaiting_confirmation" ? "28 children, 26 hot meals, 12 ration packets." : undefined}
          />
        </div>
      </Section>

      <Section id="states" title="All states" note="Static gallery. Rings breathe when idle, pulse outward when Sakhi speaks, orbit while thinking.">
        <ul lang={lang} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {STATES.map(({ state, caption }) => (
            <li key={state} className="flex flex-col gap-1 rounded-md bg-surface pt-3 pb-4 shadow-[var(--shadow-raised)]">
              <p className="px-4 text-xs font-semibold text-muted">{state}</p>
              <SakhiVoice state={state} mode={mode} lang={lang} caption={caption} onPress={() => {}} onCancel={() => {}} size="md" haptics={false} />
            </li>
          ))}
        </ul>
      </Section>

      <Section id="evidence" title="Evidence highlighting" note="The worker's own words; each value Sakhi took is underlined in its field's colour and line style.">
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-md bg-surface p-5">
            <EvidenceTranscript transcript={transcriptHi} fields={fieldsHi} lang="hi" />
          </div>
          <div className="rounded-md bg-surface p-5">
            <EvidenceTranscript transcript={transcriptVisit} fields={fieldsVisit} />
          </div>
        </div>
      </Section>
    </div>
  );
}

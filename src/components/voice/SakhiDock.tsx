"use client";

import * as React from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { ArrowUp, AudioLines, Keyboard, Mic, MicOff, Moon, Pause, Square, Volume2, X } from "lucide-react";
import { COMMAND_EXAMPLES, type Lang } from "@/lib/domain";
import { DOCK_COPY, VOICE_MODE_COPY } from "@/lib/i18n/voice-commands";
import type { VoiceCommandState } from "@/lib/client/use-voice-command";
import { cn } from "@/components/ui/cn";

// --ease-out. Enter 220ms; exit is quicker (150ms) because the system is responding, not the worker deciding.
const ease = { duration: 0.22, ease: [0.22, 1, 0.36, 1] } as const;
const exitEase = { duration: 0.15, ease: [0.22, 1, 0.36, 1] } as const;
/** Instant colour press for controls on the dock pill (currentColor wash works on both pill tones). */
const pillPress = "active:bg-current/10";

function clock(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Five bars driven by the real microphone level (spec §23: no fake waveforms). */
function LevelBars({ subscribe }: { subscribe: VoiceCommandState["subscribeLevel"] }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  React.useEffect(() => {
    let smooth = 0;
    return subscribe((level) => {
      smooth += (Math.min(1, Math.max(0, level)) - smooth) * 0.45;
      ref.current?.style.setProperty("--level", smooth.toFixed(3));
    });
  }, [subscribe]);
  return (
    <span ref={ref} aria-hidden className="flex h-5 items-center gap-[3px]" style={{ ["--level" as string]: 0 }}>
      {[0.55, 0.85, 1, 0.8, 0.6].map((gain, i) => (
        <span key={i} className="w-[3px] rounded-full bg-[#91c6a6] transition-transform duration-75"
          style={{ height: 20, transform: `scaleY(calc(0.18 + var(--level) * ${gain} * 0.82))` }} />
      ))}
    </span>
  );
}

/**
 * The "Ask Sakhi" capsule: always within thumb reach above the tab bar on every
 * worker screen. Every state is spelled out in words, never by colour alone:
 * ready, listening (live level + time + stop), understanding, speaking (pause),
 * offline (type instead). Answers open in a paper sheet above it.
 */
export function SakhiDock({ lang, voice, online = true }: { lang: Lang; voice: VoiceCommandState; online?: boolean }) {
  const copy = DOCK_COPY[lang];
  const vm = VOICE_MODE_COPY[lang];
  const { phase } = voice;
  const sleeping = phase === "sleeping";
  const listening = phase === "listening" || phase === "browser";
  const thinking = phase === "thinking";
  const sheet = !listening && !thinking && !sleeping && phase !== "idle";
  const [text, setText] = React.useState("");
  const started = React.useRef(0);
  const [elapsed, setElapsed] = React.useState(0);
  const input = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!listening) return;
    started.current = Date.now();
    const id = setInterval(() => setElapsed(Date.now() - started.current), 500);
    return () => { clearInterval(id); setElapsed(0); };
  }, [listening]);

  React.useEffect(() => {
    if (phase === "typing") requestAnimationFrame(() => input.current?.focus());
  }, [phase]);

  React.useEffect(() => {
    if (phase === "idle" || phase === "sleeping") return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") voice.dismiss(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, voice]);

  const offline = !online;
  const typing = phase === "typing";

  // Which face the pill shows. A new face fades in (150ms, opacity only) so the swap reads
  // as a state change, but never on first paint and never by moving anything.
  const face = listening ? "listening" : thinking ? "thinking" : voice.speaking ? "speaking" : sleeping && !offline ? "sleeping" : "ready";
  const [shownFace, setShownFace] = React.useState(face);
  const [faceChanged, setFaceChanged] = React.useState(false);
  if (shownFace !== face) {
    setShownFace(face);
    setFaceChanged(true);
  }

  return (
    // reducedMotion="user": the stylesheet's reduced-motion reset never reaches Motion, so the
    // sheet drops its rise and scale and keeps only the fade for those users.
    <MotionConfig reducedMotion="user">
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 mx-auto w-full max-w-[430px] px-3 pb-2 print:hidden">
      <AnimatePresence>
        {sheet && (
          <motion.section
            key="sheet"
            role="dialog"
            aria-label="Sakhi"
            aria-live="polite"
            // Grows out of the dock it belongs to (origin bottom centre). Motion retargets from the
            // current value, so dismissing mid-entry or re-opening mid-exit turns around in place.
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98, transition: exitEase }}
            transition={ease}
            style={{ transformOrigin: "50% 100%" }}
            className="pointer-events-auto mb-2 max-h-[60dvh] overflow-y-auto overscroll-contain rounded-[22px] border border-line bg-page p-4 shadow-[0_18px_40px_-20px_rgb(25_49_45/0.45)]"
          >
            <div className="flex items-start gap-3">
              <h2 className="min-w-0 flex-1 text-lg font-semibold">Sakhi</h2>
              <button type="button" onClick={voice.dismiss} aria-label={copy.close}
                className="-mr-1 -mt-1 grid size-11 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-surface-sunk active:bg-surface-sunk">
                <X aria-hidden className="size-5" />
              </button>
            </div>
            {voice.heard && (
              <blockquote className="mt-2 rounded-r-[10px] border-l-2 border-haldi bg-haldi-wash px-3 py-2">
                <p className="text-xs text-muted">{copy.heard}</p>
                <p className="break-words font-medium">“{voice.heard}”</p>
              </blockquote>
            )}
            {voice.reply && <p className="mt-3 break-words text-[17px] leading-relaxed">{voice.reply}</p>}

            {phase === "choosing" && voice.choices.length > 0 && (
              <ul className="mt-3 divide-y divide-line overflow-hidden rounded-[16px] border border-line bg-surface">
                {voice.choices.map((c) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => voice.choose(c.id)}
                      className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left active:bg-surface-sunk">
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-haldi-wash font-semibold text-haldi-strong">{c.name.slice(0, 1)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{c.name}</span>
                        <span className="block text-sm text-muted">{[c.displayId, c.guardianName].filter(Boolean).join(" · ")}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {voice.examples && (
              <div className="mt-3">
                <p className="text-sm text-muted">{copy.tryThese}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {COMMAND_EXAMPLES[lang].map((example) => (
                    <button key={example} type="button" onClick={() => void voice.submitText(example)}
                      className="min-h-11 rounded-full border border-line-strong bg-surface px-4 text-sm text-ink active:bg-surface-sunk">
                      {example}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {typing && (
              <form className="mt-3 flex items-center gap-2"
                onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; void voice.submitText(text); setText(""); }}>
                <input ref={input} value={text} onChange={(e) => setText(e.target.value)} placeholder={copy.placeholder}
                  aria-label={copy.placeholder} maxLength={500}
                  className="h-12 min-w-0 flex-1 rounded-[12px] border border-line-strong bg-surface px-4 text-base outline-none focus:border-neel" />
                <button type="submit" aria-label={copy.send} disabled={!text.trim()}
                  className="grid size-12 shrink-0 place-items-center rounded-[12px] bg-neel text-page disabled:opacity-40">
                  <ArrowUp aria-hidden className="size-5" strokeWidth={2.5} />
                </button>
              </form>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      <div className={cn(
        "pointer-events-auto flex min-h-[53px] items-center overflow-hidden rounded-full border",
        offline ? "border-line-strong bg-offline-wash text-neel" : "border-neel bg-neel text-page",
      )}>
        <div key={face} className={cn("flex min-w-0 flex-1 items-center", faceChanged && "animate-[fade-in_150ms_var(--ease-out)]")}>
        {listening ? (
          <div className="flex min-w-0 flex-1 items-center gap-3 pl-4 pr-1" role="status">
            <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-[#ff9b87]" />
            <span className="min-w-0 truncate text-[15px] font-semibold">{copy.listening}</span>
            <span className="ml-auto"><LevelBars subscribe={voice.subscribeLevel} /></span>
            <span className="num text-sm tabular-nums">{clock(elapsed)}</span>
            <button type="button" onClick={voice.stop} aria-label={copy.stop}
              className={cn("flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[15px] font-semibold", pillPress)}>
              <Square aria-hidden className="size-4 fill-current" />{copy.stop}
            </button>
          </div>
        ) : thinking ? (
          <div className="flex min-w-0 flex-1 items-center gap-3 px-4" role="status">
            <span aria-hidden className="size-5 shrink-0 animate-spin rounded-full border-2 border-[#586e64] border-t-[#91c6a6]" />
            <span className="truncate text-[15px] font-semibold">{copy.thinking}</span>
          </div>
        ) : voice.speaking ? (
          <div className="flex min-w-0 flex-1 items-center gap-3 pl-4 pr-1" role="status">
            <Volume2 aria-hidden className="size-5 shrink-0" />
            <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{copy.speaking}</span>
            <button type="button" onClick={voice.stopSpeaking} aria-label={copy.pause}
              className={cn("grid size-11 place-items-center rounded-full", pillPress)}><Pause aria-hidden className="size-5 fill-current" /></button>
          </div>
        ) : sleeping && !offline ? (
          <>
            <button type="button" onClick={() => void voice.listen()} aria-label={voice.wakeWord ? vm.asleep : vm.asleepTap}
              className={cn("flex min-h-[53px] min-w-0 flex-1 items-center gap-3 pl-2 pr-3 text-left", pillPress)}>
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#2d4a42] text-[#91c6a6]">
                <Moon aria-hidden className="size-[18px]" />
              </span>
              <span className="min-w-0 line-clamp-2 text-[16px] font-semibold leading-tight">{voice.wakeWord ? vm.asleep : vm.asleepTap}</span>
            </button>
            <ModeToggle voice={voice} label={vm.voiceMode} state={voice.voiceMode ? vm.on : vm.off} offline={offline} />
          </>
        ) : (
          <>
            <button type="button" onClick={() => (offline ? voice.openTyping() : void voice.listen())}
              aria-label={offline ? copy.offline : copy.ask}
              className={cn("flex min-h-[53px] min-w-0 flex-1 items-center gap-3 pl-2 pr-3 text-left", pillPress)}>
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", offline ? "bg-[#cfd6ca]" : "bg-[#d6e9d9] text-neel")}>
                {offline ? <MicOff aria-hidden className="size-[18px]" /> : <Mic aria-hidden className="size-[18px]" />}
              </span>
              {/* Two lines rather than an ellipsis: "Ask Sakhi" runs long in Tamil and Telugu at 320px. */}
              <span className="min-w-0 line-clamp-2 text-[17px] font-semibold leading-tight">{offline ? copy.offline : copy.ask}</span>
            </button>
            <ModeToggle voice={voice} label={vm.voiceMode} state={voice.voiceMode ? vm.on : vm.off} offline={offline} />
            <span aria-hidden className={cn("h-8 w-px", offline ? "bg-line-strong" : "bg-[#4b6156]")} />
            <button type="button" onClick={voice.openTyping}
              aria-label={copy.typeInstead} title={copy.typeInstead}
              className={cn("grid h-[53px] w-12 shrink-0 place-items-center", pillPress)}>
              <Keyboard aria-hidden className="size-5" />
            </button>
          </>
        )}
        </div>
      </div>
    </div>
    </MotionConfig>
  );
}

/** Voice mode switch: on = Sakhi listens after every answer and drives the app hands-free. */
function ModeToggle({ voice, label, state, offline }: { voice: VoiceCommandState; label: string; state: string; offline: boolean }) {
  const on = voice.voiceMode;
  return (
    <>
      <span aria-hidden className={cn("h-8 w-px", offline ? "bg-line-strong" : "bg-[#4b6156]")} />
      {/* Name = "Voice mode" + the visible state word, so voice-control users can say what they see. */}
      <button type="button" role="switch" aria-checked={on} title={label}
        onClick={() => void voice.setVoiceMode(!on)}
        className={cn("flex h-[53px] shrink-0 flex-col items-center justify-center gap-0.5 px-2 text-[12px] font-semibold leading-none", pillPress)}>
        {/* Icon over the state word: side by side it took ~90px and squeezed "Ask Sakhi" to an ellipsis in Tamil. */}
        <span className={cn("grid size-7 place-items-center rounded-full",
          on ? "bg-[#91c6a6] text-neel" : offline ? "bg-[#cfd6ca]" : "bg-[#2d4a42] text-[#d6e9d9]")}>
          <AudioLines aria-hidden className="size-4" />
        </span>
        <span className="sr-only">{label}</span>
        <span className="whitespace-nowrap">{state}</span>
      </button>
    </>
  );
}

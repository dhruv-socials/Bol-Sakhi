"use client";

import * as React from "react";
import {
  Check,
  CloudOff,
  Loader2,
  MessageCircleQuestion,
  Mic,
  Pause,
  RotateCcw,
  Square,
  Users,
  Volume2,
  X,
  ListChecks,
} from "lucide-react";
import type { Lang } from "@/lib/domain/types";
import { t } from "@/lib/i18n";
import { cn } from "@/components/ui/cn";
import { haptic, stateMeta, voiceText, type DiscTone, type SakhiMode, type SakhiState } from "./voice-states";

export type { SakhiState, SakhiMode } from "./voice-states";

export interface SakhiVoiceProps {
  state: SakhiState;
  /**
   * Subscribe to live microphone level (0..1). Called once per mount/state;
   * return an unsubscribe. Drives the rings via a CSS variable, never React state.
   */
  subscribeLevel?: (cb: (level: number) => void) => () => void;
  /** Tap (hands-free) or press-down (push-to-talk) on the disc. */
  onPress: () => void;
  /** Push-to-talk release. Ignored in hands-free mode. */
  onRelease?: () => void;
  /** Cancel the current turn (shown when the state allows it). */
  onCancel?: () => void;
  mode: SakhiMode;
  /** Live caption under the status line: partial transcript or Sakhi's question. */
  caption?: string;
  lang: Lang;
  /** "lg" = 112px disc for the dock, "md" = 80px for inline/compact. */
  size?: "lg" | "md";
  /** Optional element to the right of the disc, e.g. a "Type instead" button. */
  aside?: React.ReactNode;
  /** Disable haptics (quiet mode can keep them; this is for demos). */
  haptics?: boolean;
  className?: string;
}

const icons: Record<SakhiState, React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  idle: Mic,
  listening: Square,
  processing: Loader2,
  clarifying: MessageCircleQuestion,
  disambiguating: Users,
  speaking: Volume2,
  awaiting_confirmation: ListChecks,
  saving: Loader2,
  saved: Check,
  recovering: RotateCcw,
  offline: CloudOff,
  cancelled: X,
  paused: Pause,
};

/** Orb material per tone (see .sakhi-orb in globals.css) and icon colour on it. */
export const orbTone: Record<DiscTone, { tone?: "calm" | "muted" | "danger"; text: string }> = {
  haldi: { text: "text-page" },
  ink: { tone: "calm", text: "text-white" },
  success: { tone: "calm", text: "text-white" },
  warning: { tone: "muted", text: "text-warning" },
  offline: { tone: "muted", text: "text-offline" },
  muted: { tone: "muted", text: "text-ink-soft" },
};

/**
 * Sakhi voice: the turmeric disc. One control that tells the worker, at a
 * glance and without reading colour alone, what Sakhi is doing and what a tap
 * will do next. Listening rings move only with the real microphone level.
 */
export function SakhiVoice({
  state,
  subscribeLevel,
  onPress,
  onRelease,
  onCancel,
  mode,
  caption,
  lang,
  size = "lg",
  aside,
  haptics = true,
  className,
}: SakhiVoiceProps) {
  const rootRef = React.useRef<HTMLDivElement>(null);
  const meterRef = React.useRef<HTMLSpanElement>(null);
  const meta = stateMeta(state, mode, lang);
  const Icon = icons[state];
  const listening = state === "listening";
  const pressedRef = React.useRef(false);

  // Mic level -> CSS variable, smoothed (fast attack, slow release). No re-renders.
  React.useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    if (!listening || !subscribeLevel) {
      el.style.setProperty("--level", "0");
      return;
    }
    let smooth = 0;
    let raf = 0;
    let target = 0;
    const tick = () => {
      smooth += (target - smooth) * (target > smooth ? 0.55 : 0.12);
      el.style.setProperty("--level", smooth.toFixed(3));
      if (meterRef.current) meterRef.current.style.transform = `scaleX(${Math.max(0.02, smooth).toFixed(3)})`;
      raf = Math.abs(target - smooth) > 0.002 ? requestAnimationFrame(tick) : 0;
    };
    const unsub = subscribeLevel((level) => {
      target = Math.max(0, Math.min(1, level));
      if (!raf) raf = requestAnimationFrame(tick);
    });
    return () => {
      unsub();
      cancelAnimationFrame(raf);
      el.style.setProperty("--level", "0");
    };
  }, [listening, subscribeLevel]);

  // Haptics on meaningful transitions.
  const prev = React.useRef(state);
  React.useEffect(() => {
    if (!haptics || prev.current === state) return;
    prev.current = state;
    if (state === "listening") haptic("tick");
    else if (state === "saved") haptic("success");
    else if (state === "recovering" || state === "offline") haptic("warning");
  }, [state, haptics]);

  const ptt = mode === "push_to_talk";
  const handlers: React.ButtonHTMLAttributes<HTMLButtonElement> = ptt
    ? {
        onPointerDown: (e) => {
          if (meta.inert) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          pressedRef.current = true;
          onPress();
        },
        onPointerUp: () => {
          if (pressedRef.current) onRelease?.();
          pressedRef.current = false;
        },
        onPointerCancel: () => {
          if (pressedRef.current) onRelease?.();
          pressedRef.current = false;
        },
        onKeyDown: (e) => {
          if ((e.key === " " || e.key === "Enter") && !e.repeat && !meta.inert) {
            e.preventDefault();
            pressedRef.current = true;
            onPress();
          }
        },
        onKeyUp: (e) => {
          if ((e.key === " " || e.key === "Enter") && pressedRef.current) {
            pressedRef.current = false;
            onRelease?.();
          }
        },
        onContextMenu: (e) => e.preventDefault(),
      }
    : { onClick: () => !meta.inert && onPress() };

  const disc = size === "lg" ? 112 : 80;
  const showRings = state !== "saving" && state !== "processing";

  return (
    <div
      ref={rootRef}
      data-state={state}
      className={cn("flex flex-col items-center gap-3 select-none", className)}
      style={{ ["--level" as string]: 0 }}
    >
      <div className="flex w-full items-center justify-center gap-4">
        {/* Left slot: cancel. Reserved width keeps the disc centred. */}
        <div className="flex w-24 justify-end">
          {meta.cancellable && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex h-11 items-center gap-1.5 rounded-full bg-black/[0.05] px-3.5 text-sm font-medium text-ink-soft transition-colors hover:bg-black/[0.08]"
            >
              <X aria-hidden className="size-4" />
              {t(lang, "common.cancel")}
            </button>
          )}
        </div>

        <div className="relative grid place-items-center" style={{ width: disc * 1.5, height: disc * 1.5 }}>
          {/* Rings. Listening: scale with mic level. Idle: slow breath. Speaking: outward pulse. */}
          {showRings && (
            <>
              <span
                aria-hidden
                data-tone={orbTone[meta.tone].tone}
                className={cn(
                  "sakhi-glow absolute rounded-full",
                  listening && "sakhi-ring",
                  state === "idle" && "animate-[sakhi-breathe_3.6s_var(--ease-in-out)_infinite]",
                  state === "speaking" && "animate-[sakhi-speak_1.4s_var(--ease-in-out)_infinite]",
                )}
                style={{ width: disc * 1.5, height: disc * 1.5, ["--ring-gain" as string]: 0.45 }}
              />
              {listening && (
                <span
                  aria-hidden
                  className="sakhi-ring absolute rounded-full border-2 border-haldi/50"
                  style={{ width: disc * 1.18, height: disc * 1.18, ["--ring-gain" as string]: 0.35 }}
                />
              )}
            </>
          )}
          {/* Processing / saving: an orbiting arc, not a spinner-on-a-button. */}
          {(state === "processing" || state === "saving") && (
            <svg
              aria-hidden
              className="absolute animate-[sakhi-orbit_1.2s_linear_infinite]"
              width={disc * 1.34}
              height={disc * 1.34}
              viewBox="0 0 100 100"
            >
              <circle cx="50" cy="50" r="47" fill="none" stroke="rgb(0 0 0 / 0.06)" strokeWidth="2.5" />
              <circle cx="50" cy="50" r="47" fill="none" stroke="var(--color-neel)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="60 300" />
            </svg>
          )}

          <button
            type="button"
            aria-label={meta.action}
            aria-disabled={meta.inert || undefined}
            aria-pressed={ptt ? listening : undefined}
            {...handlers}
            data-tone={orbTone[meta.tone].tone}
            className={cn(
              "sakhi-orb relative grid place-items-center rounded-full touch-none",
              "transition-[transform,filter] duration-[var(--duration-base)] ease-[var(--ease-spring)]",
              "hover:brightness-[1.03] active:scale-[0.94] focus-visible:outline-offset-4",
              meta.inert && "cursor-progress",
              orbTone[meta.tone].text,
            )}
            style={{ width: disc, height: disc }}
          >
            <Icon
              aria-hidden
              className={cn(
                size === "lg" ? "size-11" : "size-8",
                (state === "processing" || state === "saving") && "animate-spin",
                state === "saved" && "animate-[sakhi-pop_360ms_var(--ease-spring)]",
                state === "listening" && "size-8 fill-current",
              )}
            />
          </button>
        </div>

        <div className="flex w-24 justify-start">{aside}</div>
      </div>

      {/* Reduced-motion users get a plain level bar instead of scaling rings. */}
      {listening && subscribeLevel && (
        <span
          role="meter"
          aria-label={voiceText(lang, "micLevel")}
          aria-valuemin={0}
          aria-valuemax={1}
          className="hidden motion-reduce:block h-2 w-40 overflow-hidden rounded-full bg-line"
        >
          <span ref={meterRef} className="block h-full w-full origin-left rounded-full bg-neel" />
        </span>
      )}

      <div aria-live="polite" className="flex min-h-[3.25rem] max-w-[22rem] flex-col items-center text-center">
        <p className={cn("font-semibold tracking-tight", size === "lg" ? "text-lg" : "text-base")}>{meta.label}</p>
        {caption && <p className="text-sm text-ink-soft line-clamp-2">{caption}</p>}
      </div>
    </div>
  );
}

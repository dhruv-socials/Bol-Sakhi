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

const discTone: Record<DiscTone, string> = {
  haldi: "bg-haldi text-ink",
  ink: "bg-ink text-haldi",
  success: "bg-success text-white",
  warning: "bg-warning-wash text-warning ring-4 ring-inset ring-warning/60",
  offline: "bg-offline-wash text-offline ring-4 ring-inset ring-offline/40",
  muted: "bg-surface-sunk text-ink-soft ring-4 ring-inset ring-line-strong/60",
};

const ringTone: Record<DiscTone, string> = {
  haldi: "bg-haldi",
  ink: "bg-ink",
  success: "bg-success",
  warning: "bg-warning",
  offline: "bg-offline",
  muted: "bg-line-strong",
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
              className="inline-flex h-12 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-ink-soft hover:bg-neel-wash"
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
                className={cn(
                  "absolute rounded-full opacity-25",
                  ringTone[meta.tone],
                  listening && "sakhi-ring",
                  state === "idle" && "animate-[sakhi-breathe_3.2s_var(--ease-in-out)_infinite]",
                  state === "speaking" && "animate-[sakhi-speak_1.4s_var(--ease-in-out)_infinite]",
                )}
                style={{ width: disc * 1.32, height: disc * 1.32, ["--ring-gain" as string]: 0.3 }}
              />
              <span
                aria-hidden
                className={cn("absolute rounded-full opacity-15", ringTone[meta.tone], listening && "sakhi-ring")}
                style={{ width: disc * 1.5, height: disc * 1.5, ["--ring-gain" as string]: 0.22, transformOrigin: "center" }}
              />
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
              <circle cx="50" cy="50" r="47" fill="none" stroke="var(--color-line)" strokeWidth="3" />
              <circle cx="50" cy="50" r="47" fill="none" stroke="var(--color-haldi-strong)" strokeWidth="3" strokeLinecap="round" strokeDasharray="70 300" />
            </svg>
          )}

          <button
            type="button"
            aria-label={meta.action}
            aria-disabled={meta.inert || undefined}
            aria-pressed={ptt ? listening : undefined}
            {...handlers}
            className={cn(
              "relative grid place-items-center rounded-full touch-none",
              "shadow-[0_2px_0_rgb(22_28_69/0.12),0_10px_24px_-10px_rgb(22_28_69/0.45)]",
              "transition-[transform,background-color] duration-[var(--duration-base)] ease-[var(--ease-out)]",
              "active:scale-[0.96] focus-visible:outline-offset-4",
              meta.inert && "cursor-progress",
              discTone[meta.tone],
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
          <span ref={meterRef} className="block h-full w-full origin-left rounded-full bg-haldi-strong" />
        </span>
      )}

      <div aria-live="polite" className="flex min-h-[3.25rem] max-w-[22rem] flex-col items-center text-center">
        <p className={cn("font-semibold", size === "lg" ? "text-lg" : "text-base")}>{meta.label}</p>
        {caption && <p className="text-sm text-ink-soft line-clamp-2">{caption}</p>}
      </div>
    </div>
  );
}

"use client";

import * as React from "react";
import { Keyboard, MicOff, RotateCcw, Volume2, VolumeX } from "lucide-react";
import type { Lang } from "@/lib/domain/types";
import { t } from "@/lib/i18n";
import { cn } from "@/components/ui/cn";
import { Button } from "@/components/ui/button";

export interface PermissionDeniedProps {
  lang: Lang;
  onRetry: () => void;
  onTypeInstead: () => void;
  className?: string;
}

/** Microphone blocked: what happened, where to fix it, and a way to keep working. */
export function PermissionDenied({ lang, onRetry, onTypeInstead, className }: PermissionDeniedProps) {
  return (
    <section role="alert" lang={lang} className={cn("flex flex-col gap-4 rounded-lg bg-surface p-5 shadow-[var(--shadow-raised)]", className)}>
      <div className="flex items-start gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-danger-wash text-danger">
          <MicOff aria-hidden className="size-6" />
        </span>
        <div>
          <h2 className="text-lg font-semibold">{t(lang, "voice.micDeniedTitle")}</h2>
          <p className="text-ink-soft">{t(lang, "voice.micDeniedBody")}</p>
        </div>
      </div>
      <ol className="flex flex-wrap items-center gap-1.5 rounded-sm bg-surface-sunk px-3 py-2.5 text-sm font-semibold">
        {t(lang, "voice.micDeniedHelp")
          .split(">")
          .map((s, i, a) => (
            <li key={i} className="inline-flex items-center gap-1.5">
              <span className="num grid size-5 place-items-center rounded-full bg-ink text-[0.7rem] text-white">{i + 1}</span>
              {s.trim()}
              {i < a.length - 1 && <span aria-hidden className="text-muted">/</span>}
            </li>
          ))}
      </ol>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" icon={<Keyboard aria-hidden className="size-5" />} onClick={onTypeInstead}>
          {t(lang, "voice.typeInstead")}
        </Button>
        <Button icon={<RotateCcw aria-hidden className="size-5" />} onClick={onRetry}>
          {t(lang, "common.retry")}
        </Button>
      </div>
    </section>
  );
}

export interface QuietModeToggleProps {
  lang: Lang;
  /** Quiet = Sakhi does not read answers aloud. */
  quiet: boolean;
  onChange: (quiet: boolean) => void;
  className?: string;
}

/** Switch with a plain-language description of what changes. */
export function QuietModeToggle({ lang, quiet, onChange, className }: QuietModeToggleProps) {
  const id = React.useId();
  return (
    <div className={cn("flex items-center gap-3 rounded-md bg-surface px-4 py-3 shadow-[var(--shadow-raised)]", className)}>
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", quiet ? "bg-ink text-haldi" : "bg-neel-wash text-neel")}>
        {quiet ? <VolumeX aria-hidden className="size-5" /> : <Volume2 aria-hidden className="size-5" />}
      </span>
      <div className="flex-1 min-w-0">
        <p id={`${id}-l`} className="font-semibold">
          {t(lang, "voice.quietMode")}
        </p>
        <p id={`${id}-d`} className="text-sm text-ink-soft">
          {t(lang, "voice.quietModeBody")}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={quiet}
        aria-labelledby={`${id}-l`}
        aria-describedby={`${id}-d`}
        onClick={() => onChange(!quiet)}
        className={cn(
          "relative h-8 w-14 shrink-0 rounded-full transition-colors duration-[var(--duration-base)] after:absolute after:-inset-2 after:content-['']",
          quiet ? "bg-neel" : "bg-[#848f89]", // off track 3.3:1 on white (1.4.11); line-strong was 1.8:1
        )}
      >
        <span
          aria-hidden
          className={cn(
            "absolute top-1 left-1 size-6 rounded-full bg-white shadow transition-transform duration-[var(--duration-base)] ease-[var(--ease-out)]",
            quiet && "translate-x-6",
          )}
        />
      </button>
    </div>
  );
}

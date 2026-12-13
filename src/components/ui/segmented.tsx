"use client";

import * as React from "react";
import { cn } from "./cn";

export interface SegmentOption<V extends string> {
  value: V;
  label: React.ReactNode;
  /** Count shown after the label. */
  count?: number;
}

export interface SegmentedProps<V extends string> {
  options: SegmentOption<V>[];
  value: V;
  onChange: (value: V) => void;
  /** Accessible group name. */
  label: string;
  size?: "md" | "touch";
  className?: string;
}

/**
 * Segmented control (radio group semantics; arrow keys move selection).
 * Use for 2–4 mutually exclusive views or filters.
 */
export function Segmented<V extends string>({ options, value, onChange, label, size = "touch", className }: SegmentedProps<V>) {
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  function onKey(e: React.KeyboardEvent, i: number) {
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + options.length) % options.length;
    onChange(options[n].value);
    refs.current[n]?.focus();
  }
  return (
    <div role="radiogroup" aria-label={label} className={cn("inline-flex rounded-sm bg-surface-sunk p-1 border border-line", className)}>
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => onKey(e, i)}
            className={cn(
              "flex-1 inline-flex items-center justify-center gap-1.5 rounded-[6px] px-3 font-semibold whitespace-nowrap transition-colors duration-[var(--duration-fast)]",
              size === "touch" ? "min-h-11 text-base" : "min-h-8 text-sm",
              on ? "bg-surface text-neel shadow-[var(--shadow-raised)]" : "text-ink-soft hover:text-ink",
            )}
          >
            {o.label}
            {o.count !== undefined && <span className={cn("num text-sm", on ? "text-neel" : "text-muted")}>{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

export interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  count?: number;
}

/** Toggle chip for multi-select filters. 48px tall hit area on worker screens. */
export function Chip({ selected, count, className, children, ...props }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "inline-flex items-center gap-1.5 h-10 my-1 px-3.5 rounded-full border-2 text-sm font-semibold whitespace-nowrap transition-colors duration-[var(--duration-fast)]",
        "relative after:absolute after:-inset-y-1 after:inset-x-0 after:content-['']",
        selected ? "bg-ink text-white border-ink" : "bg-surface text-ink-soft border-line hover:border-line-strong",
        className,
      )}
      {...props}
    >
      {children}
      {count !== undefined && <span className={cn("num", selected ? "text-haldi" : "text-muted")}>{count}</span>}
    </button>
  );
}

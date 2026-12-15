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
    <div role="radiogroup" aria-label={label} className={cn("inline-flex max-w-full rounded-[12px] bg-[#e5e5dd] p-[3px]", className)}>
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
              "min-w-0 flex-auto inline-flex items-center justify-center gap-1.5 rounded-[9px] px-3 py-1 text-center font-medium leading-tight text-balance transition-[background-color,box-shadow,color] duration-[var(--duration-fast)] ease-[var(--ease-out)]",
              size === "touch" ? "min-h-11 text-base" : "min-h-8 text-sm",
              on ? "bg-surface text-ink font-semibold shadow-[0_1px_2px_rgb(0_0_0/0.06),0_3px_8px_rgb(0_0_0/0.08)]" : "text-ink-soft hover:text-ink",
            )}
          >
            {o.label}
            {o.count !== undefined && <span className={cn("num shrink-0 text-sm", on ? "text-neel" : "text-muted")}>{o.count}</span>}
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
        "inline-flex shrink-0 items-center gap-1.5 min-h-11 px-4 rounded-full border text-sm font-medium whitespace-nowrap transition-[background-color,color,scale] duration-[var(--duration-fast)] ease-[var(--ease-out)] active:scale-(--press)",
        selected ? "border-[#9db2a2] bg-[#dfebdf] text-neel" : "border-line bg-surface text-ink-soft hover:text-ink",
        className,
      )}
      {...props}
    >
      {children}
      {count !== undefined && <span className="num text-muted">{count}</span>}
    </button>
  );
}

"use client";

import * as React from "react";
import { animate, useReducedMotion } from "motion/react";
import { cn } from "./cn";

/**
 * A count that rolls up to its value on first paint and when it changes.
 * Renders the final value on the server and for reduced-motion users, so the
 * number is always correct even before (or without) animation.
 */
export function AnimatedNumber({ value, className, locale }: { value: number; className?: string; locale?: string }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const from = React.useRef(0);
  const reduce = useReducedMotion();
  const format = React.useMemo(() => new Intl.NumberFormat(locale ?? "en-IN"), [locale]);

  // Layout effect: set the starting figure before paint, so there is no flash of the final value.
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduce) {
      el.textContent = format.format(value);
      from.current = value;
      return;
    }
    if (from.current === value) return;
    el.textContent = format.format(Math.round(from.current));
    const controls = animate(from.current, value, {
      duration: Math.min(1.1, 0.45 + Math.abs(value - from.current) * 0.04),
      ease: [0.16, 1, 0.3, 1],
      // Track progress, not the target: a re-run (Strict Mode, quick changes) resumes from what is on screen.
      onUpdate: (latest) => { from.current = latest; el.textContent = format.format(Math.round(latest)); },
    });
    return () => controls.stop();
  }, [value, reduce, format]);

  return (
    <span ref={ref} className={cn("num tabular-nums", className)}>
      {format.format(value)}
    </span>
  );
}

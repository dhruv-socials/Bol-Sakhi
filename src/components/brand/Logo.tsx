import * as React from "react";
import { cn } from "@/components/ui/cn";

export interface LogoMarkProps {
  size?: number;
  className?: string;
  /** "on-light" (default) or "on-dark" for the pine sidebar. */
  surface?: "on-light" | "on-dark";
}

/**
 * The mark: a pine speech-disc with three paper voice strokes (mint disc on the
 * dark sidebar). Read as "a friend who listens".
 */
export function LogoMark({ size = 32, className, surface = "on-light" }: LogoMarkProps) {
  const ink = surface === "on-dark" ? "#19312d" : "#faf7f0";
  const disc = surface === "on-dark" ? "#91c6a6" : "#19312d";
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className={className}>
      <path
        d="M32 4C16.5 4 4 16.5 4 32c0 5.3 1.5 10.3 4 14.5L5 59.5a1 1 0 0 0 1.3 1.2l12.4-4.3C22.6 58.7 27.2 60 32 60c15.5 0 28-12.5 28-28S47.5 4 32 4Z"
        fill={disc}
      />
      <rect x="20" y="25" width="5.5" height="14" rx="2.75" fill={ink} />
      <rect x="29.25" y="17" width="5.5" height="30" rx="2.75" fill={ink} />
      <rect x="38.5" y="22" width="5.5" height="20" rx="2.75" fill={ink} />
    </svg>
  );
}

export interface LogoProps extends LogoMarkProps {
  /** Show the Devanagari name beneath ("बोल सखी"). */
  withScript?: boolean;
}

/** Mark and wordmark. Accessible name "Bol Sakhi". */
export function Logo({ size = 32, className, surface = "on-light", withScript }: LogoProps) {
  return (
    <span role="img" aria-label="Bol Sakhi" className={cn("inline-flex items-center gap-3", className)}>
      <LogoMark size={size} surface={surface} />
      <span className="flex flex-col leading-none">
        <span
          className={cn("font-semibold tracking-tight", surface === "on-dark" ? "text-white" : "text-ink")}
          style={{ fontSize: size * 0.62 }}
        >
          Bol Sakhi
        </span>
        {withScript && (
          <span
            lang="hi"
            className={cn("font-medium", surface === "on-dark" ? "text-white/70" : "text-muted")}
            style={{ fontSize: size * 0.36, lineHeight: 1.4 }}
          >
            बोल सखी
          </span>
        )}
      </span>
    </span>
  );
}

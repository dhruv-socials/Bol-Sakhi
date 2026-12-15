"use client";

import * as React from "react";
import * as RT from "@radix-ui/react-tooltip";

export interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactElement;
  side?: "top" | "bottom" | "left" | "right";
}

/**
 * Supplementary hint on hover/focus. Never the only place information lives
 * (touch users won't see it).
 */
export function Tooltip({ content, children, side = "top" }: TooltipProps) {
  return (
    <RT.Provider delayDuration={300}>
      <RT.Root>
        <RT.Trigger asChild>{children}</RT.Trigger>
        <RT.Portal>
          <RT.Content
            side={side}
            sideOffset={6}
            // Grows from its trigger after the hover delay; "instant-open" (skip-delay) gets no animation.
            className="z-50 max-w-64 rounded-sm bg-ink px-2.5 py-1.5 text-sm text-white shadow-[var(--shadow-overlay)] origin-(--radix-tooltip-content-transform-origin) data-[state=delayed-open]:animate-[pop-in_125ms_var(--ease-out)]"
          >
            {content}
            <RT.Arrow className="fill-ink" />
          </RT.Content>
        </RT.Portal>
      </RT.Root>
    </RT.Provider>
  );
}

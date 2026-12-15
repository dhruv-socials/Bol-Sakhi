"use client";

import * as React from "react";
import * as RD from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "./cn";

export interface DialogProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Optional trigger element (rendered with asChild). */
  trigger?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  /** Footer actions, laid out right-aligned on desktop, stacked on mobile. */
  footer?: React.ReactNode;
  /**
   * "auto": bottom sheet below 768px, centred dialog above.
   * "sheet": always a bottom sheet. "dialog": always centred.
   */
  presentation?: "auto" | "sheet" | "dialog";
  /** Max width of the centred dialog. */
  width?: "sm" | "md" | "lg";
  closeLabel?: string;
}

/**
 * Dialog that becomes a bottom sheet on phones so actions stay in thumb reach.
 * Built on Radix: focus trap, Esc to close, aria-modal, labelled by title.
 */
export function Dialog({
  open,
  defaultOpen,
  onOpenChange,
  trigger,
  title,
  description,
  children,
  footer,
  presentation = "auto",
  width = "md",
  closeLabel = "Close",
}: DialogProps) {
  const sheet = presentation === "sheet";
  const auto = presentation === "auto";
  return (
    <RD.Root open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      {trigger && <RD.Trigger asChild>{trigger}</RD.Trigger>}
      <RD.Portal>
        {/* No backdrop blur: blurring the whole page every frame of the fade stalls low-end phones. */}
        <RD.Overlay className="fixed inset-0 z-40 bg-black/30 data-[state=open]:animate-[fade-in_200ms_var(--ease-out)]" />
        <RD.Content
          className={cn(
            "fixed z-50 bg-surface text-ink shadow-[var(--shadow-overlay)] flex flex-col max-h-[92dvh] focus:outline-none",
            // sheet geometry
            (sheet || auto) &&
              // Sheet: slides up from the screen edge it is attached to (drawer curve, 360ms).
              "inset-x-0 bottom-0 rounded-t-[28px] pb-[env(safe-area-inset-bottom)] data-[state=open]:animate-[drawer-up_360ms_var(--ease-drawer)]",
            // dialog geometry
            !sheet &&
              cn(
                auto && "md:inset-x-auto md:bottom-auto md:rounded-[24px] md:pb-0",
                // Modal: centred, so it scales from its centre (0.96 + fade), not from a trigger.
                "md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:data-[state=open]:animate-[dialog-in_200ms_var(--ease-out)]",
                presentation === "dialog" && "left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[24px] w-[calc(100%-2rem)] data-[state=open]:animate-[dialog-in_200ms_var(--ease-out)]",
                width === "sm" && "md:w-[26rem]",
                width === "md" && "md:w-[34rem]",
                width === "lg" && "md:w-[44rem]",
              ),
          )}
        >
          {(sheet || auto) && (
            <div aria-hidden className={cn("mx-auto mt-2 h-[5px] w-9 rounded-full bg-[#d1d1d6]", auto && "md:hidden")} />
          )}
          <header className="flex items-start gap-3 px-5 pt-4 pb-2 md:px-6 md:pt-6">
            <div className="flex-1 min-w-0">
              <RD.Title className="text-xl font-bold leading-tight">{title}</RD.Title>
              {description && <RD.Description className="mt-1 text-sm text-muted">{description}</RD.Description>}
            </div>
            <RD.Close
              aria-label={closeLabel}
              className="-mr-1 grid size-9 place-items-center rounded-full bg-[#ececf0] text-ink-soft transition-colors hover:bg-[#e2e2e7] active:bg-[#dadae0] [&>svg]:size-4"
            >
              <X aria-hidden strokeWidth={2.5} />
            </RD.Close>
          </header>
          <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-4 md:px-6">{children}</div>
          {footer && (
            <footer className="flex flex-col-reverse gap-2 px-5 pt-2 pb-5 md:flex-row md:justify-end md:px-6">
              {footer}
            </footer>
          )}
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  );
}

export const DialogClose = RD.Close;

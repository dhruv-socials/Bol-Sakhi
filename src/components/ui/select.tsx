"use client";

import * as React from "react";
import * as RS from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "./cn";

export interface SelectOption {
  value: string;
  label: React.ReactNode;
  /** Secondary line, e.g. a workload count. */
  detail?: React.ReactNode;
  disabled?: boolean;
}

export interface SelectProps {
  id?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  size?: "md" | "touch";
  invalid?: boolean;
  disabled?: boolean;
  "aria-describedby"?: string;
  "aria-label"?: string;
  className?: string;
}

/** Accessible single select on Radix. */
export function Select({
  id,
  value,
  defaultValue,
  onValueChange,
  options,
  placeholder = "Choose",
  size = "touch",
  invalid,
  disabled,
  className,
  ...aria
}: SelectProps) {
  return (
    <RS.Root value={value} defaultValue={defaultValue} onValueChange={onValueChange} disabled={disabled}>
      <RS.Trigger
        id={id}
        aria-invalid={invalid || undefined}
        aria-describedby={aria["aria-describedby"]}
        aria-label={aria["aria-label"]}
        className={cn(
          "w-full min-w-0 inline-flex items-center justify-between gap-2 bg-surface text-ink rounded-[12px] border border-line-strong px-3.5 text-left transition-[border-color,box-shadow]",
          "hover:border-[#aeaeb2] focus-visible:outline-none focus-visible:border-neel focus-visible:shadow-[0_0_0_4px_rgb(25_49_45/0.14)]",
          "aria-[invalid=true]:border-danger data-[placeholder]:text-muted disabled:bg-surface-sunk",
          size === "md" ? "h-10 text-sm" : "h-12 text-base",
          className,
        )}
      >
        <RS.Value placeholder={placeholder} />
        <RS.Icon>
          <ChevronDown aria-hidden className="size-4 text-muted" />
        </RS.Icon>
      </RS.Trigger>
      <RS.Portal>
        <RS.Content
          position="popper"
          sideOffset={6}
          className="z-50 min-w-[var(--radix-select-trigger-width)] max-h-[min(60dvh,var(--radix-select-content-available-height))] overflow-hidden rounded-[14px] glass shadow-[var(--shadow-overlay)] origin-(--radix-select-content-transform-origin) data-[state=open]:animate-[pop-in_150ms_var(--ease-out)]"
        >
          <RS.Viewport className="p-1.5">
            {options.map((o) => (
              <RS.Item
                key={o.value}
                value={o.value}
                disabled={o.disabled}
                className={cn(
                  "relative flex items-center gap-3 rounded-sm pl-9 pr-3 py-2.5 min-h-12 text-base cursor-pointer select-none outline-none",
                  "data-[highlighted]:bg-neel-wash data-[disabled]:opacity-45",
                )}
              >
                <RS.ItemIndicator className="absolute left-2.5">
                  <Check aria-hidden className="size-4 text-neel" />
                </RS.ItemIndicator>
                <span className="flex flex-col">
                  <RS.ItemText>{o.label}</RS.ItemText>
                  {o.detail && <span className="text-sm text-muted">{o.detail}</span>}
                </span>
              </RS.Item>
            ))}
          </RS.Viewport>
        </RS.Content>
      </RS.Portal>
    </RS.Root>
  );
}

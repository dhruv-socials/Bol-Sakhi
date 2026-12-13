import * as React from "react";
import { AlertCircle } from "lucide-react";
import { cn } from "./cn";

export interface FieldProps {
  /** Visible label (always shown, never placeholder-only). */
  label: React.ReactNode;
  /** Helper text below the control. */
  hint?: React.ReactNode;
  /** Validation message; turns the control red and is announced. */
  error?: React.ReactNode;
  /** Marks the label "Required". */
  required?: boolean;
  /** Id of the control; generated when omitted. */
  id?: string;
  className?: string;
  /** Render prop gives the ids to wire into the control. */
  children: (ids: { id: string; describedBy?: string; invalid: boolean }) => React.ReactNode;
}

/** Label + control + hint + error, with aria wiring. */
export function Field({ label, hint, error, required, id, className, children }: FieldProps) {
  const auto = React.useId();
  const controlId = id ?? `f${auto}`;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const errId = error ? `${controlId}-err` : undefined;
  const describedBy = [errId, hintId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={controlId} className="text-sm font-medium text-ink-soft flex gap-2 items-baseline">
        {label}
        {required && <span className="text-xs font-normal text-muted">Required</span>}
      </label>
      {children({ id: controlId, describedBy, invalid: !!error })}
      {error && (
        <p id={errId} role="alert" className="text-sm text-danger flex gap-1.5 items-start">
          <AlertCircle aria-hidden className="size-4 mt-0.5 shrink-0" />
          {error}
        </p>
      )}
      {hint && (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export const controlBase =
  "w-full min-w-0 bg-surface text-ink rounded-[12px] border border-line-strong px-3.5 " +
  "placeholder:text-muted/80 transition-[border-color,box-shadow] duration-[var(--duration-fast)] " +
  "hover:border-[#aeaeb2] focus-visible:outline-none focus-visible:border-neel focus-visible:shadow-[0_0_0_4px_rgb(25_49_45/0.14)] " +
  "aria-[invalid=true]:border-danger aria-[invalid=true]:shadow-[0_0_0_4px_rgb(196_43_31/0.12)] disabled:bg-surface-sunk disabled:text-muted";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** "touch" = 48px (worker), "md" = 40px (supervisor). */
  inputSize?: "md" | "touch" | "xl";
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, inputSize = "touch", ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      className={cn(
        controlBase,
        inputSize === "md" && "h-10 text-sm",
        inputSize === "touch" && "h-12 text-base",
        inputSize === "xl" && "h-16 text-3xl num",
        className,
      )}
      {...props}
    />
  );
});

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { className, rows = 3, ...props },
  ref,
) {
  return <textarea ref={ref} rows={rows} className={cn(controlBase, "py-3 text-base resize-none", className)} {...props} />;
});

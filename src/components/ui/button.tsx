import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "./cn";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 font-semibold select-none whitespace-nowrap " +
    "transition-[background-color,box-shadow,transform] duration-[var(--duration-fast)] ease-[var(--ease-out)] " +
    "active:translate-y-px disabled:pointer-events-none disabled:opacity-45 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        /** Indigo, the main action on a screen. */
        primary: "bg-neel text-white hover:bg-neel-strong",
        /** Outlined; the alternative to primary ("Change" next to "Confirm"). */
        secondary: "bg-surface text-neel border-2 border-neel/70 hover:bg-neel-wash",
        /** Low emphasis, inline. */
        ghost: "bg-transparent text-neel hover:bg-neel-wash",
        /** Destructive or cancelling actions. */
        danger: "bg-danger text-white hover:brightness-95",
        /** Turmeric, reserved for actions next to the voice disc ("Speak again"). */
        voice: "bg-haldi text-ink hover:bg-haldi-strong",
        /** Quiet text link styling. */
        link: "bg-transparent text-neel underline underline-offset-4 decoration-2 px-0 h-auto",
      },
      size: {
        sm: "h-9 px-3 text-sm rounded-sm",
        md: "h-11 px-4 text-base rounded-sm",
        /** Worker default: 48px. */
        touch: "h-12 px-5 text-base rounded-sm",
        /** Big confirm / change on worker read-backs: 56px. */
        xl: "h-14 px-6 text-lg rounded-md",
      },
      block: { true: "w-full" },
    },
    defaultVariants: { variant: "primary", size: "touch" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /** Render as child element (e.g. a Next.js Link). */
  asChild?: boolean;
  /** Shows a spinner, sets aria-busy and disables the button. */
  loading?: boolean;
  /** Icon placed before the label. */
  icon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, block, asChild, loading, icon, children, disabled, ...props },
  ref,
) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      ref={ref}
      className={cn(buttonVariants({ variant, size, block }), className)}
      disabled={asChild ? undefined : disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {loading ? <Loader2 aria-hidden className="size-5 animate-spin" /> : icon}
          {children}
        </>
      )}
    </Comp>
  );
});

export interface IconButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  /** Accessible name. Required: icon buttons have no visible text. */
  label: string;
  icon: React.ReactNode;
  variant?: "plain" | "tinted" | "solid";
  /** "touch" = 48px (worker), "md" = 40px (supervisor). */
  size?: "md" | "touch";
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, icon, variant = "plain", size = "touch", className, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "inline-grid place-items-center rounded-full shrink-0 transition-colors duration-[var(--duration-fast)] disabled:opacity-45 [&_svg]:size-5",
        size === "touch" ? "size-12" : "size-10",
        variant === "plain" && "text-ink-soft hover:bg-neel-wash hover:text-neel",
        variant === "tinted" && "bg-neel-wash text-neel hover:bg-neel/15",
        variant === "solid" && "bg-neel text-white hover:bg-neel-strong",
        className,
      )}
      {...props}
    >
      {icon}
    </button>
  );
});

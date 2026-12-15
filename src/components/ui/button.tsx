import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "./cn";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 font-semibold select-none text-center leading-tight max-w-full " +
    // Tailwind v4 scale-* sets the `scale` property, so `scale` (not `transform`) must be in the
    // transition list or the press snaps instead of easing.
    "transition-[background-color,box-shadow,scale,opacity] duration-[var(--duration-fast)] ease-[var(--ease-out)] " +
    "active:scale-(--press) disabled:pointer-events-none disabled:opacity-40 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        /** Filled indigo, the main action on a screen. */
        primary: "bg-neel text-page hover:bg-neel-strong",
        /** Tinted; the alternative to primary ("Change" next to "Confirm"). */
        secondary: "bg-[#e9ebe2] text-neel hover:bg-[#dfe2d6]",
        /** Plain white with a soft shadow, for actions sitting on the grey page. */
        plain: "bg-transparent text-neel underline-offset-4 hover:underline",
        /** Low emphasis, inline. */
        ghost: "bg-transparent text-neel hover:bg-neel-wash",
        /** Destructive or cancelling actions. */
        danger: "bg-danger text-white hover:brightness-95",
        /** Turmeric, reserved for actions next to the voice orb ("Speak again"). */
        voice: "bg-neel text-page hover:bg-neel-strong",
        /** Quiet text link styling. */
        link: "bg-transparent text-neel underline underline-offset-4 decoration-2 px-0 h-auto active:scale-100",
      },
      size: {
        sm: "min-h-9 px-3.5 py-1.5 text-sm rounded-full whitespace-nowrap",
        md: "min-h-11 px-4 py-2 text-[0.9375rem] rounded-[12px]",
        /** Worker default: 48px. */
        touch: "min-h-12 px-5 py-2.5 text-base rounded-[14px]",
        /** Big confirm / change on worker read-backs: 56px. */
        xl: "min-h-14 px-6 py-3 text-lg rounded-[16px]",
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
        "inline-grid place-items-center rounded-full shrink-0 transition-[background-color,scale] duration-[var(--duration-fast)] ease-[var(--ease-out)] active:scale-(--press-sm) disabled:opacity-40 [&_svg]:size-5",
        size === "touch" ? "size-12" : "size-10",
        variant === "plain" && "text-ink-soft hover:bg-black/[0.05] hover:text-ink",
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

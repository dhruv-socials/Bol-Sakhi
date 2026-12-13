import * as React from "react";
import { cn } from "@/components/ui/cn";

export function Section({ id, title, note, children, className }: { id?: string; title: string; note?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-h` : undefined} className={cn("flex flex-col gap-4 border-t border-line pt-8", className)}>
      <div className="max-w-2xl">
        <h2 id={id ? `${id}-h` : undefined} className="text-2xl font-bold" style={{ fontStretch: "90%" }}>
          {title}
        </h2>
        {note && <p className="mt-1 text-ink-soft">{note}</p>}
      </div>
      {children}
    </section>
  );
}

/** Phone-sized frame. `transform` makes fixed children (voice dock) stick to the frame. */
export function Phone({ label, children, width = 390, height = 780 }: { label: string; children: React.ReactNode; width?: number; height?: number }) {
  return (
    <figure className="flex flex-col gap-2" style={{ width: `min(${width}px, 100%)` }}>
      <figcaption className="text-sm font-semibold text-ink-soft">{label}</figcaption>
      <div
        className="relative overflow-y-auto overflow-x-hidden rounded-[28px] border-[6px] border-ink bg-page"
        style={{ height, transform: "translateZ(0)" }}
      >
        {children}
      </div>
    </figure>
  );
}

export function Specimen({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <p className="text-xs font-semibold text-muted">{label}</p>
      {children}
    </div>
  );
}

import * as React from "react";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { cn } from "./cn";

export type SortDir = "asc" | "desc";

export function Table({ className, caption, children }: { className?: string; caption?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className={cn("w-full overflow-x-auto card", className)}>
      <table className="w-full border-collapse text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        {children}
      </table>
    </div>
  );
}

export function THead({ children }: { children: React.ReactNode }) {
  return <thead className="text-left text-xs text-muted [&_tr]:border-b [&_tr]:border-line">{children}</thead>;
}

export function TBody({ children }: { children: React.ReactNode }) {
  return <tbody className="[&>tr+tr]:border-t [&>tr]:border-line">{children}</tbody>;
}

export interface THProps extends React.ThHTMLAttributes<HTMLTableCellElement> {
  /** When set, the header becomes a sort button. */
  sort?: SortDir | false;
  onSort?: () => void;
  align?: "left" | "right";
}

/** Column header with sortable affordance and aria-sort. */
export function TH({ sort, onSort, align = "left", className, children, ...props }: THProps) {
  const sortable = sort !== undefined;
  const Icon = sort === "asc" ? ArrowUp : sort === "desc" ? ArrowDown : ChevronsUpDown;
  return (
    <th
      scope="col"
      aria-sort={sort === "asc" ? "ascending" : sort === "desc" ? "descending" : sortable ? "none" : undefined}
      className={cn("px-4 py-3 font-medium whitespace-nowrap", align === "right" && "text-right", className)}
      {...props}
    >
      {sortable ? (
        <button
          type="button"
          onClick={onSort}
          className={cn(
            "inline-flex items-center gap-1 rounded-xs -mx-1 px-1 py-0.5 hover:text-ink",
            align === "right" && "flex-row-reverse",
            sort && "text-ink",
          )}
        >
          {children}
          <Icon aria-hidden className={cn("size-3.5", !sort && "opacity-50")} />
        </button>
      ) : (
        children
      )}
    </th>
  );
}

export function TR({ className, ...props }: React.HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={cn("transition-colors hover:bg-black/[0.02]", className)} {...props} />;
}

export function TD({ className, align = "left", ...props }: React.TdHTMLAttributes<HTMLTableCellElement> & { align?: "left" | "right" }) {
  return <td className={cn("px-4 py-3.5 align-middle", align === "right" && "text-right tabular-nums", className)} {...props} />;
}

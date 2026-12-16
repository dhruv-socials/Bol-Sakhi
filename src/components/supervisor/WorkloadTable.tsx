"use client";

import * as React from "react";
import { AlertTriangle, Users } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { Table, THead, TBody, TH, TR, TD, type SortDir } from "@/components/ui/table";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/feedback";

export interface WorkerLoad {
  id: string;
  name: string;
  centreName: string;
  openTasks: number;
  overdue: number;
  completedThisWeek: number;
  pendingReview: number;
  /** Human text, for example "2 h ago". */
  lastActive?: string;
}

export interface WorkloadTableProps {
  workers: WorkerLoad[];
  /** Open tasks that count as a full load (bar reaches 100%). */
  capacity?: number;
  onOpenWorker?: (id: string) => void;
  onAssign?: (id: string) => void;
  status?: "ready" | "loading" | "error";
  onRetry?: () => void;
  className?: string;
}

type Key = "name" | "openTasks" | "overdue" | "completedThisWeek" | "pendingReview";

/** Open work per worker. Sortable; overdue work is flagged with an icon and a number. */
export function WorkloadTable({ workers, capacity = 12, onOpenWorker, onAssign, status = "ready", onRetry, className }: WorkloadTableProps) {
  const [sort, setSort] = React.useState<{ key: Key; dir: SortDir }>({ key: "overdue", dir: "desc" });
  const rows = React.useMemo(() => {
    const r = [...workers];
    r.sort((a, b) => {
      const va = a[sort.key];
      const vb = b[sort.key];
      const c = typeof va === "string" ? va.localeCompare(vb as string) : (va as number) - (vb as number);
      return sort.dir === "asc" ? c : -c;
    });
    return r;
  }, [workers, sort]);
  const th = (key: Key) => ({
    sort: sort.key === key ? sort.dir : (false as const),
    onSort: () => setSort((s) => ({ key, dir: s.key === key && s.dir === "desc" ? "asc" : "desc" })),
  });

  if (status === "loading") return <Skeleton className={cn("h-64 w-full rounded-md", className)} />;
  if (status === "error")
    return (
      <div className={cn("rounded-md border border-line bg-surface", className)}>
        <ErrorState title="Could not load workers" onRetry={onRetry} />
      </div>
    );
  if (workers.length === 0)
    return (
      <div className={cn("rounded-md border border-line bg-surface", className)}>
        <EmptyState icon={<Users aria-hidden />} title="No workers in these centres" body="Workers appear here once they are added to a centre." />
      </div>
    );

  return (
    <Table caption="Worker workload" className={className}>
      <THead>
        <tr>
          <TH {...th("name")}>Worker</TH>
          <TH {...th("openTasks")} className="min-w-40">
            Open tasks
          </TH>
          <TH {...th("overdue")} align="right">
            Overdue
          </TH>
          <TH {...th("completedThisWeek")} align="right">
            Done this week
          </TH>
          <TH {...th("pendingReview")} align="right">
            To review
          </TH>
          {onAssign && (
            <TH>
              <span className="sr-only">Actions</span>
            </TH>
          )}
        </tr>
      </THead>
      <TBody>
        {rows.map((w) => {
          const load = Math.min(1, w.openTasks / capacity);
          return (
            <TR key={w.id}>
              <TD>
                <button type="button" onClick={() => onOpenWorker?.(w.id)} className="flex items-center gap-3 text-left hover:underline">
                  <Avatar name={w.name} size="sm" />
                  <span className="flex flex-col">
                    <span className="font-semibold text-ink">{w.name}</span>
                    <span className="text-xs text-muted">
                      {w.centreName}
                      {w.lastActive && `, active ${w.lastActive}`}
                    </span>
                  </span>
                </button>
              </TD>
              <TD>
                <span className="flex items-center gap-2">
                  <span className="num w-6 text-right text-lg">{w.openTasks}</span>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-sunk" aria-hidden>
                    <span
                      className={cn("block h-full rounded-full", load >= 1 ? "bg-danger" : load >= 0.75 ? "bg-haldi-strong" : "bg-neel")}
                      style={{ width: `${load * 100}%` }}
                    />
                  </span>
                  {load >= 1 && <span className="text-xs font-semibold text-danger">Full</span>}
                </span>
              </TD>
              <TD align="right">
                {w.overdue > 0 ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-danger">
                    <AlertTriangle aria-hidden className="size-3.5" />
                    <span className="num text-lg">{w.overdue}</span>
                  </span>
                ) : (
                  <span className="num text-lg text-muted">0</span>
                )}
              </TD>
              <TD align="right">
                <span className="num text-lg">{w.completedThisWeek}</span>
              </TD>
              <TD align="right">
                <span className={cn("num text-lg", w.pendingReview === 0 && "text-muted")}>{w.pendingReview}</span>
              </TD>
              {onAssign && (
                <TD align="right">
                  <button
                    type="button"
                    onClick={() => onAssign(w.id)}
                    className="h-9 rounded-sm px-3 text-sm font-semibold text-neel hover:bg-neel-wash"
                  >
                    Assign<span className="sr-only"> to {w.name}</span>
                  </button>
                </TD>
              )}
            </TR>
          );
        })}
      </TBody>
    </Table>
  );
}

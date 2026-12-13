import * as React from "react";
import { Building2, CheckCircle2, CircleDashed, Flag, ChevronRight } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { ProgressRing } from "@/components/ui/avatar";

export interface CentreCardProps {
  name: string;
  code: string;
  village?: string;
  workerNames: string[];
  beneficiaryCount: number;
  visitsDone: number;
  visitsDue: number;
  dailyRecordToday: boolean;
  openConcerns: number;
  onOpen?: () => void;
  className?: string;
}

/** A centre at a glance: today's record, visit progress, open concerns. */
export function CentreCard(p: CentreCardProps) {
  const ratio = p.visitsDue ? p.visitsDone / p.visitsDue : 1;
  return (
    <button
      type="button"
      onClick={p.onOpen}
      className={cn("group flex w-full flex-col gap-3 rounded-md border border-line bg-surface p-4 text-left hover:border-line-strong", p.className)}
    >
      <span className="flex items-start gap-3">
        <Building2 aria-hidden className="mt-0.5 size-5 text-neel" />
        <span className="flex flex-1 min-w-0 flex-col">
          <span className="font-semibold">{p.name}</span>
          <span className="text-sm text-muted">
            {p.code}
            {p.village && `, ${p.village}`}
          </span>
        </span>
        <ChevronRight aria-hidden className="size-5 text-muted group-hover:text-neel" />
      </span>
      <span className="flex items-center gap-3">
        <ProgressRing value={ratio} size={52} label={`${p.visitsDone} of ${p.visitsDue} visits done`} tone={ratio >= 1 ? "success" : "neel"}>
          <span className="num text-sm">{Math.round(ratio * 100)}%</span>
        </ProgressRing>
        <span className="flex flex-col text-sm">
          <span>
            <span className="num text-lg">{p.visitsDone}</span>
            <span className="text-ink-soft"> of {p.visitsDue} visits</span>
          </span>
          <span className="text-ink-soft">
            {p.beneficiaryCount} beneficiaries, {p.workerNames.join(", ")}
          </span>
        </span>
      </span>
      <span className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-2.5 text-sm font-semibold">
        <span className={cn("inline-flex items-center gap-1", p.dailyRecordToday ? "text-success" : "text-pending")}>
          {p.dailyRecordToday ? <CheckCircle2 aria-hidden className="size-4" /> : <CircleDashed aria-hidden className="size-4" />}
          {p.dailyRecordToday ? "Daily record done" : "Daily record pending"}
        </span>
        {p.openConcerns > 0 && (
          <span className="inline-flex items-center gap-1 text-warning">
            <Flag aria-hidden className="size-4" />
            {p.openConcerns} need review
          </span>
        )}
      </span>
    </button>
  );
}

import * as React from "react";
import { ArrowDown, ArrowUp, Home, Minus, Mic } from "lucide-react";
import type { Lang } from "@/lib/domain/types";
import { t } from "@/lib/i18n";
import { cn } from "@/components/ui/cn";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/ui/status";
import { EmptyState } from "@/components/ui/feedback";
import { categoryKey, fmtAge, fmtDate, obsLabel, syncLabel } from "@/components/labels";
import type { BeneficiaryView, VisitEntry } from "@/components/types";
import { categoryIcon } from "./BeneficiaryRoster";

export interface BeneficiaryDetailProps {
  lang: Lang;
  beneficiary: BeneficiaryView;
  /** Newest first. */
  visits: VisitEntry[];
  onStartVisit?: () => void;
  className?: string;
}

/** Who this is, and a vertical timeline of visits with weight change. */
export function BeneficiaryDetail({ lang, beneficiary: b, visits, onStartVisit, className }: BeneficiaryDetailProps) {
  const Icon = categoryIcon[b.category];
  return (
    <article lang={lang} className={cn("flex flex-col gap-5", className)}>
      <header className="flex items-start gap-3">
        <span className="grid size-14 shrink-0 place-items-center rounded-full bg-neel-wash text-neel">
          <Icon aria-hidden className="size-7" />
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold leading-tight">{b.name}</h1>
          <p className="text-ink-soft">
            {t(lang, categoryKey[b.category])}
            {b.ageMonths !== undefined && `, ${fmtAge(b.ageMonths)}`}
          </p>
          <p className="text-sm text-muted">
            {b.displayId}
            {b.guardianName && ` | ${t(lang, "beneficiaries.guardianLabel")}: ${b.guardianName}`}
          </p>
        </div>
      </header>
      {onStartVisit && (
        <Button variant="voice" size="xl" icon={<Mic aria-hidden className="size-5" />} onClick={onStartVisit} block>
          {t(lang, "records.startHomeVisit")}
        </Button>
      )}
      <section aria-labelledby="visits-h" className="flex flex-col gap-2">
        <h2 id="visits-h" className="ruled text-xl font-semibold">
          {t(lang, "tasks.typeHomeVisit")}
        </h2>
        {visits.length === 0 ? (
          <div className="rounded-md bg-surface shadow-[var(--shadow-raised)]">
            <EmptyState icon={<Home aria-hidden />} title={t(lang, "records.empty")} body={t(lang, "records.emptyBody")} />
          </div>
        ) : (
          <ol className="relative ml-3 border-l-2 border-line pl-6">
            {visits.map((v, i) => {
              const prev = visits[i + 1];
              const delta = v.weightKg !== undefined && prev?.weightKg !== undefined ? +(v.weightKg - prev.weightKg).toFixed(2) : undefined;
              const DIcon = delta === undefined ? null : delta > 0 ? ArrowUp : delta < 0 ? ArrowDown : Minus;
              const sync = v.sync && v.sync !== "synced" ? syncLabel(lang, v.sync) : null;
              return (
                <li key={v.id} className="relative pb-5 last:pb-0">
                  <span
                    aria-hidden
                    className={cn("absolute -left-[33px] top-1 size-4 rounded-full border-[3px] border-page", i === 0 ? "bg-neel" : "bg-line-strong")}
                  />
                  <div className="rounded-md bg-surface px-4 py-3 shadow-[var(--shadow-raised)]">
                    <div className="flex items-baseline justify-between gap-2">
                      <time dateTime={v.visitDate} className="font-semibold">
                        {fmtDate(lang, v.visitDate, { day: "numeric", month: "short", year: "numeric" })}
                      </time>
                      {sync && (
                        <StatusPill size="sm" tone={sync.tone} busy={sync.busy}>
                          {sync.label}
                        </StatusPill>
                      )}
                    </div>
                    {v.weightKg !== undefined && (
                      <p className="mt-1 flex items-baseline gap-2">
                        <span className="num text-2xl">{v.weightKg}</span>
                        <span className="text-ink-soft">kg</span>
                        {DIcon && delta !== undefined && (
                          <span className={cn("inline-flex items-center gap-0.5 text-sm font-semibold", delta < 0 ? "text-warning" : "text-ink-soft")}>
                            <DIcon aria-hidden className="size-3.5" />
                            {delta > 0 ? "+" : ""}
                            {delta} kg
                          </span>
                        )}
                      </p>
                    )}
                    {v.observations && v.observations.length > 0 && (
                      <p className="mt-1 text-sm">
                        <span className="text-ink-soft">{t(lang, "records.observations")}: </span>
                        {v.observations.map((o) => obsLabel(lang, o)).join(", ")}
                      </p>
                    )}
                    {v.notes && <p className="mt-1 text-sm text-ink-soft">{v.notes}</p>}
                    {v.workerName && <p className="mt-1 text-xs text-muted">{t(lang, "records.recordedBy", { name: v.workerName })}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </article>
  );
}

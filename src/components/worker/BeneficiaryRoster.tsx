"use client";

import * as React from "react";
import { Baby, ChevronRight, HeartHandshake, Search, UserPlus, UserRound, Users, Flag } from "lucide-react";
import type { BeneficiaryCategory, Lang } from "@/lib/domain/types";
import { t } from "@/lib/i18n";
import { cn } from "@/components/ui/cn";
import { Chip } from "@/components/ui/segmented";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/feedback";
import { categoryKey, fmtAge, fmtDate } from "@/components/labels";
import type { BeneficiaryView } from "@/components/types";

export const categoryIcon: Record<BeneficiaryCategory, typeof Baby> = {
  child: Baby,
  pregnant: HeartHandshake,
  lactating: UserRound,
};

export interface BeneficiaryRosterProps {
  lang: Lang;
  beneficiaries: BeneficiaryView[];
  query: string;
  onQueryChange: (q: string) => void;
  category: BeneficiaryCategory | "all";
  onCategoryChange: (c: BeneficiaryCategory | "all") => void;
  onOpen?: (id: string) => void;
  onRegister?: () => void;
  status?: "ready" | "loading" | "error";
  onRetry?: () => void;
  className?: string;
}

/** Search + category chips + list. Filtering is done here on the given list. */
export function BeneficiaryRoster({
  lang,
  beneficiaries,
  query,
  onQueryChange,
  category,
  onCategoryChange,
  onOpen,
  onRegister,
  status = "ready",
  onRetry,
  className,
}: BeneficiaryRosterProps) {
  const q = query.trim().toLowerCase();
  const counts = React.useMemo(() => {
    const c = { all: beneficiaries.length, child: 0, pregnant: 0, lactating: 0 };
    beneficiaries.forEach((b) => c[b.category]++);
    return c;
  }, [beneficiaries]);
  const shown = beneficiaries.filter(
    (b) =>
      (category === "all" || b.category === category) &&
      (!q || b.name.toLowerCase().includes(q) || b.displayId.toLowerCase().includes(q) || b.guardianName?.toLowerCase().includes(q)),
  );
  const cats: (BeneficiaryCategory | "all")[] = ["all", "child", "pregnant", "lactating"];

  return (
    <section lang={lang} className={cn("flex flex-col gap-3", className)}>
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" />
        <input
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder={t(lang, "beneficiaries.searchPlaceholder")}
          aria-label={t(lang, "beneficiaries.searchPlaceholder")}
          className="h-12 w-full rounded-full border-2 border-line-strong bg-surface pl-11 pr-4 text-base placeholder:text-muted focus-visible:border-focus focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_rgb(27_108_255/0.25)]"
        />
      </div>
      <div role="group" aria-label={t(lang, "beneficiaries.categoryLabel")} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {cats.map((c) => (
          <Chip key={c} selected={category === c} count={counts[c]} onClick={() => onCategoryChange(c)}>
            {c === "all" ? t(lang, "common.all") : t(lang, categoryKey[c])}
          </Chip>
        ))}
      </div>

      <div className="overflow-hidden rounded-md bg-surface shadow-[var(--shadow-raised)]">
        {status === "loading" ? (
          <div className="flex flex-col gap-4 p-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex gap-3">
                <Skeleton className="size-10 rounded-full" />
                <Skeleton className="flex-1" lines={2} />
              </div>
            ))}
          </div>
        ) : status === "error" ? (
          <ErrorState title={t(lang, "errors.loadFailed")} onRetry={onRetry} retryLabel={t(lang, "common.retry")} />
        ) : beneficiaries.length === 0 ? (
          <EmptyState
            icon={<Users aria-hidden />}
            title={t(lang, "beneficiaries.empty")}
            body={t(lang, "beneficiaries.emptyBody")}
            action={onRegister && <Button icon={<UserPlus aria-hidden className="size-5" />} onClick={onRegister}>{t(lang, "beneficiaries.register")}</Button>}
          />
        ) : shown.length === 0 ? (
          <EmptyState icon={<Search aria-hidden />} title={t(lang, "beneficiaries.noResults")} body={t(lang, "beneficiaries.noResultsBody")} />
        ) : (
          <ul className="divide-y divide-line">
            {shown.map((b) => {
              const Icon = categoryIcon[b.category];
              return (
                <li key={b.id}>
                  <button type="button" onClick={() => onOpen?.(b.id)} className="group flex w-full min-h-16 items-center gap-3 px-4 py-3 text-left hover:bg-surface-sunk">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-neel-wash text-neel">
                      <Icon aria-hidden className="size-5" />
                    </span>
                    <span className="flex flex-1 min-w-0 flex-col">
                      <span className="font-semibold leading-snug">{b.name}</span>
                      <span className="text-sm text-ink-soft truncate">
                        {b.category === "child" && b.ageMonths !== undefined ? fmtAge(b.ageMonths) : t(lang, categoryKey[b.category])}
                        {b.guardianName && `, ${b.guardianName}`}
                      </span>
                      <span className="text-xs text-muted">
                        {b.displayId}
                        {b.lastVisit && ` | ${fmtDate(lang, b.lastVisit)}`}
                      </span>
                    </span>
                    {b.flag && (
                      <span className="inline-flex items-center gap-1 rounded-xs bg-warning-wash px-1.5 py-0.5 text-xs font-semibold text-warning">
                        <Flag aria-hidden className="size-3" />
                        {b.flag}
                      </span>
                    )}
                    <ChevronRight aria-hidden className="size-5 shrink-0 text-muted group-hover:text-neel" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {onRegister && beneficiaries.length > 0 && (
        <Button variant="secondary" icon={<UserPlus aria-hidden className="size-5" />} onClick={onRegister} block>
          {t(lang, "beneficiaries.register")}
        </Button>
      )}
    </section>
  );
}

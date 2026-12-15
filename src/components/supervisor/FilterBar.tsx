"use client";

import * as React from "react";
import { CalendarRange } from "lucide-react";
import type { Lang } from "@/lib/domain/types";
import { t } from "@/lib/i18n";
import { cn } from "@/components/ui/cn";
import { Select } from "@/components/ui/select";
import { Segmented } from "@/components/ui/segmented";
import { Input } from "@/components/ui/field";

export type RangePreset = "7d" | "30d" | "90d" | "custom";

export interface FilterBarProps {
  lang: Lang;
  preset: RangePreset;
  /** ISO dates; used when preset is "custom" (and shown for others). */
  from: string;
  to: string;
  onPresetChange: (p: RangePreset) => void;
  onRangeChange: (from: string, to: string) => void;
  centres: { id: string; name: string }[];
  /** "all" or a centre id. */
  centreId: string;
  onCentreChange: (id: string) => void;
  className?: string;
}

/** One row of filters above everything they affect. Wraps on narrow screens. */
export function FilterBar({ lang, preset, from, to, onPresetChange, onRangeChange, centres, centreId, onCentreChange, className }: FilterBarProps) {
  return (
    <div role="group" aria-label={t(lang, "supervisor.filters")} className={cn("flex flex-wrap items-center gap-x-4 gap-y-2", className)}>
      <Segmented
        label={t(lang, "supervisor.dateRange")}
        size="md"
        value={preset}
        onChange={onPresetChange}
        options={[
          { value: "7d", label: "7 days" },
          { value: "30d", label: "30 days" },
          { value: "90d", label: "90 days" },
          { value: "custom", label: <><CalendarRange aria-hidden className="size-4" /><span className="sr-only">Custom range</span></> },
        ]}
      />
      {preset === "custom" && (
        <div className="flex items-center gap-2 text-sm">
          <label className="sr-only" htmlFor="fb-from">
            {t(lang, "supervisor.fromDate")}
          </label>
          <Input id="fb-from" type="date" inputSize="md" value={from} max={to} onChange={(e) => onRangeChange(e.target.value, to)} className="w-40" />
          <span aria-hidden className="text-muted">
            to
          </span>
          <label className="sr-only" htmlFor="fb-to">
            {t(lang, "supervisor.toDate")}
          </label>
          <Input id="fb-to" type="date" inputSize="md" value={to} min={from} onChange={(e) => onRangeChange(from, e.target.value)} className="w-40" />
        </div>
      )}
      <div className="w-full sm:w-56">
        <Select
          aria-label={t(lang, "supervisor.centres")}
          size="md"
          value={centreId}
          onValueChange={onCentreChange}
          options={[{ value: "all", label: `${t(lang, "common.all")} ${t(lang, "supervisor.centres").toLowerCase()}` }, ...centres.map((c) => ({ value: c.id, label: c.name }))]}
        />
      </div>
    </div>
  );
}

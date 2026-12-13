import type { ComponentProps } from "react";
import { fmtDate, obsLabel } from "@/components/labels";
import { observationSchema } from "@/lib/api/ops";
import { t, type Lang } from "@/lib/i18n";
import type { StoredObservation } from "@/server/db/schema";
import { isObservationCode } from "../_data";
import { copy } from "../_copy";

export const observationCodes = observationSchema.shape.code.options;
export type RecordKind = "daily_record" | "home_visit";

export type RecordValues = {
  date?: string;
  attendance?: number;
  hotMeals?: number;
  thrDistributed?: number | null;
  visitDate?: string;
  beneficiaryId?: string;
  weightKg?: number | null;
  observations?: StoredObservation[];
  notes?: string | null;
};

export const inputClass = "min-h-12 w-full rounded-sm border border-line-strong bg-surface px-3 font-normal";

export function RecordFields({ lang, kind, values, people }: { lang: Lang; kind: RecordKind; values: RecordValues; people: Map<string, string> }) {
  const rows: [string, ComponentProps<"dd">["children"]][] = [];
  const date = values.date ?? values.visitDate;
  if (date) rows.push([copy(lang, "date"), fmtDate(lang, date, { day: "numeric", month: "short", year: "numeric" })]);
  if (kind === "daily_record") {
    if ("attendance" in values) rows.push([t(lang, "records.attendance"), values.attendance]);
    if ("hotMeals" in values) rows.push([t(lang, "records.hotMeals"), values.hotMeals]);
    if ("thrDistributed" in values) rows.push([t(lang, "records.thr"), values.thrDistributed]);
  } else {
    if (values.beneficiaryId) rows.push([t(lang, "beneficiaries.title"), people.get(values.beneficiaryId) ?? values.beneficiaryId]);
    if ("weightKg" in values) rows.push([t(lang, "records.weight"), values.weightKg]);
    if ("observations" in values) rows.push([
      t(lang, "records.observations"),
      values.observations?.length ? <ul>{values.observations.map((o, index) => <li key={o.code + index}>{isObservationCode(o.code) ? obsLabel(lang, o.code) : o.code} · {copy(lang, o.negated ? "absent" : "present")}</li>)}</ul> : null,
    ]);
    if ("notes" in values) rows.push([t(lang, "records.notes"), values.notes || null]);
  }

  return <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
    {rows.map(([label, value]) => <div key={label} className="min-w-0">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="whitespace-pre-wrap break-words font-semibold">{value ?? "—"}</dd>
    </div>)}
  </dl>;
}

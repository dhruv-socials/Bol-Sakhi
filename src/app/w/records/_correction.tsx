"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { obsLabel } from "@/components/labels";
import { correctionPayload, type ClientOp } from "@/lib/api/ops";
import { submit } from "@/lib/offline/sync";
import { t, type Lang } from "@/lib/i18n";
import { isObservationCode } from "../_data";
import { copy } from "../_copy";
import { inputClass, observationCodes, RecordFields, type RecordKind, type RecordValues } from "./_values";

type Payload = Extract<ClientOp, { type: "record.correct" }>["payload"];
type NumericField = "attendance" | "hotMeals" | "thrDistributed" | "weightKg";

export function CorrectionForm({ id, version, kind, taskId, values, lang, today, people, chooseBeneficiary, onCancel, onSaved, onConflict }: {
  id: string;
  /** Open record-clarification task this correction answers (closed with it). */
  taskId?: string;
  version: number;
  kind: RecordKind;
  values: RecordValues;
  lang: Lang;
  today: string;
  people: Map<string, string>;
  chooseBeneficiary: boolean;
  onCancel: () => void;
  onSaved: (queued: boolean) => void;
  onConflict: () => void;
}) {
  const [pending, setPending] = useState<Payload>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const daily = kind === "daily_record";
  const dateKey = daily ? "date" : "visitDate";
  const numeric: { key: NumericField; label: string; required?: boolean }[] = daily ? [
    { key: "attendance", label: t(lang, "records.attendance"), required: true },
    { key: "hotMeals", label: t(lang, "records.hotMeals"), required: true },
    { key: "thrDistributed", label: t(lang, "records.thr") },
  ] : [{ key: "weightKg", label: t(lang, "records.weight") }];

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const fields = new FormData(event.currentTarget);
    const changes: Payload["changes"] = {};
    const date = String(fields.get(dateKey));
    if (date !== values[dateKey]) changes[dateKey] = date;
    for (const { key } of numeric) {
      const text = String(fields.get(key)).trim();
      const value = text === "" ? null : Number(text);
      if (value !== (values[key] ?? null)) {
        if (key === "attendance" || key === "hotMeals") changes[key] = value ?? Number.NaN;
        else changes[key] = value;
      }
    }
    if (!daily) {
      const notes = String(fields.get("notes")).trim() || null;
      if (notes !== (values.notes ?? null)) changes.notes = notes;
      const beneficiary = fields.get("beneficiaryId");
      if (typeof beneficiary === "string" && beneficiary !== values.beneficiaryId) changes.beneficiaryId = beneficiary;
      const previous = values.observations ?? [];
      const changedCodes = observationCodes.filter((code) => {
        const item = previous.find((o) => o.code === code);
        return fields.get(code) !== (item ? (item.negated ? "absent" : "present") : "unreported");
      });
      if (changedCodes.length) {
        changes.observations = previous.flatMap((o) => isObservationCode(o.code) && !changedCodes.includes(o.code) ? [{ ...o, code: o.code }] : []);
        for (const code of changedCodes) {
          const state = fields.get(code);
          if (state !== "unreported") changes.observations.push({ code, negated: state === "absent" });
        }
      }
    }
    if (!Object.keys(changes).length) {
      setError(copy(lang, "noChanges"));
      return;
    }
    const validated = correctionPayload.safeParse({
      recordType: kind, recordId: id, baseVersion: version, changes, taskId,
      reason: String(fields.get("reason")).trim() || undefined,
    });
    if (!validated.success) {
      setError(copy(lang, "invalidValues"));
      return;
    }
    setPending(validated.data);
  }

  async function save() {
    if (!pending || busy) return;
    setBusy(true);
    setError("");
    try {
      const outcome = await submit({ type: "record.correct", clientOpId: crypto.randomUUID(), payload: pending }, copy(lang, "correction"));
      if (outcome.result?.status === "conflict") {
        setPending(undefined);
        setError(t(lang, "sync.conflict"));
        onConflict();
        return;
      }
      if (outcome.result?.status === "rejected") {
        setPending(undefined);
        setError(outcome.result.error?.message ?? t(lang, "errors.generic"));
        return;
      }
      onSaved(outcome.queued);
    } catch {
      setError(t(lang, "errors.generic"));
    } finally {
      setBusy(false);
    }
  }

  return <section className="grid gap-4 rounded-md border border-neel/35 bg-surface p-4 sm:p-5">
    <h2 className="text-xl font-semibold">{copy(lang, pending ? "confirmCorrection" : "correction")}</h2>
    {error && <Notice tone="danger" title={error} />}
    <form onSubmit={review} hidden={!!pending} className={pending ? "hidden" : "grid gap-4"}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1 font-semibold">
          {copy(lang, "date")}
          <input type="date" name={dateKey} max={today} min="0001-01-01" defaultValue={values[dateKey]} required className={inputClass} />
        </label>
        {numeric.map(({ key, label, required }) => <label key={key} className="grid gap-1 font-semibold">
          {label}
          <input type="number" name={key} defaultValue={values[key] ?? ""} required={required}
            min={key === "weightKg" ? 0.5 : 0} max={key === "weightKg" ? 200 : 10000} step={key === "weightKg" ? 0.01 : 1} className={inputClass} />
        </label>)}
        {chooseBeneficiary && <label className="grid gap-1 font-semibold">
          {t(lang, "beneficiaries.title")}
          <select name="beneficiaryId" className={inputClass} defaultValue={values.beneficiaryId} required>
            {Array.from(people, ([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select>
        </label>}
      </div>
      {!daily && <>
        <details className="rounded-sm border border-line p-3">
          <summary className="min-h-11 cursor-pointer content-center font-semibold">{t(lang, "records.observations")}</summary>
          <div className="grid gap-2 sm:grid-cols-2">
            {observationCodes.map((code) => {
              const value = values.observations?.find((o) => o.code === code);
              return <label key={code} className="grid gap-1 text-sm font-semibold">
                {obsLabel(lang, code)}
                <select name={code} className={inputClass} defaultValue={value ? (value.negated ? "absent" : "present") : "unreported"}>
                  {(["unreported", "present", "absent"] as const).map((state) => <option key={state} value={state}>{copy(lang, state)}</option>)}
                </select>
              </label>;
            })}
          </div>
        </details>
        <label className="grid gap-1 font-semibold">
          {t(lang, "records.notes")}
          <textarea name="notes" className={inputClass + " py-2"} rows={3} maxLength={1000} defaultValue={values.notes ?? ""} />
        </label>
      </>}
      <label className="grid gap-1 font-semibold">
        {copy(lang, "correctionReason")}
        <textarea name="reason" className={inputClass + " py-2"} rows={2} maxLength={300} />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="submit">{t(lang, "common.confirm")}</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>{t(lang, "common.cancel")}</Button>
      </div>
    </form>
    {pending && <>
      <RecordFields lang={lang} kind={kind} values={pending.changes} people={people} />
      {pending.reason && <p className="break-words text-ink-soft">{pending.reason}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" loading={busy} onClick={() => void save()}>{t(lang, "records.saveRecord")}</Button>
        <Button type="button" disabled={busy} variant="secondary" onClick={() => setPending(undefined)}>{t(lang, "common.change")}</Button>
      </div>
    </>}
  </section>;
}

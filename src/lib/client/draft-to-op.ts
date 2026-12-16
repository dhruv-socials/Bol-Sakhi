/**
 * Convert a confirmed conversation Draft into an idempotent ClientOp.
 * The draft id is also the clientOpId, so submitting the same confirmed draft again never creates a duplicate record.
 */
import type { Draft, ExtractedField, Observation } from "@/lib/domain/types";
import type { ClientOp } from "@/lib/api/ops";
import { addDays } from "@/lib/dates";

const val = <T,>(d: Draft, k: string): T | undefined => (d.fields[k] as ExtractedField<T> | undefined)?.value;

export function draftEvidence(d: Draft) {
  return {
    transcripts: d.turns.slice(-20).map((t) => ({ text: t.transcript.slice(0, 2000), at: t.at, method: t.method })),
    fields: Object.fromEntries(
      Object.entries(d.fields).map(([k, f]) => [
        k,
        { value: f.value, method: f.method, spans: f.evidence.slice(0, 10).map((e) => ({ start: e.start, end: e.end, text: e.text.slice(0, 400) })) },
      ]),
    ),
  };
}

export function draftToOp(d: Draft, today: string, opts: { taskId?: string } = {}): { op: ClientOp; label: string } {
  const evidence = draftEvidence(d);
  if (d.kind === "daily_record") {
    const attendance = val<number>(d, "attendance")!;
    const hotMeals = val<number>(d, "hotMeals")!;
    const thr = val<number>(d, "thrDistributed");
    return {
      op: {
        clientOpId: d.id,
        type: "daily_record.create",
        payload: { date: val<string>(d, "date") ?? today, attendance, hotMeals, thrDistributed: thr ?? null, taskId: opts.taskId, evidence },
      },
      label: `Daily record · ${attendance} present · ${hotMeals} meals`,
    };
  }
  if (d.kind === "home_visit") {
    const observations = (val<Observation[]>(d, "observations") ?? []).map((o) => ({ code: o.code, negated: o.negated, evidence: o.evidence }));
    const weightKg = val<number>(d, "weightKg");
    return {
      op: {
        clientOpId: d.id,
        type: "home_visit.create",
        payload: {
          beneficiaryId: val<string>(d, "beneficiaryId")!,
          visitDate: val<string>(d, "visitDate") ?? today,
          weightKg: weightKg ?? null,
          observations,
          notes: val<string>(d, "notes") ?? null,
          taskId: opts.taskId,
          evidence,
        },
      },
      label: `Home visit · ${val<string>(d, "beneficiaryName") ?? ""}${weightKg ? ` · ${weightKg} kg` : ""}`,
    };
  }
  const ageMonths = val<number>(d, "ageMonths");
  const category = val<"child" | "pregnant" | "lactating">(d, "category")!;
  return {
    op: {
      clientOpId: d.id,
      type: "beneficiary.create",
      payload: {
        id: d.id,
        name: val<string>(d, "name")!,
        category,
        dateOfBirth: ageMonths != null ? addDays(today, -Math.round(ageMonths * 30.44)) : null,
        expectedDeliveryDate: val<string>(d, "expectedDeliveryDate") ?? null,
        guardianName: val<string>(d, "guardianName") ?? null,
        sex: category === "child" ? (val<"female" | "male">(d, "sex") ?? null) : "female",
      },
    },
    label: `New beneficiary · ${val<string>(d, "name") ?? ""}`,
  };
}

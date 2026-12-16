"use client";

import { useState } from "react";
import Link from "next/link";
import { RecordDetail, type RecordVersion } from "@/components/supervisor";
import { EvidenceTranscript, type EvidenceField } from "@/components/voice/EvidenceTranscript";
import { Badge, Button, Dialog, Input, Notice, Textarea } from "@/components/ui";
import type { Priority, ReviewStatus } from "@/components/types";
import { api } from "@/lib/client/api";
import { todayIST } from "@/lib/dates";
import type { RecordEvidence, StoredObservation } from "@/server/db/schema";
import { centreLabel, concernLabel, humanize, recordLink, useMutation, useResource, type RecordData } from "../../../_lib";
import { DataState, MutationMessage, panel, SelectField } from "../../../_ui";
import { useScope } from "../../../_workspace";

type Kind = "home_visit" | "daily_record";
type FollowUp = { dueDate: string; priority: Priority; instructions: string };
type ReviewAction = "reviewed" | "feedback" | "clarification_requested" | "follow_up_assigned" | "closed";

interface SavedRecord {
  centreId: string;
  version: number;
  reviewStatus: ReviewStatus;
  evidence: RecordEvidence | null;
  recordDate?: string;
  visitDate?: string;
  attendance?: number;
  hotMeals?: number;
  thrDistributed?: number | null;
  weightKg?: number | null;
  observations?: StoredObservation[];
  notes?: string | null;
}

const labels: Record<string, string> = {
  date: "Record date", visitDate: "Visit date", attendance: "Attendance", hotMeals: "Hot meals",
  thrDistributed: "Take-home ration packets", weightKg: "Weight", notes: "Notes", observations: "Observations",
  beneficiaryId: "Beneficiary ID", beneficiaryName: "Beneficiary",
};

const showObservations = (observations: StoredObservation[]) =>
  observations.map((item) => `${item.negated ? "No " : ""}${humanize(item.code).toLowerCase()}`);

function showValue(value: unknown) {
  if (value == null || value === "") return "—";
  if (Array.isArray(value)) {
    if (!value.length) return "—";
    if (value.every((item) => item && typeof item === "object" && "code" in item)) {
      return showObservations(value as StoredObservation[]).join(", ");
    }
    return value.map(String).join(", ");
  }
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

function evidenceFields(evidence: RecordEvidence, transcript: string): EvidenceField[] {
  return Object.entries(evidence.fields).flatMap(([key, field]) => {
    const spans = field.spans.filter((span) => span.end > span.start && transcript.slice(span.start, span.end) === span.text);
    return spans.length ? [{ key, label: labels[key] ?? humanize(key), value: showValue(field.value), evidence: spans }] : [];
  });
}

function versionsOf(data: RecordData): RecordVersion[] {
  return data.versions.map((entry, index) => {
    const { previous, ...values } = entry.data;
    const before = (previous ?? data.versions[index + 1]?.data) as Record<string, unknown> | undefined;
    return {
      version: entry.version, at: entry.createdAt, by: entry.changedByName, reason: entry.reason ?? undefined,
      changes: Object.entries(values).flatMap(([key, value]) => {
        if (!before || !labels[key] || !(key in before)) return [];
        const from = showValue(before[key]);
        const to = showValue(value);
        return from === to ? [] : [{ label: labels[key], from, to }];
      }),
    };
  });
}

export function ReviewRecord({ kind, id }: { kind: Kind; id: string }) {
  const detail = useResource<RecordData>(`/api/records/${kind}/${encodeURIComponent(id)}`);
  return (
    <div className="grid gap-4">
      <Link href="/s/reviews" className="w-fit font-semibold text-neel underline">Back to review queue</Link>
      <DataState resource={detail}>{(data) => <ReviewBody key={`${kind}/${id}`} data={data} kind={kind} id={id} reload={detail.reload} refreshing={detail.refreshing} />}</DataState>
    </div>
  );
}

function ReviewBody({ data, kind, id, reload, refreshing }: { data: RecordData; kind: Kind; id: string; reload: () => void; refreshing: boolean }) {
  const { centres } = useScope();
  const record = data.record as SavedRecord;
  const beneficiary = data.beneficiary as { name: string; displayId: string } | null;
  const prior = (data.previousVisits as { id: string; visitDate: string; weightKg: number | null; observations: StoredObservation[] }[])
    .filter((visit) => visit.id !== id && visit.visitDate <= (record.visitDate ?? ""));
  const mutation = useMutation();
  const [followUp, setFollowUp] = useState(false);
  const [confirmation, setConfirmation] = useState<{ message: string; taskId?: string } | null>(null);
  const [attemptedNote, setAttemptedNote] = useState("");
  const [blockedVersion, setBlockedVersion] = useState<number>();
  const active = data.concerns.filter((concern) => concern.supersededAt === null && concern.recordVersion === record.version);
  const currentOpen = active.filter((concern) => concern.status === "open");
  const olderConcerns = data.concerns.filter((concern) => !currentOpen.includes(concern));
  const evidence = record.evidence;
  const firstTurn = evidence?.transcripts[0];
  const conflict = mutation.error?.status === 409 && record.version === blockedVersion;
  const sending = mutation.busy || refreshing || Boolean(conflict);
  const values = kind === "home_visit"
    ? [{ label: "Weight", value: record.weightKg == null ? "—" : `${record.weightKg} kg` }]
    : [
      { label: "Attendance", value: showValue(record.attendance) },
      { label: "Hot meals", value: showValue(record.hotMeals) },
      { label: "Take-home ration packets", value: showValue(record.thrDistributed) },
    ];

  function save(action: ReviewAction, feedback?: string, concernIds?: string[], followUp?: FollowUp) {
    setAttemptedNote(feedback ?? "");
    setConfirmation(null);
    setBlockedVersion(record.version);
    void mutation.run(() => api<{ followUpTaskId: string | null }>("/api/sup/reviews", { method: "POST", json: {
      recordId: id, recordType: kind, recordVersion: record.version, action, feedback, concernIds, followUp,
    } }), (result) => {
      const messages: Record<ReviewAction, string> = {
        reviewed: "Review saved", feedback: "Feedback sent", clarification_requested: "Clarification requested",
        follow_up_assigned: "Follow-up task assigned", closed: "Concern closed",
      };
      setConfirmation({ message: messages[action], taskId: result.followUpTaskId ?? undefined });
      setFollowUp(false);
      reload();
    });
  }

  return (
    <>
      {confirmation && <Notice tone="success" title={confirmation.message} onDismiss={() => setConfirmation(null)}>
        {confirmation.taskId && <Link className="text-neel underline" href="/s/tasks">View tasks</Link>}
      </Notice>}
      {mutation.error && <Notice tone="danger" title={mutation.error.message}
        action={mutation.error.status === 409 ? <Button size="md" variant="secondary" onClick={() => { setBlockedVersion(undefined); reload(); }}>Reload record</Button> : undefined}>
        {attemptedNote && <p className="whitespace-pre-wrap break-words">Your draft message: {attemptedNote}</p>}
      </Notice>}
      <RecordDetail lang="en" title={beneficiary ? `${beneficiary.name} · ${beneficiary.displayId}` : kind === "daily_record" ? "Daily record" : "Home visit"}
        subtitle={`${data.worker?.name ?? "Worker"} · ${centreLabel(centres, record.centreId)} · Version ${record.version}`}
        date={record.visitDate ?? record.recordDate ?? ""} review={record.reviewStatus} values={values}
        observations={showObservations(record.observations ?? [])} transcript={firstTurn?.text}
        fields={firstTurn && evidence ? evidenceFields(evidence, firstTurn.text) : undefined}
        concerns={currentOpen.map((concern) => ({
          id: concern.id, label: concernLabel(concern), source: concern.kind === "worker_reported" ? "Worker reported" : "Automatic operational check", status: concern.status,
        }))}
        versions={versionsOf(data)}
        feedback={data.reviews.filter((review) => review.feedback).map((review) => ({ from: review.supervisorName, text: review.feedback!, at: review.createdAt }))}
        sending={sending}
        onMarkReviewed={() => save("reviewed", undefined, currentOpen.map((concern) => concern.id))}
        onSendFeedback={(text) => save("feedback", text)}
        onRequestClarification={(text) => save("clarification_requested", text)}
        onAssignFollowUp={sending ? undefined : () => setFollowUp(true)}
        onCloseConcern={sending ? undefined : (concernId) => save("closed", undefined, [concernId])}
      />
      {(record.notes || (evidence && evidence.transcripts.length > 1) || prior.length > 0) && <section className={`${panel} grid gap-3`}>
        <h2 className="font-semibold">Supporting evidence</h2>
        {record.notes && <p className="whitespace-pre-wrap break-words">{record.notes}</p>}
        {evidence?.transcripts.slice(1).map((turn, index) => (
          <details className="rounded-sm border border-line p-3" key={`${turn.at}/${index}`}>
            <summary className="cursor-pointer font-semibold">Transcript turn {index + 2} · {humanize(turn.method)}</summary>
            <EvidenceTranscript transcript={turn.text} fields={evidenceFields(evidence, turn.text)} size="md" />
          </details>
        ))}
        {prior.length > 0 && <div><h3 className="font-semibold">Previous observations</h3>
          <ul className="divide-y divide-line text-sm">{prior.map((visit) => <li className="py-2" key={visit.id}>
            <Link href={recordLink("home_visit", visit.id)} className="text-neel underline">{visit.visitDate}</Link>
            {visit.weightKg != null && ` · ${visit.weightKg} kg`}
            {visit.observations.length > 0 && ` · ${showObservations(visit.observations).join(", ")}`}
          </li>)}</ul>
        </div>}
      </section>}
      {olderConcerns.length > 0 && <section className={panel}>
        <h2 className="font-semibold">Concern history</h2>
        <ul className="divide-y divide-line">{olderConcerns.map((concern) => <li className="flex flex-wrap items-center gap-2 py-2 text-sm" key={concern.id}>
          <span className="flex-1">{concernLabel(concern)} · Version {concern.recordVersion}</span>
          <Badge tone="neutral">{concern.supersededAt ? "Superseded" : humanize(concern.status)}</Badge>
          {active.includes(concern) && concern.status === "reviewed" &&
            <Button size="md" variant="secondary" disabled={sending} onClick={() => save("closed", undefined, [concern.id])}>Close concern</Button>}
        </li>)}</ul>
      </section>}
      {data.reviews.length > 0 && <section className={panel}>
        <h2 className="font-semibold">Review activity</h2>
        <ul className="divide-y divide-line">{data.reviews.map((review) => <li key={review.id} className="py-2 text-sm">
          <strong>{humanize(review.action)}</strong> · {review.supervisorName} · Version {review.recordVersion} · {todayIST(new Date(review.createdAt))}
          {review.followUpTaskId && <p><Link href="/s/tasks" className="text-neel underline">View tasks</Link></p>}
        </li>)}</ul>
      </section>}
      {followUp && <FollowUpDialog busy={sending} error={mutation.error} onClose={() => setFollowUp(false)} onSave={(draft) => save("follow_up_assigned", undefined, undefined, draft)} />}
    </>
  );
}

function FollowUpDialog({ busy, error, onClose, onSave }: {
  busy: boolean; error: ReturnType<typeof useMutation>["error"]; onClose: () => void; onSave: (draft: FollowUp) => void;
}) {
  const [dueDate, setDue] = useState(todayIST);
  const [priority, setPriority] = useState<Priority>("soon");
  const [instructions, setInstructions] = useState("");
  return <Dialog open title="Assign follow-up" description="The task goes to the currently assigned worker or to the worker who recorded this entry."
    onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
    <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); if (!busy) onSave({ dueDate, priority, instructions: instructions.trim() }); }}>
      <label className="grid gap-1 text-sm font-semibold">Due date <Input required type="date" value={dueDate} onChange={(event) => setDue(event.target.value)} /></label>
      <SelectField label="Priority" value={priority} onChange={(event) => setPriority(event.target.value as Priority)}>
        <option value="routine">Routine</option><option value="soon">Soon</option><option value="urgent">Urgent</option>
      </SelectField>
      <label className="grid gap-1 text-sm font-semibold">Instructions <Textarea maxLength={500} value={instructions} onChange={(event) => setInstructions(event.target.value)} /></label>
      <MutationMessage error={error} />
      <Button type="submit" loading={busy}>Assign follow-up</Button>
    </form>
  </Dialog>;
}

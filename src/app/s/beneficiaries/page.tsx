"use client";

import { Suspense, useDeferredValue, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/client/api";
import { todayIST } from "@/lib/dates";
import { Badge, Button, Dialog, EmptyState, Notice, Textarea } from "@/components/ui";
import { centreLabel, concernLabel, endpoint, humanize, recordLink, useMutation, useResource, type Beneficiary, type BeneficiaryHistory, type Worker } from "../_lib";
import { CentrePicker, DataState, filters, Loading, MutationMessage, panel, SelectField } from "../_ui";
import { useScope } from "../_workspace";
import { fmtDate } from "@/components/labels";

export default function BeneficiariesPage() {
  return <Suspense fallback={<Loading />}><Beneficiaries /></Suspense>;
}

function Beneficiaries() {
  const query = useSearchParams();
  const { centres } = useScope();
  const [centreId, setCentre] = useState(query.get("centreId") ?? "");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [selected, setSelected] = useState<Beneficiary | null>(null);
  const q = useDeferredValue(search.trim());
  const roster = useResource<Beneficiary[]>(endpoint("/api/sup/beneficiaries", { centre: centreId, q, category }));

  return (
    <div className="grid gap-4">
      <div className={filters}>
        <CentrePicker centres={centres} value={centreId} onChange={setCentre} />
        <label className="grid gap-1 text-sm font-semibold">Search by name or ID
          <input type="search" maxLength={80} className="min-h-11 rounded-sm border-2 border-line-strong bg-surface px-3" value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
        <SelectField label="Category" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="">All categories</option><option value="child">Child</option><option value="pregnant">Pregnant</option><option value="lactating">Lactating</option>
        </SelectField>
      </div>
      <DataState resource={roster}>{(data) => data.length === 0 ? <EmptyState title="No beneficiaries match these filters" /> :
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {data.map((item) => (
            <li key={item.id} className={panel}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="font-semibold">{item.name}</h2>
                <Badge tone="info">{item.displayId}</Badge>
              </div>
              <p className="text-sm text-ink-soft">{humanize(item.category)} · {centreLabel(centres, item.centreId)}</p>
              <p className="my-3 text-sm">{item.workerName ?? "Unassigned"} · {item.openTasks} open tasks</p>
              <Button size="md" variant="secondary" onClick={() => setSelected(item)}>Manage {item.displayId}</Button>
            </li>
          ))}
        </ul>
      }</DataState>
      {selected && <BeneficiaryDetails key={selected.id} beneficiary={selected} onClose={() => setSelected(null)} onAssign={roster.reload} />}
    </div>
  );
}

function BeneficiaryDetails({ beneficiary, onClose, onAssign }: { beneficiary: Beneficiary; onClose: () => void; onAssign: () => void }) {
  const { centres } = useScope();
  const history = useResource<BeneficiaryHistory>(`/api/beneficiaries/${encodeURIComponent(beneficiary.id)}`);
  const workers = useResource<Worker[]>(endpoint("/api/sup/workers", { centre: beneficiary.centreId }));
  const [workerId, setWorker] = useState("");
  const [reason, setReason] = useState("");
  const [saved, setSaved] = useState(false);
  const mutation = useMutation();

  return (
    <Dialog open title={beneficiary.name} description={`${beneficiary.displayId} · ${centreLabel(centres, beneficiary.centreId)}`} width="lg"
      onOpenChange={(open) => { if (!open && !mutation.busy) onClose(); }}>
      <DataState resource={history}>{(data) => {
        const current = data.assignments.find((assignment) => assignment.endedAt === null);
        return (
          <div className="grid gap-5">
            <p className="text-sm">{humanize(data.beneficiary.category)}{data.beneficiary.guardianName && ` · Guardian ${data.beneficiary.guardianName}`}</p>
            <div className="rounded-md bg-neel-wash p-4">
              <h3 className="font-semibold">{current ? "Reassign beneficiary" : "Assign beneficiary"}</h3>
              <p className="mb-3 text-sm text-ink-soft">{current ? `Assigned to ${current.workerName}. Open tasks move with the assignment.` : "No worker is currently assigned."}</p>
              <DataState resource={workers}>{(rows) => {
                const eligible = rows.filter((worker) => worker.active && worker.id !== current?.workerId);
                return eligible.length === 0 ? <p className="text-sm">No other active workers at this centre.</p> :
                  <form className="grid gap-3" onSubmit={(event) => {
                    event.preventDefault();
                    if (!eligible.some((worker) => worker.id === workerId)) return;
                    setSaved(false);
                    void mutation.run(
                      () => api("/api/sup/assignments", { method: "POST", json: { beneficiaryId: beneficiary.id, workerId, reason: reason.trim() || undefined } }),
                      () => { setSaved(true); setWorker(""); setReason(""); history.reload(); onAssign(); }
                    );
                  }}>
                    <SelectField label="Worker at this centre" required disabled={mutation.busy} value={workerId} onChange={(event) => setWorker(event.target.value)}>
                      <option value="">Choose a worker</option>
                      {eligible.map((worker) => <option key={worker.id} value={worker.id}>{worker.name} · {worker.openTasks} open, {worker.overdue} overdue</option>)}
                    </SelectField>
                    <label className="grid gap-1 text-sm font-semibold">Assignment reason <Textarea maxLength={300} rows={2} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
                    <div><Button type="submit" loading={mutation.busy} disabled={!workerId}>{current ? "Reassign worker" : "Assign worker"}</Button></div>
                  </form>;
              }}</DataState>
              <MutationMessage error={mutation.error} />
              {saved && <Notice tone="success" title="Assignment saved" className="mt-3" />}
            </div>
            <Button variant="secondary" size="md" className="justify-self-start" asChild><Link href={endpoint("/s/tasks", { centreId: beneficiary.centreId, beneficiaryId: beneficiary.id, create: "1" })}>Assign a visit</Link></Button>
            <History title="Assignment history" empty="No assignments yet.">{data.assignments.map((item) => (
              <li key={item.id} className="py-2"><strong>{item.workerName}</strong> · {todayIST(new Date(item.startedAt))} to {item.endedAt ? todayIST(new Date(item.endedAt)) : "present"}{item.reason && <p className="text-ink-soft">{item.reason}</p>}</li>
            ))}</History>
            <History title="Visit history" empty="No home visits recorded.">{data.visits.map((visit) => (
              <li key={visit.id} className="py-2">
                <Link className="font-semibold text-neel underline" href={recordLink("home_visit", visit.id)}>{visit.visitDate}</Link>
                {visit.weightKg != null && ` · ${visit.weightKg} kg`}{visit.observations.length > 0 && ` · ${visit.observations.filter((item) => !item.negated).map((item) => humanize(item.code)).join(", ")}`}
                {visit.notes && <p>{visit.notes}</p>}
              </li>
            ))}</History>
            <History title="Task history" empty="No tasks assigned.">{data.tasks.map((task) => (
              <li key={task.id} className="py-2">{humanize(task.type)} · {humanize(task.status)} · Due {fmtDate("en", task.dueDate)}
                {task.completedRecordId && task.completedRecordType && <p><Link className="text-neel underline" href={recordLink(task.completedRecordType, task.completedRecordId)}>Open completed record</Link></p>}
              </li>
            ))}</History>
            <History title="Recorded concerns" empty="No current concerns.">{data.concerns.map((concern) => (
              <li key={concern.id} className="py-2"><Link className="text-neel underline" href={recordLink(concern.recordType, concern.recordId)}>{concernLabel(concern)}</Link> · {humanize(concern.status)}</li>
            ))}</History>
          </div>
        );
      }}</DataState>
    </Dialog>
  );
}

function History({ title, empty, children }: { title: string; empty: string; children: React.ReactNode[] }) {
  return <section><h3 className="font-semibold">{title}</h3>{children.length ?
    <ul className="divide-y divide-line text-sm">{children}</ul> : <p className="text-sm text-muted">{empty}</p>}</section>;
}

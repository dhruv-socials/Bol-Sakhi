"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/client/api";
import { Avatar, Badge, Button, Dialog, EmptyState, Notice } from "@/components/ui";
import { centreLabel, endpoint, humanize, recordLink, useMutation, useResource, type Worker, type Task } from "../_lib";
import { CentrePicker, DataState, filters, Loading, MutationMessage, panel, SelectField } from "../_ui";
import { useScope } from "../_workspace";
import { fmtDate } from "@/components/labels";

export default function WorkersPage() {
  return <Suspense fallback={<Loading />}><Workers /></Suspense>;
}

function Workers() {
  const query = useSearchParams();
  const { centres, reloadCentres } = useScope();
  const [centreId, setCentre] = useState(query.get("centreId") ?? "");
  const [search, setSearch] = useState("");
  const [active, setActive] = useState("");
  const [selected, setSelected] = useState(query.get("workerId") ?? "");
  const [success, setSuccess] = useState("");
  const workers = useResource<Worker[]>(endpoint("/api/sup/workers", { centre: centreId }));
  return (
    <div className="grid gap-4">
      <div className={filters}>
        <CentrePicker centres={centres} value={centreId} onChange={(id) => { setCentre(id); setSelected(""); }} />
        <label className="grid gap-1 text-sm font-semibold">Search workers
          <input className="min-h-11 rounded-sm border-2 border-line-strong bg-surface px-3" value={search} onChange={(event) => setSearch(event.target.value)} type="search" />
        </label>
        <SelectField label="Account status" value={active} onChange={(event) => setActive(event.target.value)}>
          <option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option>
        </SelectField>
      </div>
      {success && <Notice tone="success" title={success} onDismiss={() => setSuccess("")} />}
      <DataState resource={workers}>{(data) => {
        const shown = data.filter((worker) =>
          `${worker.name} ${worker.email}`.toLowerCase().includes(search.trim().toLowerCase()) &&
          (!active || worker.active === (active === "active"))
        );
        const worker = data.find((item) => `${item.id}/${item.centreId}` === selected || item.id === selected);
        return (
          <>
            {shown.length === 0 ? <EmptyState title="No workers match these filters" /> :
              <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {shown.map((item) => (
                  <li key={`${item.id}/${item.centreId}`} className={panel}>
                    <div className="flex items-start gap-3">
                      <Avatar name={item.name} />
                      <div className="min-w-0 flex-1">
                        <h2 className="font-semibold">{item.name}</h2>
                        <p className="text-sm text-ink-soft">{centreLabel(centres, item.centreId)}</p>
                      </div>
                      <Badge tone={item.active ? "success" : "neutral"}>{item.active ? "Active" : "Inactive"}</Badge>
                    </div>
                    <p className="my-3 text-sm text-ink-soft">{item.assignedBeneficiaries} beneficiaries · {item.openTasks} open · {item.overdue} overdue · {item.completed} completed</p>
                    <Button size="md" variant="secondary" onClick={() => setSelected(`${item.id}/${item.centreId}`)}>Manage {item.name}</Button>
                  </li>
                ))}
              </ul>}
            {worker && <WorkerDetails key={`${worker.id}/${worker.centreId}`} worker={worker} onClose={() => setSelected("")}
              onChange={(message) => { setSuccess(message); workers.reload(); reloadCentres(); }} />}
          </>
        );
      }}</DataState>
    </div>
  );
}

function WorkerDetails({ worker, onClose, onChange }: { worker: Worker; onClose: () => void; onChange: (message: string) => void }) {
  const { centres } = useScope();
  const [confirm, setConfirm] = useState(false);
  const [active, setActive] = useState(worker.active);
  const mutation = useMutation();
  const tasks = useResource<Task[]>(endpoint("/api/sup/tasks", { centre: worker.centreId }));
  const next = active ? "Deactivate account" : "Activate account";
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !mutation.busy) onClose(); }} title={worker.name} description={centreLabel(centres, worker.centreId)} width="lg">
      <div className="grid gap-4">
        <p className="break-words text-sm">{worker.email} · {active ? "Active" : "Inactive"}</p>
        {confirm ? <div className="grid gap-2">
          <p>{active ? "This worker will lose access to Bol Sakhi." : "This worker will regain access to Bol Sakhi."}</p>
          <div className="flex flex-wrap gap-2">
            <Button loading={mutation.busy} onClick={() => void mutation.run(
              () => api(`/api/sup/workers/${encodeURIComponent(worker.id)}`, { method: "PATCH", json: { active: !active } }),
              () => { setActive(!active); setConfirm(false); onChange(active ? "Worker deactivated" : "Worker activated"); }
            )}>{next}</Button>
            <Button variant="secondary" disabled={mutation.busy} onClick={() => setConfirm(false)}>Go back</Button>
          </div>
        </div> : <div><Button variant="secondary" onClick={() => setConfirm(true)}>{next}</Button></div>}
        <MutationMessage error={mutation.error} />
        <h3 className="font-semibold">Assignment and completion history</h3>
        <DataState resource={tasks}>{(rows) => {
          const assigned = rows.filter((task) => task.assigneeId === worker.id);
          return assigned.length ? <ul className="divide-y divide-line">{assigned.map((task) => (
            <li key={task.id} className="py-2 text-sm">
              <p className="font-semibold">{humanize(task.type)}{task.beneficiaryName && ` · ${task.beneficiaryName}`}</p>
              <p>{humanize(task.status)} · Due {fmtDate("en", task.dueDate)}{task.completedAt && ` · Completed ${task.completedAt.slice(0, 10)}`}</p>
              {task.completedRecordId && task.completedRecordType && <Link className="text-neel underline" href={recordLink(task.completedRecordType, task.completedRecordId)}>Open completed record</Link>}
            </li>
          ))}</ul> : <p className="text-sm text-muted">No tasks assigned at this centre.</p>;
        }}</DataState>
      </div>
    </Dialog>
  );
}

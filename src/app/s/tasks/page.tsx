"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/client/api";
import { todayIST } from "@/lib/dates";
import { Badge, Button, Dialog, EmptyState, Input, Notice, Textarea } from "@/components/ui";
import type { Priority, TaskStatus, TaskType } from "@/components/types";
import { centreLabel, endpoint, humanize, recordLink, useMutation, useResource, type Beneficiary, type Task, type Worker } from "../_lib";
import { CentrePicker, DataState, filters, Loading, MutationMessage, panel, SelectField } from "../_ui";
import { useScope } from "../_workspace";
import { isOpenTask } from "@/lib/domain/tasks";
import { fmtDate } from "@/components/labels";

const types: TaskType[] = ["home_visit", "follow_up", "verification", "record_clarification", "daily_record"];
const statuses: TaskStatus[] = ["assigned", "in_progress", "completed", "reviewed", "reopened", "cancelled"];

export default function TasksPage() {
  return <Suspense fallback={<Loading />}><Tasks /></Suspense>;
}

function Tasks() {
  const query = useSearchParams();
  const { centres } = useScope();
  const [centreId, setCentre] = useState(query.get("centreId") ?? "");
  const [status, setStatus] = useState("");
  const [create, setCreate] = useState(query.get("create") === "1");
  const [success, setSuccess] = useState("");
  const [cancel, setCancel] = useState<Task | null>(null);
  const tasks = useResource<Task[]>(endpoint("/api/sup/tasks", { centre: centreId, status }), 20_000);
  const saved = (message: string) => { setSuccess(message); tasks.reload(); };

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className={filters}>
          <CentrePicker centres={centres} value={centreId} onChange={setCentre} />
          <SelectField label="Task status" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">All statuses</option>{statuses.map((item) => <option key={item} value={item}>{humanize(item)}</option>)}
          </SelectField>
        </div>
        <Button disabled={!centres.length} onClick={() => setCreate(true)}>Create task</Button>
      </div>
      {success && <Notice tone="success" title={success} onDismiss={() => setSuccess("")} />}
      <DataState resource={tasks}>{(data) => data.length === 0 ? <EmptyState title="No tasks match these filters" body="Try another centre, or choose All statuses." /> :
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {data.map((task) => (
            <li key={task.id} className={panel}>
              <div className="flex flex-wrap justify-between gap-2">
                <h2 className="font-semibold">{humanize(task.type)}</h2>
                <Badge tone={task.status === "reviewed" || task.status === "completed" ? "success" : "neutral"}>{humanize(task.status)}</Badge>
              </div>
              {task.beneficiaryName && <p className="mt-0.5">{task.beneficiaryName} · <span className="whitespace-nowrap">{task.beneficiaryDisplayId}</span></p>}
              <p className="break-words text-sm text-ink-soft">{task.assigneeName} · {centreLabel(centres, task.centreId)}</p>
              <p className="mt-2 text-sm">Due {fmtDate("en", task.dueDate, { day: "numeric", month: "short", year: "numeric" })} · {humanize(task.priority)}{isOpenTask(task.status) && task.dueDate < todayIST() && <strong className="text-danger"> · Overdue</strong>}</p>
              {task.instructions && <p className="mt-2 whitespace-pre-wrap break-words text-sm">{task.instructions}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {isOpenTask(task.status) && <Button size="md" variant="link" className="px-0 decoration-1 text-ink-soft hover:text-danger" onClick={() => setCancel(task)}>Cancel task</Button>}
                {task.completedRecordId && task.completedRecordType && <Link className="inline-flex min-h-6 items-center text-sm font-semibold text-neel underline" href={recordLink(task.completedRecordType, task.completedRecordId)}>Open completed record</Link>}
              </div>
            </li>
          ))}
        </ul>
      }</DataState>
      {create && <CreateTask initialCentre={centreId} initialBeneficiary={query.get("beneficiaryId") ?? ""}
        onClose={() => setCreate(false)} onSave={() => { setCreate(false); saved("Task created"); }} />}
      {cancel && <CancelTask task={cancel} onClose={() => setCancel(null)}
        onSave={() => { setCancel(null); saved("Task cancelled"); }} />}
    </div>
  );
}

function CreateTask({ initialCentre, initialBeneficiary, onClose, onSave }: {
  initialCentre: string; initialBeneficiary: string; onClose: () => void; onSave: () => void;
}) {
  const { centres } = useScope();
  const [centreId, setCentre] = useState(initialCentre || centres[0]?.id || "");
  const [type, setType] = useState<TaskType>("home_visit");
  const [beneficiaryId, setBeneficiary] = useState(initialBeneficiary);
  const [workerId, setWorker] = useState("");
  const [dueDate, setDue] = useState(todayIST);
  const [priority, setPriority] = useState<Priority>("routine");
  const [instructions, setInstructions] = useState("");
  const [search, setSearch] = useState("");
  const [reassign, setReassign] = useState(false);
  const mutation = useMutation();
  const workers = useResource<Worker[]>(centreId ? endpoint("/api/sup/workers", { centre: centreId }) : null);
  const beneficiaries = useResource<Beneficiary[]>(centreId && type !== "daily_record" ? endpoint("/api/sup/beneficiaries", { centre: centreId }) : null);
  const candidates = workers.data?.filter((worker) => worker.active) ?? [];
  const beneficiary = beneficiaries.data?.find((item) => item.id === beneficiaryId);
  const assigneeId = workerId || beneficiary?.workerId || (candidates.length === 1 ? candidates[0].id : "");
  const requiresBeneficiary = type === "home_visit" || type === "follow_up" || type === "verification";
  const changesAssignment = Boolean(beneficiary?.workerId && assigneeId && beneficiary.workerId !== assigneeId);
  const canCreate = candidates.some((worker) => worker.id === assigneeId)
    && (!requiresBeneficiary || Boolean(beneficiary)) && (!beneficiaryId || type === "daily_record" || Boolean(beneficiary))
    && Boolean(dueDate) && (!changesAssignment || reassign);

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !mutation.busy) onClose(); }} title="Create task" description="Assign work to an active worker at the selected centre.">
      <form className="grid gap-3" onSubmit={(event) => {
        event.preventDefault();
        if (!canCreate) return;
        void mutation.run(() => api("/api/sup/tasks", { method: "POST", json: {
          centreId, type, beneficiaryId: beneficiary?.id ?? null, assigneeId, dueDate, priority, instructions: instructions.trim() || null,
          assignBeneficiary: changesAssignment && reassign,
        } }), onSave);
      }}>
        <SelectField label="Centre" required value={centreId} onChange={(event) => {
          setCentre(event.target.value); setBeneficiary(""); setWorker(""); setReassign(false); setSearch("");
        }}>
          <option value="">Choose a centre</option>{centres.map((centre) => <option key={centre.id} value={centre.id}>{centre.code} · {centre.name}</option>)}
        </SelectField>
        <SelectField label="Task type" value={type} onChange={(event) => {
          const next = event.target.value as TaskType;
          setType(next);
          if (next === "daily_record") { setBeneficiary(""); setReassign(false); }
        }}>
          {types.map((item) => <option key={item} value={item}>{humanize(item)}</option>)}
        </SelectField>
        {type !== "daily_record" && <DataState resource={beneficiaries}>{(data) => {
          const needle = search.trim().toLowerCase();
          const shown = needle
            ? data.filter((item) => item.id === beneficiaryId || [item.name, item.displayId, item.guardianName ?? ""].some((text) => text.toLowerCase().includes(needle)))
            : data;
          return <div className="grid gap-2">
            {data.length > 8 && <label className="grid gap-1 text-sm font-semibold">Find beneficiary
              <Input type="search" value={search} placeholder="Name or ID" onChange={(event) => setSearch(event.target.value)} />
            </label>}
            <SelectField label="Beneficiary" value={beneficiaryId} required={requiresBeneficiary} onChange={(event) => {
              setBeneficiary(event.target.value); setWorker(""); setReassign(false);
            }}>
              <option value="">{requiresBeneficiary ? (shown.length ? `Choose a beneficiary (${shown.length})` : "No match") : "No beneficiary"}</option>
              {shown.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.displayId} · {humanize(item.category)}{item.workerName ? ` · ${item.workerName}` : ""}</option>)}
            </SelectField>
          </div>;
        }}</DataState>}
        <DataState resource={workers}>{() =>
          <SelectField label="Assigned worker" value={candidates.some((worker) => worker.id === assigneeId) ? assigneeId : ""} required
            onChange={(event) => { setWorker(event.target.value); setReassign(false); }}>
            <option value="">{candidates.length ? "Choose a worker" : "No active workers"}</option>
            {candidates.map((worker) => <option key={worker.id} value={worker.id}>{worker.name} · {worker.openTasks} open</option>)}
          </SelectField>
        }</DataState>
        {beneficiary && !beneficiary.workerId && <p className="text-sm">Creating this task will also assign the beneficiary to the chosen worker.</p>}
        {changesAssignment && <label className="flex items-start gap-2 rounded-sm bg-warning-wash p-3 text-sm">
          <input type="checkbox" className="mt-1 size-4" checked={reassign} onChange={(event) => setReassign(event.target.checked)} />
          Reassign beneficiary from {beneficiary?.workerName ?? "the current worker"} and move their open tasks.
        </label>}
        <div className="grid grid-cols-2 gap-3">
          <label className="grid gap-1 text-sm font-semibold">Due date <Input type="date" required value={dueDate} onChange={(event) => setDue(event.target.value)} /></label>
          <SelectField label="Priority" value={priority} onChange={(event) => setPriority(event.target.value as Priority)}>
            <option value="routine">Routine</option><option value="soon">Soon</option><option value="urgent">Urgent</option>
          </SelectField>
        </div>
        <label className="grid gap-1 text-sm font-semibold">Instructions <Textarea value={instructions} maxLength={500} onChange={(event) => setInstructions(event.target.value)} /></label>
        <MutationMessage error={mutation.error} />
        <Button type="submit" disabled={!canCreate} loading={mutation.busy}>Assign task</Button>
      </form>
    </Dialog>
  );
}

function CancelTask({ task, onClose, onSave }: { task: Task; onClose: () => void; onSave: () => void }) {
  const mutation = useMutation();
  return (
    <Dialog open title="Cancel task" description={`${humanize(task.type)} assigned to ${task.assigneeName}, due ${fmtDate("en", task.dueDate, { day: "numeric", month: "short", year: "numeric" })}.`}
      onOpenChange={(open) => { if (!open && !mutation.busy) onClose(); }}
      footer={<><Button variant="secondary" disabled={mutation.busy} onClick={onClose}>Keep task</Button>
        <Button variant="danger" loading={mutation.busy} onClick={() => void mutation.run(
          () => api(`/api/sup/tasks/${encodeURIComponent(task.id)}`, { method: "PATCH", json: { status: "cancelled" } }), onSave
        )}>Cancel task</Button></>}>
      <MutationMessage error={mutation.error} />
    </Dialog>
  );
}

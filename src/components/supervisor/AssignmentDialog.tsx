"use client";

import * as React from "react";
import { Send } from "lucide-react";
import type { Lang } from "@/lib/domain/types";
import { t } from "@/lib/i18n";
import { cn } from "@/components/ui/cn";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { Segmented } from "@/components/ui/segmented";
import { Notice } from "@/components/ui/feedback";
import { categoryKey, priority as priorityMeta, taskTypeKey } from "@/components/labels";
import type { BeneficiaryView, Priority, TaskType } from "@/components/types";

export interface AssignableWorker {
  id: string;
  name: string;
  centreName: string;
  openTasks: number;
  overdue: number;
}

export interface AssignmentDraft {
  beneficiaryId: string;
  workerId: string;
  type: TaskType;
  dueDate: string;
  priority: Priority;
  instructions: string;
}

export interface AssignmentDialogProps {
  lang: Lang;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  beneficiaries: Pick<BeneficiaryView, "id" | "name" | "displayId" | "category">[];
  workers: AssignableWorker[];
  /** Prefilled values, for example the beneficiary and suggested worker from a review. */
  initial?: Partial<AssignmentDraft>;
  /** ISO today; due date defaults to it. */
  today: string;
  submitting?: boolean;
  /** Field errors from the server, by draft key. */
  errors?: Partial<Record<keyof AssignmentDraft, string>>;
  /** Form-level error (network, permission). */
  formError?: string;
  onSubmit: (draft: AssignmentDraft) => void;
}

/** Pick the beneficiary, then the worker (with their current load), then the due date, priority and instructions. */
export function AssignmentDialog({
  lang,
  open,
  onOpenChange,
  beneficiaries,
  workers,
  initial,
  today,
  submitting,
  errors = {},
  formError,
  onSubmit,
}: AssignmentDialogProps) {
  const [d, setD] = React.useState<AssignmentDraft>(() => ({
    beneficiaryId: "",
    workerId: "",
    type: "home_visit",
    dueDate: today,
    priority: "routine",
    instructions: "",
    ...initial,
  }));
  const [local, setLocal] = React.useState<Partial<Record<keyof AssignmentDraft, string>>>({});
  const set = <K extends keyof AssignmentDraft>(k: K, v: AssignmentDraft[K]) => {
    setD((x) => ({ ...x, [k]: v }));
    setLocal((e) => ({ ...e, [k]: undefined }));
  };
  const err = { ...errors, ...Object.fromEntries(Object.entries(local).filter(([, v]) => v)) };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const missing: typeof local = {};
    if (!d.beneficiaryId) missing.beneficiaryId = "Choose who the visit is for.";
    if (!d.workerId) missing.workerId = "Choose a worker.";
    if (!d.dueDate) missing.dueDate = "Choose a due date.";
    else if (d.dueDate < today) missing.dueDate = "Due date can't be in the past.";
    setLocal(missing);
    if (Object.keys(missing).length === 0) onSubmit(d);
  }

  const types: TaskType[] = ["home_visit", "follow_up", "verification", "record_clarification"];

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t(lang, "supervisor.assignVisit")}
      description="The worker sees this in their task list the next time their phone syncs."
      width="lg"
      footer={
        <>
          <Button variant="ghost" size="md" onClick={() => onOpenChange(false)} type="button">
            {t(lang, "common.cancel")}
          </Button>
          <Button size="md" type="submit" form="assign-form" loading={submitting} icon={<Send aria-hidden className="size-4" />}>
            {t(lang, "supervisor.assignVisit")}
          </Button>
        </>
      }
    >
      <form id="assign-form" noValidate onSubmit={submit} className="flex flex-col gap-4 pt-2">
        {formError && <Notice tone="danger" title={formError} />}
        <Field label={t(lang, "beneficiaries.title")} error={err.beneficiaryId} required>
          {({ id, describedBy, invalid }) => (
            <Select
              id={id}
              aria-describedby={describedBy}
              invalid={invalid}
              size="md"
              value={d.beneficiaryId || undefined}
              onValueChange={(v) => set("beneficiaryId", v)}
              placeholder="Choose beneficiary"
              options={beneficiaries.map((b) => ({ value: b.id, label: b.name, detail: `${b.displayId}, ${t(lang, categoryKey[b.category])}` }))}
            />
          )}
        </Field>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold">
            {t(lang, "supervisor.workers")} <span className="text-xs font-normal text-muted">Required</span>
          </legend>
          <div role="radiogroup" aria-label={t(lang, "supervisor.workers")} className="grid gap-2 sm:grid-cols-2">
            {workers.map((w) => {
              const on = d.workerId === w.id;
              return (
                <label
                  key={w.id}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-sm border-2 px-3 py-2.5 has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-focus",
                    on ? "border-neel bg-neel-wash" : "border-line hover:border-line-strong",
                  )}
                >
                  <input type="radio" name="worker" value={w.id} checked={on} onChange={() => set("workerId", w.id)} className="sr-only" />
                  <span className="flex flex-1 min-w-0 flex-col">
                    <span className="font-semibold">{w.name}</span>
                    <span className="truncate text-xs text-muted">{w.centreName}</span>
                  </span>
                  <span className="flex flex-col items-end text-right">
                    <span className="num text-xl leading-none">{w.openTasks}</span>
                    <span className="text-xs text-muted">open</span>
                    {w.overdue > 0 && <span className="text-xs font-semibold text-danger">{w.overdue} overdue</span>}
                  </span>
                </label>
              );
            })}
          </div>
          {err.workerId && (
            <p role="alert" className="text-sm text-danger">
              {err.workerId}
            </p>
          )}
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Task" >
            {({ id }) => (
              <Select
                id={id}
                size="md"
                value={d.type}
                onValueChange={(v) => set("type", v as TaskType)}
                options={types.map((x) => ({ value: x, label: t(lang, taskTypeKey[x]) }))}
              />
            )}
          </Field>
          <Field label="Due date" error={err.dueDate} required>
            {({ id, describedBy, invalid }) => (
              <Input id={id} type="date" inputSize="md" min={today} value={d.dueDate} aria-describedby={describedBy} aria-invalid={invalid} onChange={(e) => set("dueDate", e.target.value)} />
            )}
          </Field>
        </div>

        <div className="flex flex-col gap-2">
          <span id="prio-l" className="text-sm font-semibold">
            Priority
          </span>
          <Segmented
            label="Priority"
            size="md"
            value={d.priority}
            onChange={(v) => set("priority", v)}
            options={(["routine", "soon", "urgent"] as Priority[]).map((p) => ({ value: p, label: t(lang, priorityMeta[p].key) }))}
            className="self-start"
          />
        </div>

        <Field label="Instructions" hint="Plain words. The worker can have this read aloud.">
          {({ id, describedBy }) => (
            <Textarea id={id} aria-describedby={describedBy} value={d.instructions} onChange={(e) => set("instructions", e.target.value)} placeholder="For example, weigh the baby and check if THR was received." />
          )}
        </Field>
      </form>
    </Dialog>
  );
}

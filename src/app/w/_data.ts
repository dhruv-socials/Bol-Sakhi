import type { ObservationCode } from "@/lib/domain/types";
import type { BeneficiaryView, TaskView, VisitEntry } from "@/components/types";
import { ApiError } from "@/lib/client/api";
import type { WorkerBootstrap } from "@/server/services/worker";
import { t } from "@/lib/i18n";

export type WorkerData = WorkerBootstrap;
export type WorkerTask = WorkerData["tasks"][number];
export type WorkerVisit = WorkerData["visits"][number];
export type WorkerBeneficiary = WorkerData["beneficiaries"][number];

export function taskOpen(task: { status: TaskView["status"] }) {
  return task.status === "assigned" || task.status === "in_progress" || task.status === "reopened";
}

export function toTaskView(task: WorkerTask, data: WorkerData): TaskView {
  const b = data.beneficiaries.find((candidate) => candidate.id === task.beneficiaryId);
  return {
    ...task,
    beneficiaryName: b?.name,
    beneficiaryDisplayId: b?.displayId,
    beneficiaryCategory: b?.category,
    instructions: task.instructions ?? undefined,
    assignedByName: task.createdByName,
  };
}

export function toBeneficiaryView(b: WorkerBeneficiary, data: WorkerData): BeneficiaryView {
  const followUp = data.tasks.some((task) => task.beneficiaryId === b.id && task.type === "follow_up" && taskOpen(task));
  return {
    ...b,
    guardianName: b.guardianName ?? undefined,
    lastVisit: b.lastVisit?.date,
    flag: followUp ? t(data.me.lang, "tasks.typeFollowUp") : undefined,
  };
}

/** Every observation code; a Record so a new code in the domain type fails to compile here. */
const OBSERVATION_SET: Record<ObservationCode, true> = {
  fever: true, cough: true, diarrhoea: true, vomiting: true, not_eating: true, swelling: true,
  weakness: true, rash: true, missed_checkup: true, missed_thr: true, other_concern: true,
};
export const OBSERVATION_CODES = Object.keys(OBSERVATION_SET) as ObservationCode[];

export function isObservationCode(code: string): code is ObservationCode {
  return Object.prototype.hasOwnProperty.call(OBSERVATION_SET, code);
}

export function toVisitView(visit: WorkerVisit): VisitEntry {
  return {
    id: visit.id,
    visitDate: visit.visitDate,
    weightKg: visit.weightKg ?? undefined,
    observations: visit.observations.filter((o) => !o.negated).map((o) => o.code).filter(isObservationCode),
    notes: visit.notes ?? undefined,
  };
}

export function talkHref(kind: "daily" | "visit" | "registration", options: { taskId?: string; beneficiaryId?: string } = {}) {
  const query = new URLSearchParams({ kind });
  if (options.taskId) query.set("taskId", options.taskId);
  if (options.beneficiaryId) query.set("beneficiaryId", options.beneficiaryId);
  return "/w/talk?" + query;
}

export function recordHref(kind: string, id: string) {
  if (kind !== "daily_record" && kind !== "home_visit") return "/w/records";
  return "/w/records/" + kind + "/" + encodeURIComponent(id);
}

export function taskHref(id: string) {
  return "/w/tasks/" + encodeURIComponent(id);
}

export function isDenied(error: ApiError | null) {
  return !!error && [401, 403, 404].includes(error.status);
}

/** Beneficiaries with an open home visit or follow-up due today or earlier, most overdue first. */
export function dueVisitNames(data: WorkerData, limit = 5): string[] {
  const today = data.summary.today;
  const names: string[] = [];
  for (const task of [...data.tasks].sort((a, b) => a.dueDate.localeCompare(b.dueDate))) {
    if (!taskOpen(task) || (task.type !== "home_visit" && task.type !== "follow_up") || task.dueDate > today) continue;
    const name = data.beneficiaries.find((b) => b.id === task.beneficiaryId)?.name;
    if (name && !names.includes(name)) names.push(name);
    if (names.length >= limit) break;
  }
  return names;
}

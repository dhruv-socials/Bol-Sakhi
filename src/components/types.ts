/**
 * View models for presentational components. Page code maps API and database
 * rows to these; components never fetch. Dates are ISO strings; components format
 * them for display.
 */
import type { BeneficiaryCategory, Lang, ObservationCode } from "@/lib/domain/types";

export type TaskType = "home_visit" | "follow_up" | "verification" | "record_clarification" | "daily_record";
export type TaskStatus = "assigned" | "in_progress" | "completed" | "reviewed" | "reopened" | "cancelled";
export type Priority = "routine" | "soon" | "urgent";
export type ReviewStatus = "pending" | "reviewed" | "clarification_requested" | "changed_after_review";
export type ConcernKind = "worker_reported" | "weight_decrease" | "missing_follow_up" | "inconsistent_record";

/** Local sync state of one record/op on this phone. */
export type SyncState = "synced" | "pending" | "syncing" | "failed" | "needs_attention";

export interface TaskView {
  id: string;
  type: TaskType;
  status: TaskStatus;
  priority: Priority;
  /** ISO date. */
  dueDate?: string;
  beneficiaryName?: string;
  beneficiaryDisplayId?: string;
  beneficiaryCategory?: string;
  instructions?: string;
  assignedByName?: string;
}

export interface BeneficiaryView {
  id: string;
  displayId: string;
  name: string;
  category: BeneficiaryCategory;
  ageMonths?: number;
  guardianName?: string;
  /** ISO date of last visit. */
  lastVisit?: string;
  /** Short operational flag, for example "Follow-up due". Not a diagnosis. */
  flag?: string;
}

export interface VisitEntry {
  id: string;
  visitDate: string;
  weightKg?: number;
  /** Observation codes the worker reported (negated ones excluded). */
  observations?: ObservationCode[];
  notes?: string;
  workerName?: string;
  sync?: SyncState;
}

export interface RecordView {
  id: string;
  kind: "daily_record" | "home_visit";
  /** For example "Daily record" or the beneficiary name. */
  title: string;
  /** For example "Attendance 28 · Meals 26 · THR 12". The caller formats it. */
  summary: string;
  date: string;
  version: number;
  sync: SyncState;
  review: ReviewStatus;
  /** Latest supervisor feedback. */
  feedback?: { from: string; text: string; at: string };
}

export interface FeedbackView {
  from: string;
  text: string;
  at: string;
}

export interface WorkerIdentity {
  name: string;
  centreName: string;
  centreCode?: string;
  lang: Lang;
}

export interface SyncSummary {
  online: boolean;
  pending: number;
  failed: number;
  syncing: boolean;
  /** epoch ms */
  lastSyncAt?: number;
}

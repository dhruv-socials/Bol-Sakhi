/** Task lifecycle facts shared by the server services and the supervisor UI. */

/** A task in one of these states still needs the worker. */
export const OPEN_TASK_STATUSES = ["assigned", "in_progress", "reopened"] as const;

/** Task types a home visit (rather than the daily record) completes. */
export const VISIT_TASK_TYPES = ["home_visit", "follow_up", "verification"] as const;

export function isOpenTask(status: string): boolean {
  return (OPEN_TASK_STATUSES as readonly string[]).includes(status);
}

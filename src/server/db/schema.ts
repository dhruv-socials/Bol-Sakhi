import { relations, sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// Better Auth core tables (plural names, configured with usePlural: true)
// ---------------------------------------------------------------------------

export const roleEnum = pgEnum("role", ["worker", "supervisor", "admin"]);
export const langEnum = pgEnum("lang", ["en", "hi", "ta", "te"]);

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  role: roleEnum("role").default("worker").notNull(),
  preferredLang: langEnum("preferred_lang").default("hi").notNull(),
  active: boolean("active").default(true).notNull(),
  phone: text("phone"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => new Date())
      .notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const accounts = pgTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [index("accounts_user_idx").on(t.userId)],
);

export const verifications = pgTable(
  "verifications",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [index("verifications_identifier_idx").on(t.identifier)],
);

// ---------------------------------------------------------------------------
// Organisation: blocks, centres and memberships
// ---------------------------------------------------------------------------

export const blocks = pgTable("blocks", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  district: text("district").notNull(),
  state: text("state").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const centres = pgTable(
  "centres",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull().unique(), // e.g. AWC-12
    name: text("name").notNull(),
    village: text("village").notNull(),
    blockId: text("block_id")
      .notNull()
      .references(() => blocks.id),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("centres_block_idx").on(t.blockId)],
);

/** A worker belongs to a centre and a supervisor oversees centres. One row per user and centre. */
export const memberships = pgTable(
  "memberships",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    centreId: text("centre_id")
      .notNull()
      .references(() => centres.id),
    role: roleEnum("role").notNull(),
    active: boolean("active").default(true).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("memberships_user_centre_uq").on(t.userId, t.centreId),
    index("memberships_centre_idx").on(t.centreId),
  ],
);

// ---------------------------------------------------------------------------
// Beneficiaries and assignments
// ---------------------------------------------------------------------------

export const beneficiaryCategoryEnum = pgEnum("beneficiary_category", [
  "child",
  "pregnant",
  "lactating",
]);

export const beneficiaries = pgTable(
  "beneficiaries",
  {
    id: text("id").primaryKey(),
    displayId: text("display_id").notNull().unique(), // BS-AWC12-0042
    centreId: text("centre_id")
      .notNull()
      .references(() => centres.id),
    name: text("name").notNull(),
    aliases: jsonb("aliases").$type<string[]>().default([]).notNull(),
    category: beneficiaryCategoryEnum("category").notNull(),
    dateOfBirth: date("date_of_birth"), // children
    expectedDeliveryDate: date("expected_delivery_date"), // pregnant
    guardianName: text("guardian_name"),
    sex: text("sex").$type<"female" | "male">(),
    active: boolean("active").default(true).notNull(),
    createdBy: text("created_by").references(() => users.id),
    clientOpId: text("client_op_id").unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [index("beneficiaries_centre_idx").on(t.centreId)],
);

/** Assignment history: the active row has endedAt = null. */
export const beneficiaryAssignments = pgTable(
  "beneficiary_assignments",
  {
    id: text("id").primaryKey(),
    beneficiaryId: text("beneficiary_id")
      .notNull()
      .references(() => beneficiaries.id),
    workerId: text("worker_id")
      .notNull()
      .references(() => users.id),
    assignedBy: text("assigned_by")
      .notNull()
      .references(() => users.id),
    reason: text("reason"),
    startedAt: timestamp("started_at").defaultNow().notNull(),
    endedAt: timestamp("ended_at"),
  },
  (t) => [
    index("assign_beneficiary_idx").on(t.beneficiaryId),
    index("assign_worker_idx").on(t.workerId),
    // at most one active assignment per beneficiary
    uniqueIndex("assign_active_uq")
      .on(t.beneficiaryId)
      .where(sql`${t.endedAt} is null`),
  ],
);

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

export const taskTypeEnum = pgEnum("task_type", [
  "home_visit",
  "follow_up",
  "verification",
  "record_clarification",
  "daily_record",
]);
export const taskStatusEnum = pgEnum("task_status", [
  "assigned",
  "in_progress",
  "completed",
  "reviewed",
  "reopened",
  "cancelled",
]);
export const priorityEnum = pgEnum("priority", ["routine", "soon", "urgent"]);

export const tasks = pgTable(
  "tasks",
  {
    id: text("id").primaryKey(),
    centreId: text("centre_id")
      .notNull()
      .references(() => centres.id),
    type: taskTypeEnum("type").notNull(),
    status: taskStatusEnum("status").default("assigned").notNull(),
    priority: priorityEnum("priority").default("routine").notNull(),
    assigneeId: text("assignee_id")
      .notNull()
      .references(() => users.id),
    createdBy: text("created_by")
      .notNull()
      .references(() => users.id),
    beneficiaryId: text("beneficiary_id").references(() => beneficiaries.id),
    dueDate: date("due_date").notNull(),
    instructions: text("instructions"),
    /** Links the record that completed the task. */
    completedRecordType: text("completed_record_type"), // 'home_visit' | 'daily_record'
    completedRecordId: text("completed_record_id"),
    completedAt: timestamp("completed_at"),
    parentReviewId: text("parent_review_id"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [
    index("tasks_assignee_idx").on(t.assigneeId, t.status),
    index("tasks_centre_idx").on(t.centreId, t.dueDate),
  ],
);

// ---------------------------------------------------------------------------
// Records (current state) and their immutable version history
// ---------------------------------------------------------------------------

export const reviewStatusEnum = pgEnum("review_status", [
  "pending",
  "reviewed",
  "clarification_requested",
  "changed_after_review",
]);

export const dailyRecords = pgTable(
  "daily_records",
  {
    id: text("id").primaryKey(),
    centreId: text("centre_id")
      .notNull()
      .references(() => centres.id),
    workerId: text("worker_id")
      .notNull()
      .references(() => users.id),
    recordDate: date("record_date").notNull(),
    attendance: integer("attendance").notNull(),
    hotMeals: integer("hot_meals").notNull(),
    thrDistributed: integer("thr_distributed"),
    version: integer("version").default(1).notNull(),
    reviewStatus: reviewStatusEnum("review_status").default("pending").notNull(),
    /** Original transcript and evidence spans. Never raw audio. */
    evidence: jsonb("evidence").$type<RecordEvidence>(),
    clientOpId: text("client_op_id").notNull().unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [
    // one daily record per centre per date (duplicate detection)
    uniqueIndex("daily_centre_date_uq").on(t.centreId, t.recordDate),
    index("daily_worker_idx").on(t.workerId),
  ],
);

export const homeVisits = pgTable(
  "home_visits",
  {
    id: text("id").primaryKey(),
    centreId: text("centre_id")
      .notNull()
      .references(() => centres.id),
    workerId: text("worker_id")
      .notNull()
      .references(() => users.id),
    beneficiaryId: text("beneficiary_id")
      .notNull()
      .references(() => beneficiaries.id),
    taskId: text("task_id").references(() => tasks.id),
    visitDate: date("visit_date").notNull(),
    weightKg: numeric("weight_kg", { precision: 5, scale: 2, mode: "number" }),
    observations: jsonb("observations").$type<StoredObservation[]>().default([]).notNull(),
    notes: text("notes"),
    version: integer("version").default(1).notNull(),
    reviewStatus: reviewStatusEnum("review_status").default("pending").notNull(),
    evidence: jsonb("evidence").$type<RecordEvidence>(),
    clientOpId: text("client_op_id").notNull().unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [
    index("visits_beneficiary_idx").on(t.beneficiaryId, t.visitDate),
    index("visits_worker_idx").on(t.workerId),
    index("visits_centre_idx").on(t.centreId),
  ],
);

export const recordVersions = pgTable(
  "record_versions",
  {
    id: text("id").primaryKey(),
    recordType: text("record_type").notNull(), // 'daily_record' | 'home_visit'
    recordId: text("record_id").notNull(),
    version: integer("version").notNull(),
    data: jsonb("data").$type<Record<string, unknown>>().notNull(),
    changedBy: text("changed_by")
      .notNull()
      .references(() => users.id),
    reason: text("reason"),
    clientOpId: text("client_op_id").unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("versions_record_version_uq").on(t.recordType, t.recordId, t.version)],
);

// ---------------------------------------------------------------------------
// Concerns, reviews, audit, sync
// ---------------------------------------------------------------------------

export const concernKindEnum = pgEnum("concern_kind", [
  "worker_reported",
  "weight_decrease",
  "missing_follow_up",
  "inconsistent_record",
]);
export const concernStatusEnum = pgEnum("concern_status", ["open", "reviewed", "closed"]);

export const concernFlags = pgTable(
  "concern_flags",
  {
    id: text("id").primaryKey(),
    centreId: text("centre_id")
      .notNull()
      .references(() => centres.id),
    beneficiaryId: text("beneficiary_id").references(() => beneficiaries.id),
    recordType: text("record_type").notNull(),
    recordId: text("record_id").notNull(),
    recordVersion: integer("record_version").notNull(),
    kind: concernKindEnum("kind").notNull(),
    /** Observation codes and numbers that triggered the flag. Never a diagnosis. */
    detail: jsonb("detail").$type<Record<string, unknown>>().notNull(),
    status: concernStatusEnum("status").default("open").notNull(),
    /** Set when a correction made the flag no longer apply. */
    supersededAt: timestamp("superseded_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("concerns_centre_idx").on(t.centreId, t.status),
    index("concerns_record_idx").on(t.recordType, t.recordId),
  ],
);

export const reviewActionEnum = pgEnum("review_action", [
  "reviewed",
  "feedback",
  "clarification_requested",
  "follow_up_assigned",
  "closed",
]);

export const reviews = pgTable(
  "reviews",
  {
    id: text("id").primaryKey(),
    recordType: text("record_type").notNull(),
    recordId: text("record_id").notNull(),
    recordVersion: integer("record_version").notNull(),
    concernId: text("concern_id").references(() => concernFlags.id),
    supervisorId: text("supervisor_id")
      .notNull()
      .references(() => users.id),
    workerId: text("worker_id")
      .notNull()
      .references(() => users.id),
    action: reviewActionEnum("action").notNull(),
    feedback: text("feedback"),
    followUpTaskId: text("follow_up_task_id"),
    seenByWorkerAt: timestamp("seen_by_worker_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("reviews_record_idx").on(t.recordType, t.recordId),
    index("reviews_worker_idx").on(t.workerId),
  ],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: text("id").primaryKey(),
    actorId: text("actor_id").references(() => users.id),
    action: text("action").notNull(), // e.g. 'daily_record.create'
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    centreId: text("centre_id"),
    meta: jsonb("meta").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("audit_entity_idx").on(t.entityType, t.entityId)],
);

/** Idempotency ledger for client operations (offline sync). */
export const syncOps = pgTable("sync_ops", {
  clientOpId: text("client_op_id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  opType: text("op_type").notNull(),
  status: text("status").notNull(), // 'applied' | 'conflict' | 'rejected'
  result: jsonb("result").$type<Record<string, unknown>>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** Opt-in, non-sensitive interaction preferences (mirrors Lighthouse Memory when enabled). */
export const userPreferences = pgTable("user_preferences", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  responseLang: langEnum("response_lang"),
  quietMode: boolean("quiet_mode").default(false).notNull(),
  noisyMode: boolean("noisy_mode").default(false).notNull(),
  handsFree: boolean("hands_free").default(true).notNull(),
  memoryOptIn: boolean("memory_opt_in").default(false).notNull(),
  /** Failure-simulation flags for demos. Only a supervisor or admin of this user's centre can set them. */
  simFlags: jsonb("sim_flags").$type<Record<string, boolean>>(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

/** Persisted provider telemetry for diagnostics (no transcripts, no secrets). */
export const providerEvents = pgTable(
  "provider_events",
  {
    id: text("id").primaryKey(),
    provider: text("provider").notNull(),
    layer: text("layer").notNull(),
    ok: boolean("ok").notNull(),
    errorKind: text("error_kind"),
    latencyMs: integer("latency_ms").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("provider_events_idx").on(t.provider, t.createdAt)],
);

// ---------------------------------------------------------------------------
// JSON types
// ---------------------------------------------------------------------------

export interface StoredObservation {
  code: string;
  negated: boolean;
  evidence?: { start: number; end: number; text: string };
}

export interface RecordEvidence {
  transcripts: { text: string; at: string; method: string }[];
  fields: Record<string, { value: unknown; method: string; spans: { start: number; end: number; text: string }[] }>;
}

// Relations (used by db.query)
export const beneficiariesRelations = relations(beneficiaries, ({ one, many }) => ({
  centre: one(centres, { fields: [beneficiaries.centreId], references: [centres.id] }),
  assignments: many(beneficiaryAssignments),
  visits: many(homeVisits),
}));
export const assignmentsRelations = relations(beneficiaryAssignments, ({ one }) => ({
  beneficiary: one(beneficiaries, {
    fields: [beneficiaryAssignments.beneficiaryId],
    references: [beneficiaries.id],
  }),
  worker: one(users, { fields: [beneficiaryAssignments.workerId], references: [users.id] }),
}));
export const homeVisitsRelations = relations(homeVisits, ({ one }) => ({
  beneficiary: one(beneficiaries, {
    fields: [homeVisits.beneficiaryId],
    references: [beneficiaries.id],
  }),
  worker: one(users, { fields: [homeVisits.workerId], references: [users.id] }),
}));
export const tasksRelations = relations(tasks, ({ one }) => ({
  beneficiary: one(beneficiaries, { fields: [tasks.beneficiaryId], references: [beneficiaries.id] }),
  assignee: one(users, { fields: [tasks.assigneeId], references: [users.id] }),
}));

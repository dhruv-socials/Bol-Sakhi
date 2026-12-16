/**
 * Client operation contract. It is the only write path for worker data.
 * Online saves and offline-queued saves use the same envelope, so every write is idempotent by clientOpId.
 */
import { z } from "zod";

export const isoDate = z.iso.date().refine((date) => !date.startsWith("0000-"), "Expected a year after 0000");
const entityId = z.string().min(1).max(128);
const count = z.number().int().min(0).max(10000);
const span = z.object({ start: z.number().int().nonnegative(), end: z.number().int().nonnegative(), text: z.string().max(2000) })
  .refine(({ start, end }) => end >= start, "Evidence ends before it starts");

export const evidenceSchema = z
  .object({
    transcripts: z.array(z.object({ text: z.string().max(2000), at: z.string(), method: z.string() })).max(20),
    fields: z.record(
      z.string(),
      z.object({
        value: z.unknown(),
        method: z.string(),
        spans: z.array(z.object({ start: z.number().int(), end: z.number().int(), text: z.string().max(400) })).max(10),
      }),
    ),
  })
  .optional();

export const observationSchema = z.object({
  code: z.enum([
    "fever", "cough", "diarrhoea", "vomiting", "not_eating", "swelling", "weakness", "rash",
    "missed_checkup", "missed_thr", "other_concern",
  ]),
  negated: z.boolean(),
  evidence: span.optional(),
});

export const dailyRecordPayload = z.object({
  date: isoDate,
  attendance: count,
  hotMeals: count,
  thrDistributed: count.optional().nullable(),
  taskId: entityId.optional(),
  evidence: evidenceSchema,
});

export const homeVisitPayload = z.object({
  beneficiaryId: entityId,
  visitDate: isoDate,
  weightKg: z.number().min(0.5).max(200).optional().nullable(),
  observations: z.array(observationSchema).max(20).default([]),
  notes: z.string().max(1000).optional().nullable(),
  taskId: entityId.optional(),
  evidence: evidenceSchema,
});

export const beneficiaryPayload = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(80),
  category: z.enum(["child", "pregnant", "lactating"]),
  dateOfBirth: isoDate.optional().nullable(),
  expectedDeliveryDate: isoDate.optional().nullable(),
  guardianName: z.string().trim().max(80).optional().nullable(),
  sex: z.enum(["female", "male"]).optional().nullable(),
  aliases: z.array(z.string().max(80)).max(5).optional(),
});

export const correctionPayload = z.object({
  recordType: z.enum(["daily_record", "home_visit"]),
  recordId: entityId,
  baseVersion: z.number().int().min(1),
  changes: z
    .object({
      date: isoDate.optional(),
      attendance: count.optional(),
      hotMeals: count.optional(),
      thrDistributed: count.optional().nullable(),
      visitDate: isoDate.optional(),
      weightKg: z.number().min(0.5).max(200).optional().nullable(),
      observations: z.array(observationSchema).max(20).optional(),
      notes: z.string().max(1000).optional().nullable(),
      beneficiaryId: entityId.optional(),
    })
    .strict()
    .refine((c) => Object.values(c).some((value) => value !== undefined), "No changes"),
  reason: z.string().max(300).optional(),
  /** A record-clarification task this correction answers; completed with it. */
  taskId: entityId.optional(),
  evidence: evidenceSchema,
}).refine(({ recordType, changes }) => {
  const fields = recordType === "daily_record"
    ? ["date", "attendance", "hotMeals", "thrDistributed"]
    : ["visitDate", "weightKg", "observations", "notes", "beneficiaryId"];
  return Object.keys(changes).every((field) => fields.includes(field));
}, { path: ["changes"], message: "Changes must match the record type" });

export const taskStatusPayload = z.object({
  taskId: entityId,
  status: z.enum(["in_progress"]),
});

export const feedbackSeenPayload = z.object({ reviewIds: z.array(entityId).max(100) });

export const opSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("daily_record.create"), payload: dailyRecordPayload }),
  z.object({ type: z.literal("home_visit.create"), payload: homeVisitPayload }),
  z.object({ type: z.literal("beneficiary.create"), payload: beneficiaryPayload }),
  z.object({ type: z.literal("record.correct"), payload: correctionPayload }),
  z.object({ type: z.literal("task.status"), payload: taskStatusPayload }),
  z.object({ type: z.literal("feedback.seen"), payload: feedbackSeenPayload }),
]);

export const opEnvelopeSchema = z.intersection(
  z.object({ clientOpId: z.string().uuid(), createdAt: z.string().optional() }),
  opSchema,
);

export const opsRequestSchema = z.object({ ops: z.array(opEnvelopeSchema).min(1).max(50) });

export type ClientOp = z.infer<typeof opEnvelopeSchema>;
export type OpType = ClientOp["type"];

export type OpStatus = "applied" | "duplicate" | "conflict" | "rejected";
export interface OpResult {
  clientOpId: string;
  status: OpStatus;
  entityId?: string;
  version?: number;
  error?: { code: string; message: string; details?: unknown };
}

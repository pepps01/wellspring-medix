import { index, integer, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { PrescriptionDto } from "../interfaces/prescription.interface.js";
import { createdAt, updatedAt } from "./common.js";
import { users } from "./user.model.js";

// ─── Tables (modules C2 / D2: prescriptions & review queue) ───────────────

export const prescriptionStatusEnum = pgEnum("prescription_status", [
  "requested",
  "reviewing",
  "approved",
  "rejected",
  "dispensed",
  "delivered",
  "cancelled",
]);
export type PrescriptionStatus = (typeof prescriptionStatusEnum.enumValues)[number];

export const fulfilmentEnum = pgEnum("fulfilment", ["delivery", "pickup"]);

export const prescriptions = pgTable(
  "prescriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reference: text("reference").notNull().unique(),
    patientId: uuid("patient_id")
      .notNull()
      .references(() => users.id),
    status: prescriptionStatusEnum("status").notNull().default("requested"),
    fulfilment: fulfilmentEnum("fulfilment").notNull(),
    patientName: text("patient_name").notNull(),
    contactPhone: text("contact_phone").notNull(),
    notes: text("notes"),
    consentAt: timestamp("consent_at", { withTimezone: true }).notNull(),
    fileKey: text("file_key").notNull(),
    fileMime: text("file_mime").notNull(),
    fileSize: integer("file_size").notNull(),
    fileSha256: text("file_sha256").notNull(),
    reviewedById: uuid("reviewed_by_id").references(() => users.id),
    reviewNote: text("review_note"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("prescriptions_patient_idx").on(t.patientId), index("prescriptions_status_idx").on(t.status)],
);
export type Prescription = typeof prescriptions.$inferSelect;

// ─── Workflow rules ────────────────────────────────────────────────────────

/** Statuses a patient still considers "in progress". */
export const OPEN_STATUSES: PrescriptionStatus[] = ["requested", "reviewing", "approved", "dispensed"];

/** Allowed staff transitions via the status endpoint (approve/reject go through review). */
export const STATUS_TRANSITIONS: Partial<Record<PrescriptionStatus, PrescriptionStatus[]>> = {
  requested: ["reviewing", "cancelled"],
  reviewing: ["cancelled"],
  approved: ["dispensed", "cancelled"],
  dispensed: ["delivered"],
};

/** Index into the patient-facing tracker: Requested · Reviewing · Ready · Delivered. */
const TRACKER_STEP: Record<PrescriptionStatus, number | null> = {
  requested: 0,
  reviewing: 1,
  approved: 2,
  dispensed: 2,
  delivered: 3,
  rejected: null,
  cancelled: null,
};

export function toPrescriptionDto(p: Prescription): PrescriptionDto {
  return {
    id: p.id,
    reference: p.reference,
    status: p.status,
    trackerStep: TRACKER_STEP[p.status],
    fulfilment: p.fulfilment,
    patientName: p.patientName,
    contactPhone: p.contactPhone,
    notes: p.notes,
    file: { mime: p.fileMime, size: p.fileSize },
    reviewNote: p.reviewNote,
    reviewedAt: p.reviewedAt?.toISOString() ?? null,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

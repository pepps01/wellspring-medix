import { sql } from "drizzle-orm";
import { index, integer, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { createdAt, updatedAt } from "./common.js";
import { users } from "./user.model.js";

// ─── Tables (modules C4 / D5: telemedicine) ───────────────────────────────

export const consultTypeEnum = pgEnum("consult_type", ["pharmacist", "doctor", "chronic"]);
export type ConsultType = (typeof consultTypeEnum.enumValues)[number];

export const consultSlots = pgTable(
  "consult_slots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    providerId: uuid("provider_id")
      .notNull()
      .references(() => users.id),
    type: consultTypeEnum("type").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    durationMin: integer("duration_min").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("consult_slots_start_idx").on(t.type, t.startsAt),
    uniqueIndex("consult_slots_provider_start_uq").on(t.providerId, t.startsAt),
  ],
);

export const bookingStatusEnum = pgEnum("booking_status", ["booked", "cancelled", "completed"]);

export const consultBookings = pgTable(
  "consult_bookings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slotId: uuid("slot_id")
      .notNull()
      .references(() => consultSlots.id),
    patientId: uuid("patient_id")
      .notNull()
      .references(() => users.id),
    status: bookingStatusEnum("status").notNull().default("booked"),
    reason: text("reason"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // At most one live booking per slot: the database itself prevents double-booking.
    uniqueIndex("consult_bookings_live_slot_uq").on(t.slotId).where(sql`${t.status} = 'booked'`),
    index("consult_bookings_patient_idx").on(t.patientId),
  ],
);

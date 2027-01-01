import { eq } from "drizzle-orm";
import { boolean, index, integer, pgEnum, pgTable, text, timestamp, uuid, type AnyPgColumn } from "drizzle-orm/pg-core";
import type { Executor } from "../config/database.js";
import type { Contact } from "../interfaces/contact.interface.js";
import type { PublicUser } from "../interfaces/user.interface.js";
import { friendlyCode } from "../utils/crypto.js";
import { isUniqueViolation } from "../utils/errors.js";
import { createdAt, updatedAt } from "./common.js";

// ─── Tables (module A1: identity & access) ────────────────────────────────

export const roleEnum = pgEnum("role", ["patient", "pharmacist", "provider", "driver", "admin"]);
export type Role = (typeof roleEnum.enumValues)[number];

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  phone: text("phone").unique(),
  email: text("email").unique(),
  /** scrypt hash for staff password sign-in. Null for patients, who sign in with codes. */
  passwordHash: text("password_hash"),
  /** Customers get campaign emails only after they opt in (consent). */
  marketingOptIn: boolean("marketing_opt_in").notNull().default(false),
  marketingOptInAt: timestamp("marketing_opt_in_at", { withTimezone: true }),
  firstName: text("first_name"),
  lastName: text("last_name"),
  role: roleEnum("role").notNull().default("patient"),
  referralCode: text("referral_code").notNull().unique(),
  referredById: uuid("referred_by_id").references((): AnyPgColumn => users.id),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});
export type User = typeof users.$inferSelect;

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** SHA-256 of the bearer token; the raw token is never stored. */
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const otpCodes = pgTable(
  "otp_codes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Normalised phone (E.164) or lower-cased email. */
    identifier: text("identifier").notNull(),
    codeHash: text("code_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("otp_identifier_idx").on(t.identifier, t.createdAt)],
);

// ─── Data access ───────────────────────────────────────────────────────────

export function toPublicUser(u: User): PublicUser {
  return {
    id: u.id,
    firstName: u.firstName,
    lastName: u.lastName,
    email: u.email,
    phone: u.phone,
    role: u.role,
    referralCode: u.referralCode,
    marketingOptIn: u.marketingOptIn,
  };
}

export async function findUserById(db: Executor, id: string) {
  const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return user ?? null;
}

export async function findUserByContact(db: Executor, contact: Contact) {
  const where = contact.kind === "email" ? eq(users.email, contact.value) : eq(users.phone, contact.value);
  const [user] = await db.select().from(users).where(where).limit(1);
  return user ?? null;
}

/** Creates a user with a unique referral code, retrying on the (rare) code collision. */
export async function createUser(
  db: Executor,
  input: { contact: Contact; role?: Role; firstName?: string; lastName?: string; referredById?: string | null },
): Promise<User> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const [user] = await db
        .insert(users)
        .values({
          email: input.contact.kind === "email" ? input.contact.value : null,
          phone: input.contact.kind === "phone" ? input.contact.value : null,
          role: input.role ?? "patient",
          firstName: input.firstName,
          lastName: input.lastName,
          referralCode: `WM-${friendlyCode(6)}`,
          referredById: input.referredById ?? null,
        })
        .returning();
      return user;
    } catch (err) {
      // Retry only a referral-code collision; a duplicate email/phone is a real conflict.
      const text = `${(err as Error).message} ${(err as { cause?: Error }).cause?.message ?? ""}`;
      if (!isUniqueViolation(err) || !text.includes("referral_code")) throw err;
    }
  }
  throw new Error("Could not allocate a unique referral code");
}

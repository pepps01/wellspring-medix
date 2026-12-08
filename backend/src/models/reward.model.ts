import { eq, sql } from "drizzle-orm";
import { index, integer, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { Executor } from "../config/database.js";
import { createdAt } from "./common.js";
import { users } from "./user.model.js";

// ─── Tables (module C6: loyalty & referrals) ──────────────────────────────

export const rewardEntries = pgTable(
  "reward_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Positive = earned, negative = redeemed. The balance is the sum. */
    points: integer("points").notNull(),
    reason: text("reason").notNull(),
    referenceId: text("reference_id"),
    createdAt: createdAt(),
  },
  (t) => [
    index("reward_entries_user_idx").on(t.userId),
    // Earning events are idempotent per (user, reason, reference).
    uniqueIndex("reward_entries_once_uq").on(t.userId, t.reason, t.referenceId),
  ],
);

// ─── Rules (D10) — kept in code until the loyalty config screen exists ────

export const POINTS = {
  prescriptionDispensed: 50,
  referralWelcome: 100,
} as const;

export const REWARD_TIERS = [
  { points: 500, reward: "Free delivery on your next order" },
  { points: 1000, reward: "10% off any wellness product" },
  { points: 2500, reward: "Free blood pressure & glucose check" },
] as const;

// ─── Data access ───────────────────────────────────────────────────────────

export async function pointsBalance(db: Executor, userId: string): Promise<number> {
  const [row] = await db
    .select({ total: sql<string | number | null>`coalesce(sum(${rewardEntries.points}), 0)` })
    .from(rewardEntries)
    .where(eq(rewardEntries.userId, userId));
  return Number(row?.total ?? 0);
}

/** Idempotent: the same (user, reason, reference) is only ever credited once. */
export async function awardPoints(
  db: Executor,
  entry: { userId: string; points: number; reason: string; referenceId: string },
) {
  await db.insert(rewardEntries).values(entry).onConflictDoNothing();
}

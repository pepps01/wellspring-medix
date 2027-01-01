import { index, integer, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { createdAt } from "./common.js";
import { users } from "./user.model.js";

/** Who a campaign goes to. Both audiences are limited to customers who opted in. */
export const campaignAudienceEnum = pgEnum("campaign_audience", ["opted_in", "lapsed_90_days"]);
export const campaignStatusEnum = pgEnum("campaign_status", ["draft", "sent"]);

export const campaigns = pgTable("campaigns", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  subject: text("subject").notNull(),
  /** Plain text. {firstName} is replaced for each customer. */
  body: text("body").notNull(),
  audience: campaignAudienceEnum("audience").notNull(),
  /** Loyalty points each customer gets when the email is delivered. */
  bonusPoints: integer("bonus_points").notNull().default(0),
  status: campaignStatusEnum("status").notNull().default("draft"),
  recipientCount: integer("recipient_count").notNull().default(0),
  sentCount: integer("sent_count").notNull().default(0),
  failedCount: integer("failed_count").notNull().default(0),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  createdById: uuid("created_by_id")
    .notNull()
    .references(() => users.id),
  createdAt: createdAt(),
});
export type Campaign = typeof campaigns.$inferSelect;

/** One row per customer per campaign, so nobody is emailed or credited twice. */
export const campaignRecipients = pgTable(
  "campaign_recipients",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    status: text("status").notNull(),
    error: text("error"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("campaign_recipients_once_uq").on(t.campaignId, t.userId), index("campaign_recipients_campaign_idx").on(t.campaignId)],
);

import { and, asc, count, desc, eq, inArray, isNotNull, ne, sql } from "drizzle-orm";
import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import type { DB } from "../config/database.js";
import type { AppContext } from "../interfaces/app-context.interface.js";
import { requireRole, requireUser } from "../middleware/auth.middleware.js";
import { audit } from "../models/audit.model.js";
import { campaignRecipients, campaigns, type Campaign } from "../models/campaign.model.js";
import { orderItems, orders } from "../models/order.model.js";
import { awardPoints, pointsBalance } from "../models/reward.model.js";
import { users } from "../models/user.model.js";
import { badRequest, conflict, notFound } from "../utils/errors.js";

const LAPSED_AFTER_MS = 90 * 24 * 60 * 60 * 1000;
const MAX_BONUS_POINTS = 5000;

/** Appended to every campaign email. Marketing emails must say who sent them and how to stop. */
const FOOTER = [
  "",
  "—",
  "Wellspring-Medix Pharmacy · 11b Brown Rd, Aguda, Surulere, Lagos 101241",
  "You're receiving this because you agreed to hear from us. You can turn this off in your account at any time.",
].join("\n");

const optInBody = z.object({ optIn: z.boolean() });
const campaignBody = z.object({
  name: z.string().trim().min(2).max(120),
  subject: z.string().trim().min(2).max(160),
  body: z.string().trim().min(10).max(5000),
  audience: z.enum(["opted_in", "lapsed_90_days"]),
  bonusPoints: z.number().int().min(0).max(MAX_BONUS_POINTS).default(0),
});
const idParams = z.object({ id: z.string().uuid() });
const customerQuery = z.object({ page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(50) });

/** Customers who opted in and have an email address, with their last order date if any. */
async function optedInCustomers(db: DB) {
  return db
    .select({ id: users.id, firstName: users.firstName, email: users.email })
    .from(users)
    .where(and(eq(users.role, "patient"), eq(users.marketingOptIn, true), isNotNull(users.email)));
}

/** The people a campaign reaches right now. Opt-in is always required. */
async function audienceFor(db: DB, audience: Campaign["audience"]) {
  const opted = await optedInCustomers(db);
  if (audience === "opted_in") return opted;
  // Lapsed: no order in the last 90 days, or never ordered. Cancelled orders don't count.
  const lastOrders = await db
    .select({ userId: orders.userId, last: sql<Date>`max(${orders.createdAt})` })
    .from(orders)
    .where(ne(orders.status, "cancelled"))
    .groupBy(orders.userId);
  const lastByUser = new Map(lastOrders.map((r) => [r.userId, new Date(r.last)]));
  const cutoff = Date.now() - LAPSED_AFTER_MS;
  return opted.filter((u) => {
    const last = lastByUser.get(u.id);
    return !last || last.getTime() < cutoff;
  });
}

const personalise = (body: string, firstName: string | null) => body.replaceAll("{firstName}", firstName ?? "there");

export function createMarketingController(ctx: AppContext) {
  return {
    /** PATCH /me/marketing — the customer agrees to (or withdraws from) offers and news. */
    async setOptIn(req: FastifyRequest) {
      const user = requireUser(req);
      const { optIn } = optInBody.parse(req.body);
      await ctx.db
        .update(users)
        .set({ marketingOptIn: optIn, marketingOptInAt: optIn ? new Date() : null })
        .where(eq(users.id, user.id));
      return { marketingOptIn: optIn };
    },

    /**
     * GET /admin/customers (admin) — every customer with what they bought last and how much
     * they've spent, so staff can see who to welcome back.
     */
    async customers(req: FastifyRequest) {
      requireRole(req, ["admin"]);
      const query = customerQuery.parse(req.query);
      const [{ total }] = await ctx.db.select({ total: count() }).from(users).where(eq(users.role, "patient"));
      const people = await ctx.db
        .select()
        .from(users)
        .where(eq(users.role, "patient"))
        .orderBy(desc(users.createdAt))
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize);
      const ids = people.map((p) => p.id);

      const summaries = ids.length
        ? await ctx.db
            .select({
              userId: orders.userId,
              orderCount: count(),
              totalSpentKobo: sql<number>`coalesce(sum(${orders.totalKobo}), 0)`,
              lastOrderAt: sql<Date>`max(${orders.createdAt})`,
            })
            .from(orders)
            .where(and(inArray(orders.userId, ids), ne(orders.status, "cancelled")))
            .groupBy(orders.userId)
        : [];
      const summaryByUser = new Map(summaries.map((s) => [s.userId, s]));

      // The most recent order for each customer, and what was in it.
      const recent = ids.length
        ? await ctx.db
            .select({ id: orders.id, userId: orders.userId })
            .from(orders)
            .where(and(inArray(orders.userId, ids), ne(orders.status, "cancelled")))
            .orderBy(desc(orders.createdAt))
        : [];
      const lastOrderByUser = new Map<string, string>();
      for (const r of recent) if (!lastOrderByUser.has(r.userId)) lastOrderByUser.set(r.userId, r.id);
      const lastIds = [...lastOrderByUser.values()];
      const lines = lastIds.length
        ? await ctx.db.select().from(orderItems).where(inArray(orderItems.orderId, lastIds)).orderBy(asc(orderItems.name))
        : [];

      const customers = await Promise.all(
        people.map(async (p) => {
          const s = summaryByUser.get(p.id);
          const lastId = lastOrderByUser.get(p.id);
          return {
            id: p.id,
            name: [p.firstName, p.lastName].filter(Boolean).join(" ") || null,
            email: p.email,
            phone: p.phone,
            marketingOptIn: p.marketingOptIn,
            joinedAt: p.createdAt.toISOString(),
            orderCount: Number(s?.orderCount ?? 0),
            totalSpentKobo: Number(s?.totalSpentKobo ?? 0),
            lastOrderAt: s?.lastOrderAt ? new Date(s.lastOrderAt).toISOString() : null,
            lastItems: lastId ? lines.filter((l) => l.orderId === lastId).map((l) => `${l.name} × ${l.quantity}`) : [],
            points: await pointsBalance(ctx.db, p.id),
          };
        }),
      );
      return { customers, pagination: { page: query.page, pageSize: query.pageSize, total: Number(total), pageCount: Math.max(1, Math.ceil(Number(total) / query.pageSize)) } };
    },

    /** GET /admin/campaigns (admin) — campaigns, with today's audience size for drafts. */
    async listCampaigns(req: FastifyRequest) {
      requireRole(req, ["admin"]);
      const rows = await ctx.db.select().from(campaigns).orderBy(desc(campaigns.createdAt)).limit(100);
      const withAudience = await Promise.all(
        rows.map(async (c) => ({
          ...c,
          audienceCount: c.status === "draft" ? (await audienceFor(ctx.db, c.audience)).length : c.recipientCount,
          createdAt: c.createdAt.toISOString(),
          sentAt: c.sentAt?.toISOString() ?? null,
        })),
      );
      return { campaigns: withAudience, mailerConnected: ctx.mailer !== null };
    },

    /** POST /admin/campaigns (admin) — saves a draft. Nothing is sent yet. */
    async createCampaign(req: FastifyRequest, reply: FastifyReply) {
      const admin = requireRole(req, ["admin"]);
      const input = campaignBody.parse(req.body);
      const [row] = await ctx.db
        .insert(campaigns)
        .values({ ...input, createdById: admin.id })
        .returning();
      await audit(ctx.db, { actorId: admin.id, action: "campaign.created", entityType: "campaign", entityId: row.id, metadata: { audience: input.audience } });
      return reply.status(201).send({ campaign: { id: row.id } });
    },

    /**
     * POST /admin/campaigns/:id/send (admin) — emails the audience and credits bonus points
     * to each customer whose email went through. A campaign can only be sent once.
     */
    async sendCampaign(req: FastifyRequest) {
      const admin = requireRole(req, ["admin"]);
      const { id } = idParams.parse(req.params);
      const mailer = ctx.mailer;
      if (!mailer) throw conflict("Email isn't connected yet. Add RESEND_API_KEY and MAIL_FROM on the server first.");

      const [campaign] = await ctx.db.select().from(campaigns).where(eq(campaigns.id, id)).limit(1);
      if (!campaign) throw notFound("Campaign");
      if (campaign.status !== "draft") throw badRequest("This campaign has already been sent.");

      // Claim the campaign before sending, so two clicks can't send it twice.
      const [claimed] = await ctx.db
        .update(campaigns)
        .set({ status: "sent", sentAt: new Date() })
        .where(and(eq(campaigns.id, id), eq(campaigns.status, "draft")))
        .returning();
      if (!claimed) throw conflict("This campaign is already being sent.");

      const recipients = await audienceFor(ctx.db, campaign.audience);
      let sent = 0;
      let failed = 0;
      for (const person of recipients) {
        try {
          await mailer.send({
            to: person.email!,
            subject: campaign.subject,
            text: `${personalise(campaign.body, person.firstName)}\n${FOOTER}`,
          });
          await ctx.db.insert(campaignRecipients).values({ campaignId: id, userId: person.id, status: "sent" }).onConflictDoNothing();
          if (campaign.bonusPoints > 0) {
            await awardPoints(ctx.db, { userId: person.id, points: campaign.bonusPoints, reason: "campaign", referenceId: id });
          }
          sent += 1;
        } catch (err) {
          failed += 1;
          await ctx.db
            .insert(campaignRecipients)
            .values({ campaignId: id, userId: person.id, status: "failed", error: (err as Error).message.slice(0, 200) })
            .onConflictDoNothing();
        }
      }

      await ctx.db
        .update(campaigns)
        .set({ recipientCount: recipients.length, sentCount: sent, failedCount: failed })
        .where(eq(campaigns.id, id));
      await audit(ctx.db, { actorId: admin.id, action: "campaign.sent", entityType: "campaign", entityId: id, metadata: { sent, failed } });
      return { sent, failed, recipients: recipients.length };
    },
  };
}

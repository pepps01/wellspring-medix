import { desc, eq } from "drizzle-orm";
import type { FastifyRequest } from "fastify";
import { z } from "zod";
import type { AppContext } from "../interfaces/app-context.interface.js";
import { requireUser } from "../middleware/auth.middleware.js";
import { audit } from "../models/audit.model.js";
import { pointsBalance, REWARD_TIERS, rewardEntries } from "../models/reward.model.js";
import { users } from "../models/user.model.js";
import { friendlyCode } from "../utils/crypto.js";
import { conflict, notFound } from "../utils/errors.js";

const redeemBody = z.object({ tierPoints: z.number().int() });

export function createRewardController(ctx: AppContext) {
  return {
    /** GET /rewards — balance, tiers, referral code and recent activity. */
    async summary(req: FastifyRequest) {
      const user = requireUser(req);
      const [me] = await ctx.db.select({ referralCode: users.referralCode }).from(users).where(eq(users.id, user.id));
      const balance = await pointsBalance(ctx.db, user.id);
      const entries = await ctx.db
        .select()
        .from(rewardEntries)
        .where(eq(rewardEntries.userId, user.id))
        .orderBy(desc(rewardEntries.createdAt))
        .limit(20);
      return {
        balance,
        referralCode: me.referralCode,
        tiers: REWARD_TIERS.map((t) => ({ ...t, unlocked: balance >= t.points })),
        entries: entries.map((e) => ({
          id: e.id,
          points: e.points,
          reason: e.reason,
          createdAt: e.createdAt.toISOString(),
        })),
      };
    },

    /** POST /rewards/redeem — spend points on a tier; returns a voucher code. */
    async redeem(req: FastifyRequest) {
      const user = requireUser(req);
      const { tierPoints } = redeemBody.parse(req.body);
      const tier = REWARD_TIERS.find((t) => t.points === tierPoints);
      if (!tier) throw notFound("Reward");

      const voucherCode = `RW-${friendlyCode(8)}`;
      const balance = await ctx.db.transaction(async (tx) => {
        // Lock the user row so two redemptions can't both spend the same points.
        await tx.select({ id: users.id }).from(users).where(eq(users.id, user.id)).for("update");
        const current = await pointsBalance(tx, user.id);
        if (current < tier.points) {
          throw conflict(`You need ${tier.points - current} more points for this reward.`);
        }
        await tx.insert(rewardEntries).values({ userId: user.id, points: -tier.points, reason: "redeemed", referenceId: voucherCode });
        await audit(tx, { actorId: user.id, action: "reward.redeemed", entityType: "reward", entityId: voucherCode, metadata: { tierPoints } });
        return current - tier.points;
      });

      // TODO(loyalty): make vouchers redeemable at checkout once orders exist.
      return { voucherCode, reward: tier.reward, balance };
    },
  };
}

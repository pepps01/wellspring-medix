import { aliasedTable, and, asc, desc, eq, gt, inArray } from "drizzle-orm";
import type { FastifyRequest } from "fastify";
import { z } from "zod";
import type { AppContext } from "../interfaces/app-context.interface.js";
import { requireUser } from "../middleware/auth.middleware.js";
import { audit } from "../models/audit.model.js";
import { consultBookings, consultSlots } from "../models/consult.model.js";
import { OPEN_STATUSES, prescriptions, toPrescriptionDto } from "../models/prescription.model.js";
import { pointsBalance } from "../models/reward.model.js";
import { findUserById, toPublicUser, users } from "../models/user.model.js";
import { badRequest, notFound } from "../utils/errors.js";

const profilePatch = z.object({
  firstName: z.string().trim().min(1).max(80).optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
});

export function createMeController(ctx: AppContext) {
  const provider = aliasedTable(users, "provider");

  return {
    /** GET /me */
    async profile(req: FastifyRequest) {
      const auth = requireUser(req);
      const user = await findUserById(ctx.db, auth.id);
      if (!user) throw notFound("User");
      return { user: toPublicUser(user) };
    },

    /** PATCH /me */
    async updateProfile(req: FastifyRequest) {
      const auth = requireUser(req);
      const patch = profilePatch.parse(req.body);
      if (Object.keys(patch).length === 0) throw badRequest("Nothing to update.");
      const [user] = await ctx.db.update(users).set(patch).where(eq(users.id, auth.id)).returning();
      await audit(ctx.db, { actorId: auth.id, action: "user.profile_updated", entityType: "user", entityId: auth.id, metadata: { fields: Object.keys(patch) } });
      return { user: toPublicUser(user) };
    },

    /** GET /me/summary — everything the patient dashboard (/account) shows. */
    async summary(req: FastifyRequest) {
      const auth = requireUser(req);
      const user = await findUserById(ctx.db, auth.id);
      if (!user) throw notFound("User");

      const [active] = await ctx.db
        .select()
        .from(prescriptions)
        .where(and(eq(prescriptions.patientId, auth.id), inArray(prescriptions.status, OPEN_STATUSES)))
        .orderBy(desc(prescriptions.createdAt))
        .limit(1);

      const [next] = await ctx.db
        .select({ bookingId: consultBookings.id, slot: consultSlots, provider })
        .from(consultBookings)
        .innerJoin(consultSlots, eq(consultSlots.id, consultBookings.slotId))
        .innerJoin(provider, eq(provider.id, consultSlots.providerId))
        .where(and(eq(consultBookings.patientId, auth.id), eq(consultBookings.status, "booked"), gt(consultSlots.startsAt, new Date())))
        .orderBy(asc(consultSlots.startsAt))
        .limit(1);

      return {
        user: toPublicUser(user),
        points: await pointsBalance(ctx.db, auth.id),
        activePrescription: active ? toPrescriptionDto(active) : null,
        nextConsult: next
          ? {
              bookingId: next.bookingId,
              type: next.slot.type,
              startsAt: next.slot.startsAt.toISOString(),
              durationMin: next.slot.durationMin,
              with: [next.provider.firstName, next.provider.lastName].filter(Boolean).join(" ") || "Pharmacist",
            }
          : null,
        // TODO(adherence): refills and today's doses (module C7).
      };
    },
  };
}

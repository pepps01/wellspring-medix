import { aliasedTable, and, asc, eq, gt, isNull, lt } from "drizzle-orm";
import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import type { AppContext } from "../interfaces/app-context.interface.js";
import type { ConsultBookingDto, ConsultSlotDto } from "../interfaces/consult.interface.js";
import { PROVIDER_ROLES, requireRole, requireUser, STAFF_ROLES } from "../middleware/auth.middleware.js";
import { audit } from "../models/audit.model.js";
import { consultBookings, consultSlots, consultTypeEnum } from "../models/consult.model.js";
import { users, type User } from "../models/user.model.js";
import { badRequest, conflict, isUniqueViolation, notFound } from "../utils/errors.js";

const DAY_MS = 24 * 60 * 60 * 1000;

const slotsQuery = z.object({
  type: z.enum(consultTypeEnum.enumValues).optional(),
  from: z.coerce.date().optional(),
  days: z.coerce.number().int().min(1).max(31).default(7),
});
const bookBody = z.object({ slotId: z.string().uuid(), reason: z.string().trim().max(500).optional() });
const idParams = z.object({ id: z.string().uuid() });
const createSlotBody = z.object({
  type: z.enum(consultTypeEnum.enumValues),
  startsAt: z.coerce.date(),
  durationMin: z.number().int().min(5).max(120),
  providerId: z.string().uuid().optional(),
});

const providerName = (u: Pick<User, "firstName" | "lastName" | "role">) =>
  [u.firstName, u.lastName].filter(Boolean).join(" ") || (u.role === "pharmacist" ? "Pharmacist" : "Doctor");

export function createConsultController(ctx: AppContext) {
  const provider = aliasedTable(users, "provider");

  const slotDto = (s: typeof consultSlots.$inferSelect, p: User): ConsultSlotDto => ({
    id: s.id,
    type: s.type,
    startsAt: s.startsAt.toISOString(),
    durationMin: s.durationMin,
    provider: { id: p.id, name: providerName(p) },
  });

  return {
    /** GET /consults/slots?type=&from=&days= — future slots with no live booking. */
    async listSlots(req: FastifyRequest) {
      const q = slotsQuery.parse(req.query);
      const now = new Date();
      const from = q.from && q.from > now ? q.from : now;
      const until = new Date(from.getTime() + q.days * DAY_MS);

      const rows = await ctx.db
        .select({ slot: consultSlots, provider })
        .from(consultSlots)
        .innerJoin(provider, eq(provider.id, consultSlots.providerId))
        .leftJoin(consultBookings, and(eq(consultBookings.slotId, consultSlots.id), eq(consultBookings.status, "booked")))
        .where(
          and(
            isNull(consultBookings.id),
            gt(consultSlots.startsAt, from),
            lt(consultSlots.startsAt, until),
            q.type ? eq(consultSlots.type, q.type) : undefined,
          ),
        )
        .orderBy(asc(consultSlots.startsAt))
        .limit(500);
      return { slots: rows.map((r) => slotDto(r.slot, r.provider)) };
    },

    /** POST /consults/bookings — reserve a slot. Losing a race returns 409. */
    async book(req: FastifyRequest, reply: FastifyReply) {
      const user = requireUser(req);
      const body = bookBody.parse(req.body);

      const [slot] = await ctx.db.select().from(consultSlots).where(eq(consultSlots.id, body.slotId)).limit(1);
      if (!slot) throw notFound("Time slot");
      if (slot.startsAt <= new Date()) throw conflict("That time has already passed. Pick another.");

      try {
        const [booking] = await ctx.db
          .insert(consultBookings)
          .values({ slotId: slot.id, patientId: user.id, reason: body.reason || null })
          .returning();
        await audit(ctx.db, { actorId: user.id, action: "consult.booked", entityType: "consult_booking", entityId: booking.id });
        // TODO(telemedicine): create the video room and send the joining link (C4).
        return reply.status(201).send({ booking: { id: booking.id, status: booking.status, slotId: slot.id } });
      } catch (err) {
        if (isUniqueViolation(err)) throw conflict("Someone just booked that time. Please pick another.");
        throw err;
      }
    },

    /** GET /consults/bookings — the caller's bookings, soonest first. */
    async listMine(req: FastifyRequest) {
      const user = requireUser(req);
      const rows = await ctx.db
        .select({ booking: consultBookings, slot: consultSlots, provider })
        .from(consultBookings)
        .innerJoin(consultSlots, eq(consultSlots.id, consultBookings.slotId))
        .innerJoin(provider, eq(provider.id, consultSlots.providerId))
        .where(eq(consultBookings.patientId, user.id))
        .orderBy(asc(consultSlots.startsAt));
      const bookings: ConsultBookingDto[] = rows.map((r) => ({
        id: r.booking.id,
        status: r.booking.status,
        reason: r.booking.reason,
        slot: slotDto(r.slot, r.provider),
        createdAt: r.booking.createdAt.toISOString(),
      }));
      return { bookings };
    },

    /** POST /consults/bookings/:id/cancel — frees the slot for others. */
    async cancelMine(req: FastifyRequest) {
      const user = requireUser(req);
      const { id } = idParams.parse(req.params);
      const [row] = await ctx.db
        .select({ booking: consultBookings, startsAt: consultSlots.startsAt })
        .from(consultBookings)
        .innerJoin(consultSlots, eq(consultSlots.id, consultBookings.slotId))
        .where(and(eq(consultBookings.id, id), eq(consultBookings.patientId, user.id)))
        .limit(1);
      if (!row) throw notFound("Booking");
      if (row.booking.status !== "booked") throw conflict("This booking is no longer active.");
      if (row.startsAt <= new Date()) throw conflict("This consult has already started.");

      await ctx.db.update(consultBookings).set({ status: "cancelled" }).where(eq(consultBookings.id, id));
      await audit(ctx.db, { actorId: user.id, action: "consult.cancelled", entityType: "consult_booking", entityId: id });
      return { booking: { id, status: "cancelled" as const } };
    },

    /** POST /admin/consult-slots — publish availability. Providers default to themselves. */
    async createSlot(req: FastifyRequest, reply: FastifyReply) {
      const actor = requireRole(req, [...new Set([...STAFF_ROLES, ...PROVIDER_ROLES])]);
      const body = createSlotBody.parse(req.body);
      if (body.startsAt <= new Date()) throw badRequest("Slots must be in the future.");
      const providerId = body.providerId ?? actor.id;
      if (providerId !== actor.id && actor.role !== "admin") throw badRequest("Only admins can add slots for someone else.");

      const [p] = await ctx.db.select().from(users).where(eq(users.id, providerId)).limit(1);
      if (!p || !PROVIDER_ROLES.includes(p.role)) throw badRequest("That user can't take consults.");

      try {
        const [slot] = await ctx.db
          .insert(consultSlots)
          .values({ providerId, type: body.type, startsAt: body.startsAt, durationMin: body.durationMin })
          .returning();
        await audit(ctx.db, { actorId: actor.id, action: "consult_slot.created", entityType: "consult_slot", entityId: slot.id });
        return reply.status(201).send({ slot: slotDto(slot, p) });
      } catch (err) {
        if (isUniqueViolation(err)) throw conflict("That provider already has a slot at this time.");
        throw err;
      }
    },
  };
}

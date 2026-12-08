import { and, desc, eq, inArray } from "drizzle-orm";
import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import type { AppContext } from "../interfaces/app-context.interface.js";
import type { AuthUser } from "../interfaces/auth.interface.js";
import { requireRole, requireUser, STAFF_ROLES } from "../middleware/auth.middleware.js";
import { audit } from "../models/audit.model.js";
import {
  prescriptions,
  prescriptionStatusEnum,
  STATUS_TRANSITIONS,
  toPrescriptionDto,
  type Prescription,
  type PrescriptionStatus,
} from "../models/prescription.model.js";
import { awardPoints, POINTS } from "../models/reward.model.js";
import { friendlyCode, sha256 } from "../utils/crypto.js";
import { badRequest, conflict, notFound } from "../utils/errors.js";
import { detectFileType } from "../utils/files.js";
import { normalisePhone } from "../utils/identity.js";

const uploadFields = z.object({
  patientName: z.string().trim().min(2, "Enter the patient's name").max(120),
  contactPhone: z
    .string()
    .trim()
    .transform((v, c) => {
      const phone = normalisePhone(v);
      if (!phone) c.addIssue({ code: "custom", message: "Enter a valid phone number" });
      return phone ?? v;
    }),
  fulfilment: z.enum(["delivery", "pickup"]),
  notes: z.string().trim().max(1000).optional(),
  consent: z.literal("true", { message: "Consent is required to process a prescription" }),
});

const idParams = z.object({ id: z.string().uuid() });
const queueQuery = z.object({ status: z.enum(prescriptionStatusEnum.enumValues).optional() });
const reviewBody = z.discriminatedUnion("decision", [
  z.object({ decision: z.literal("approve"), note: z.string().trim().max(1000).optional() }),
  z.object({ decision: z.literal("reject"), note: z.string().trim().min(3, "Tell the patient why").max(1000) }),
]);
const statusBody = z.object({ status: z.enum(prescriptionStatusEnum.enumValues) });

export function createPrescriptionController(ctx: AppContext) {
  const isStaff = (u: AuthUser) => STAFF_ROLES.includes(u.role);

  /** Owner or staff only. Others get 404 so IDs can't be probed. */
  async function loadVisible(user: AuthUser, id: string): Promise<Prescription> {
    const [row] = await ctx.db.select().from(prescriptions).where(eq(prescriptions.id, id)).limit(1);
    if (!row || (row.patientId !== user.id && !isStaff(user))) throw notFound("Prescription");
    return row;
  }

  /** Conditional update so two pharmacists can't move the same prescription at once. */
  async function transition(
    id: string,
    from: PrescriptionStatus[],
    set: Partial<typeof prescriptions.$inferInsert>,
  ): Promise<Prescription> {
    const [row] = await ctx.db
      .update(prescriptions)
      .set(set)
      .where(and(eq(prescriptions.id, id), inArray(prescriptions.status, from)))
      .returning();
    if (!row) {
      const [exists] = await ctx.db.select({ id: prescriptions.id }).from(prescriptions).where(eq(prescriptions.id, id)).limit(1);
      if (!exists) throw notFound("Prescription");
      throw conflict("This prescription has moved on since you loaded it. Refresh and try again.");
    }
    return row;
  }

  return {
    /** POST /prescriptions — multipart: one file + fields. */
    async upload(req: FastifyRequest, reply: FastifyReply) {
      const user = requireUser(req);
      if (!req.isMultipart()) throw badRequest("Send the prescription as multipart/form-data.");

      const fields: Record<string, string> = {};
      let file: Buffer | null = null;
      for await (const part of req.parts()) {
        if (part.type === "file") {
          if (file) throw badRequest("Upload one file per prescription.");
          file = await part.toBuffer(); // throws 413 past the size limit
        } else if (typeof part.value === "string") {
          fields[part.fieldname] = part.value;
        }
      }
      if (!file || file.length === 0) throw badRequest("Attach a photo or PDF of the prescription.");

      const input = uploadFields.parse(fields);
      const type = detectFileType(file);
      if (!type) throw badRequest("Upload a JPG, PNG, HEIC photo or a PDF.");

      const fileKey = await ctx.files.put("prescriptions", type.ext, file);
      const [row] = await ctx.db
        .insert(prescriptions)
        .values({
          reference: `RX-${friendlyCode(6)}`,
          patientId: user.id,
          fulfilment: input.fulfilment,
          patientName: input.patientName,
          contactPhone: input.contactPhone,
          notes: input.notes || null,
          consentAt: new Date(),
          fileKey,
          fileMime: type.mime,
          fileSize: file.length,
          fileSha256: sha256(file),
        })
        .returning();

      await audit(ctx.db, {
        actorId: user.id,
        action: "prescription.uploaded",
        entityType: "prescription",
        entityId: row.id,
        metadata: { reference: row.reference, mime: type.mime, size: file.length },
      });
      return reply.status(201).send({ prescription: toPrescriptionDto(row) });
    },

    /** GET /prescriptions — the caller's own prescriptions, newest first. */
    async listMine(req: FastifyRequest) {
      const user = requireUser(req);
      const rows = await ctx.db
        .select()
        .from(prescriptions)
        .where(eq(prescriptions.patientId, user.id))
        .orderBy(desc(prescriptions.createdAt));
      return { prescriptions: rows.map(toPrescriptionDto) };
    },

    /** GET /prescriptions/:id */
    async getOne(req: FastifyRequest) {
      const user = requireUser(req);
      const { id } = idParams.parse(req.params);
      return { prescription: toPrescriptionDto(await loadVisible(user, id)) };
    },

    /** GET /prescriptions/:id/file — the uploaded image/PDF (owner or staff). */
    async getFile(req: FastifyRequest, reply: FastifyReply) {
      const user = requireUser(req);
      const { id } = idParams.parse(req.params);
      const row = await loadVisible(user, id);
      if (row.patientId !== user.id) {
        await audit(ctx.db, { actorId: user.id, action: "prescription.file_viewed", entityType: "prescription", entityId: row.id });
      }
      const data = await ctx.files.get(row.fileKey);
      const ext = row.fileKey.split(".").pop();
      return reply
        .header("Content-Type", row.fileMime)
        .header("Content-Disposition", `inline; filename="${row.reference}.${ext}"`)
        .header("Cache-Control", "private, no-store")
        .send(data);
    },

    /** POST /prescriptions/:id/cancel — patient withdraws before review starts. */
    async cancelMine(req: FastifyRequest) {
      const user = requireUser(req);
      const { id } = idParams.parse(req.params);
      const existing = await loadVisible(user, id);
      if (existing.patientId !== user.id) throw notFound("Prescription");
      const row = await transition(id, ["requested"], { status: "cancelled" });
      await audit(ctx.db, { actorId: user.id, action: "prescription.cancelled", entityType: "prescription", entityId: id });
      return { prescription: toPrescriptionDto(row) };
    },

    /** GET /admin/prescriptions?status= — pharmacist review queue, oldest first. */
    async queue(req: FastifyRequest) {
      requireRole(req, STAFF_ROLES);
      const { status } = queueQuery.parse(req.query);
      const statuses: PrescriptionStatus[] = status ? [status] : ["requested", "reviewing"];
      const rows = await ctx.db
        .select()
        .from(prescriptions)
        .where(inArray(prescriptions.status, statuses))
        .orderBy(prescriptions.createdAt)
        .limit(200);
      return { prescriptions: rows.map((r) => ({ ...toPrescriptionDto(r), patientId: r.patientId })) };
    },

    /** POST /admin/prescriptions/:id/review — approve or reject (with a note for the patient). */
    async review(req: FastifyRequest) {
      const staff = requireRole(req, STAFF_ROLES);
      const { id } = idParams.parse(req.params);
      const body = reviewBody.parse(req.body);
      const row = await transition(id, ["requested", "reviewing"], {
        status: body.decision === "approve" ? "approved" : "rejected",
        reviewedById: staff.id,
        reviewNote: body.note ?? null,
        reviewedAt: new Date(),
      });
      // TODO(notifications): tell the patient (SMS/push) — module A2.
      await audit(ctx.db, { actorId: staff.id, action: `prescription.${row.status}`, entityType: "prescription", entityId: id });
      return { prescription: toPrescriptionDto(row) };
    },

    /** POST /admin/prescriptions/:id/status — move through reviewing → dispensed → delivered. */
    async setStatus(req: FastifyRequest) {
      const staff = requireRole(req, STAFF_ROLES);
      const { id } = idParams.parse(req.params);
      const { status: next } = statusBody.parse(req.body);
      const from = (Object.keys(STATUS_TRANSITIONS) as PrescriptionStatus[]).filter((s) =>
        STATUS_TRANSITIONS[s]?.includes(next),
      );
      if (from.length === 0) {
        throw badRequest(`Prescriptions can't be moved to "${next}" here.`, { allowed: STATUS_TRANSITIONS });
      }
      const row = await transition(id, from, { status: next });
      if (next === "dispensed") {
        await awardPoints(ctx.db, {
          userId: row.patientId,
          points: POINTS.prescriptionDispensed,
          reason: "prescription_dispensed",
          referenceId: row.id,
        });
      }
      await audit(ctx.db, { actorId: staff.id, action: `prescription.${next}`, entityType: "prescription", entityId: id });
      return { prescription: toPrescriptionDto(row) };
    },
  };
}

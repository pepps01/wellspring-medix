import { eq, inArray } from "drizzle-orm";
import type { FastifyRequest } from "fastify";
import { z } from "zod";
import type { AppContext } from "../interfaces/app-context.interface.js";
import { PROVIDER_ROLES, requireRole, STAFF_ROLES } from "../middleware/auth.middleware.js";
import { audit } from "../models/audit.model.js";
import { roleEnum, toPublicUser, users } from "../models/user.model.js";
import { badRequest, notFound } from "../utils/errors.js";

const idParams = z.object({ id: z.string().uuid() });
const roleBody = z.object({ role: z.enum(roleEnum.enumValues) });

/** Staff & role management (D13). Admin only. */
export function createUserController(ctx: AppContext) {
  return {
    /** GET /admin/providers (staff) — people who can be booked for consults. */
    async listProviders(req: FastifyRequest) {
      requireRole(req, STAFF_ROLES);
      const rows = await ctx.db
        .select({ id: users.id, firstName: users.firstName, lastName: users.lastName, role: users.role })
        .from(users)
        .where(inArray(users.role, PROVIDER_ROLES));
      return {
        providers: rows.map((u) => ({
          id: u.id,
          name: [u.firstName, u.lastName].filter(Boolean).join(" ") || (u.role === "pharmacist" ? "Pharmacist" : "Provider"),
          role: u.role,
        })),
      };
    },

    /** PATCH /admin/users/:id/role */
    async setRole(req: FastifyRequest) {
      const admin = requireRole(req, ["admin"]);
      const { id } = idParams.parse(req.params);
      const { role } = roleBody.parse(req.body);
      if (id === admin.id) throw badRequest("You can't change your own role.");

      const [before] = await ctx.db.select({ role: users.role }).from(users).where(eq(users.id, id)).limit(1);
      if (!before) throw notFound("User");
      const [user] = await ctx.db.update(users).set({ role }).where(eq(users.id, id)).returning();
      await audit(ctx.db, { actorId: admin.id, action: "user.role_changed", entityType: "user", entityId: id, metadata: { from: before.role, to: role } });
      return { user: toPublicUser(user) };
    },
  };
}

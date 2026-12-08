import { and, eq, gt } from "drizzle-orm";
import type { FastifyInstance, FastifyRequest } from "fastify";
import type { AppContext } from "../interfaces/app-context.interface.js";
import type { AuthUser } from "../interfaces/auth.interface.js";
import { sessions, users, type Role } from "../models/user.model.js";
import { sha256 } from "../utils/crypto.js";
import { forbidden, unauthorized } from "../utils/errors.js";

export const STAFF_ROLES: Role[] = ["pharmacist", "admin"];
export const PROVIDER_ROLES: Role[] = ["pharmacist", "provider"];

/** Resolves `Authorization: Bearer <token>` to `req.user` on every request (null when absent/invalid). */
export function registerAuth(app: FastifyInstance, ctx: AppContext) {
  app.decorateRequest("user", null);

  app.addHook("onRequest", async (req) => {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) return;
    const token = header.slice("Bearer ".length).trim();
    if (!token) return;

    const [row] = await ctx.db
      .select({ sessionId: sessions.id, userId: users.id, role: users.role })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(and(eq(sessions.tokenHash, sha256(token)), gt(sessions.expiresAt, new Date())))
      .limit(1);

    if (row) req.user = { id: row.userId, role: row.role, sessionId: row.sessionId };
  });
}

export function requireUser(req: FastifyRequest): AuthUser {
  if (!req.user) throw unauthorized();
  return req.user;
}

export function requireRole(req: FastifyRequest, roles: Role[]): AuthUser {
  const user = requireUser(req);
  if (!roles.includes(user.role)) throw forbidden();
  return user;
}

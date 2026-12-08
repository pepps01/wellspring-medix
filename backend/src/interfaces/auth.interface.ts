import type { Role } from "../models/user.model.js";

/** The signed-in caller, resolved from the bearer token by the auth middleware. */
export interface AuthUser {
  id: string;
  role: Role;
  sessionId: string;
}

declare module "fastify" {
  interface FastifyRequest {
    user: AuthUser | null;
  }
}

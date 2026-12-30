import type { FastifyPluginAsync } from "fastify";
import { createAuthController } from "../controller/auth.controller.js";
import type { AppContext } from "../interfaces/app-context.interface.js";

/** Mounted at /auth */
export const authRoutes =
  (ctx: AppContext): FastifyPluginAsync =>
  async (app) => {
    const c = createAuthController(ctx);
    app.post("/otp/request", c.requestOtp);
    app.post("/otp/verify", c.verifyOtp);
    app.post("/password/login", c.passwordLogin);
    app.delete("/session", c.signOut);
  };

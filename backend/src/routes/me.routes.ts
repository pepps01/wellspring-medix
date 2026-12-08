import type { FastifyPluginAsync } from "fastify";
import { createMeController } from "../controller/me.controller.js";
import type { AppContext } from "../interfaces/app-context.interface.js";

/** Mounted at /me */
export const meRoutes =
  (ctx: AppContext): FastifyPluginAsync =>
  async (app) => {
    const c = createMeController(ctx);
    app.get("/", c.profile);
    app.patch("/", c.updateProfile);
    app.get("/summary", c.summary);
  };

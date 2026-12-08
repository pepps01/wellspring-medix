import type { FastifyPluginAsync } from "fastify";
import { createConsultController } from "../controller/consult.controller.js";
import type { AppContext } from "../interfaces/app-context.interface.js";

/** Mounted at /consults */
export const consultRoutes =
  (ctx: AppContext): FastifyPluginAsync =>
  async (app) => {
    const c = createConsultController(ctx);
    app.get("/slots", c.listSlots);
    app.post("/bookings", c.book);
    app.get("/bookings", c.listMine);
    app.post("/bookings/:id/cancel", c.cancelMine);
  };

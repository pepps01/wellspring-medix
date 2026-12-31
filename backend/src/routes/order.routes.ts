import type { FastifyPluginAsync } from "fastify";
import { createOrderController } from "../controller/order.controller.js";
import type { AppContext } from "../interfaces/app-context.interface.js";

/** Mounted at /orders — the signed-in customer's own orders and their payments. */
export const orderRoutes =
  (ctx: AppContext): FastifyPluginAsync =>
  async (app) => {
    const c = createOrderController(ctx);
    app.post("/", c.create);
    app.get("/", c.listMine);
    app.get("/:id", c.getOne);
    app.post("/:id/pay", c.startPayment);
    app.post("/:id/verify-payment", c.verifyPayment);
  };

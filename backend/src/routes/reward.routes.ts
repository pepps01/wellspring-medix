import type { FastifyPluginAsync } from "fastify";
import { createRewardController } from "../controller/reward.controller.js";
import type { AppContext } from "../interfaces/app-context.interface.js";

/** Mounted at /rewards */
export const rewardRoutes =
  (ctx: AppContext): FastifyPluginAsync =>
  async (app) => {
    const c = createRewardController(ctx);
    app.get("/", c.summary);
    app.post("/redeem", c.redeem);
  };

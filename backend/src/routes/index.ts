import type { FastifyInstance } from "fastify";
import type { AppContext } from "../interfaces/app-context.interface.js";
import { orderRoutes } from "./order.routes.js";
import { adminRoutes } from "./admin.routes.js";
import { authRoutes } from "./auth.routes.js";
import { catalogRoutes } from "./catalog.routes.js";
import { consultRoutes } from "./consult.routes.js";
import { meRoutes } from "./me.routes.js";
import { prescriptionRoutes } from "./prescription.routes.js";
import { rewardRoutes } from "./reward.routes.js";

export async function registerRoutes(app: FastifyInstance, ctx: AppContext) {
  app.get("/health", async () => ({ status: "ok" }));

  await app.register(authRoutes(ctx), { prefix: "/auth" });
  await app.register(meRoutes(ctx), { prefix: "/me" });
  await app.register(catalogRoutes(ctx), { prefix: "/catalog" });
  await app.register(prescriptionRoutes(ctx), { prefix: "/prescriptions" });
  await app.register(consultRoutes(ctx), { prefix: "/consults" });
  await app.register(rewardRoutes(ctx), { prefix: "/rewards" });
  await app.register(orderRoutes(ctx), { prefix: "/orders" });
  await app.register(adminRoutes(ctx), { prefix: "/admin" });
}

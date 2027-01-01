import type { FastifyPluginAsync } from "fastify";
import { createCatalogController } from "../controller/catalog.controller.js";
import { createMarketingController } from "../controller/marketing.controller.js";
import { createOrderController } from "../controller/order.controller.js";
import { createConsultController } from "../controller/consult.controller.js";
import { createPrescriptionController } from "../controller/prescription.controller.js";
import { createUserController } from "../controller/user.controller.js";
import type { AppContext } from "../interfaces/app-context.interface.js";

/** Mounted at /admin — operations console. Each handler enforces its own role check. */
export const adminRoutes =
  (ctx: AppContext): FastifyPluginAsync =>
  async (app) => {
    const prescriptions = createPrescriptionController(ctx);
    app.get("/prescriptions", prescriptions.queue);
    app.post("/prescriptions/:id/review", prescriptions.review);
    app.post("/prescriptions/:id/status", prescriptions.setStatus);

    const catalog = createCatalogController(ctx);
    app.get("/products", catalog.listAllProducts);
    app.post("/products", catalog.createProduct);
    app.patch("/products/:sku", catalog.updateProduct);
    app.post("/products/:sku/images", catalog.uploadImage);
    app.delete("/products/:sku/images/:imageId", catalog.deleteImage);

    const orderCtl = createOrderController(ctx);
    app.get("/orders", orderCtl.queue);
    app.post("/orders/:id/status", orderCtl.setStatus);

    const consults = createConsultController(ctx);
    app.post("/consult-slots", consults.createSlot);

    const users = createUserController(ctx);
    app.get("/providers", users.listProviders);
    app.patch("/users/:id/role", users.setRole);

    const marketing = createMarketingController(ctx);
    app.get("/customers", marketing.customers);
    app.get("/campaigns", marketing.listCampaigns);
    app.post("/campaigns", marketing.createCampaign);
    app.post("/campaigns/:id/send", marketing.sendCampaign);
  };

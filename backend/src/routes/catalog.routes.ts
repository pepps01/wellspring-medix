import type { FastifyPluginAsync } from "fastify";
import { createCatalogController } from "../controller/catalog.controller.js";
import type { AppContext } from "../interfaces/app-context.interface.js";

/** Mounted at /catalog — public, no sign-in needed. */
export const catalogRoutes =
  (ctx: AppContext): FastifyPluginAsync =>
  async (app) => {
    const c = createCatalogController(ctx);
    app.get("/categories", c.listCategories);
    app.get("/products", c.listProducts);
    app.get("/products/:sku", c.getProduct);
    app.get("/images/:id", c.getImage);
  };

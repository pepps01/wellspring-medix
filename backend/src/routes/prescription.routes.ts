import type { FastifyPluginAsync } from "fastify";
import { createPrescriptionController } from "../controller/prescription.controller.js";
import type { AppContext } from "../interfaces/app-context.interface.js";

/** Mounted at /prescriptions — patient-facing. */
export const prescriptionRoutes =
  (ctx: AppContext): FastifyPluginAsync =>
  async (app) => {
    const c = createPrescriptionController(ctx);
    app.post("/", c.upload);
    app.get("/", c.listMine);
    app.get("/:id", c.getOne);
    app.get("/:id/file", c.getFile);
    app.post("/:id/cancel", c.cancelMine);
  };

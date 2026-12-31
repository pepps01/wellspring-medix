import type { FastifyPluginAsync } from "fastify";
import { confirmPaystackPayment } from "../controller/order.controller.js";
import type { AppContext } from "../interfaces/app-context.interface.js";
import { isValidWebhookSignature } from "../utils/paystack.js";

/** Mounted at /webhooks — called by Paystack, not by browsers. */
export const webhookRoutes =
  (ctx: AppContext): FastifyPluginAsync =>
  async (app) => {
    app.post("/paystack", async (req, reply) => {
      const secret = ctx.config.paystackSecretKey;
      if (!secret) return reply.status(404).send();
      const raw = (req as typeof req & { rawBody?: Buffer }).rawBody ?? Buffer.alloc(0);
      const signature = req.headers["x-paystack-signature"];
      if (!isValidWebhookSignature(secret, raw, typeof signature === "string" ? signature : undefined)) {
        return reply.status(401).send();
      }
      const event = req.body as { event?: string; data?: { reference?: string } } | undefined;
      if (event?.event === "charge.success" && event.data?.reference) {
        // Paystack re-checks the payment itself before we mark anything paid.
        await confirmPaystackPayment(ctx, event.data.reference);
      }
      return reply.status(200).send({ received: true });
    });
  };

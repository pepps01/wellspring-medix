import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import Fastify, { type FastifyServerOptions } from "fastify";
import { ZodError } from "zod";
import type { DB } from "./config/database.js";
import type { Config } from "./config/env.js";
import type { AppContext } from "./interfaces/app-context.interface.js";
import "./interfaces/auth.interface.js";
import type { Notifier } from "./interfaces/notifier.interface.js";
import { registerAuth } from "./middleware/auth.middleware.js";
import { registerRoutes } from "./routes/index.js";
import { AppError } from "./utils/errors.js";
import { FileStore } from "./utils/files.js";
import { ConsoleNotifier } from "./utils/notifier.js";
import { type Mailer, ResendMailer } from "./utils/mailer.js";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export type AppDeps = {
  config: Config;
  db: DB;
  /** Defaults to the dev console notifier. Tests pass a capturing fake. */
  notifier?: Notifier;
  files?: FileStore;
  /** Defaults to Resend when configured. Tests pass a capturing fake. */
  mailer?: Mailer | null;
};

export async function buildApp(deps: AppDeps, options: FastifyServerOptions = {}) {
  const { config } = deps;
  const app = Fastify({
    logger: config.env === "test" ? false : { level: config.env === "production" ? "info" : "debug" },
    // Production runs behind a proxy; trust X-Forwarded-* for client IPs.
    trustProxy: config.env === "production",
    ...options,
  });

  const ctx: AppContext = {
    config,
    db: deps.db,
    files: deps.files ?? new FileStore(config.uploadDir),
    notifier: deps.notifier ?? new ConsoleNotifier(app.log, config.otpDelivery),
    mailer:
      deps.mailer !== undefined
        ? deps.mailer
        : config.resendApiKey && config.mailFrom
          ? new ResendMailer(config.resendApiKey, config.mailFrom)
          : null,
  };

  await app.register(cors, {
    origin: config.webOrigins,
    methods: ["GET", "POST", "PATCH", "DELETE"],
    allowedHeaders: ["Authorization", "Content-Type"],
  });
  // Keep the raw body of JSON requests: Paystack's webhook signature is computed over it.
  app.removeContentTypeParser("application/json");
  app.addContentTypeParser("application/json", { parseAs: "buffer" }, (req, body, done) => {
    (req as typeof req & { rawBody?: Buffer }).rawBody = body as Buffer;
    if ((body as Buffer).length === 0) return done(null, undefined);
    try {
      done(null, JSON.parse((body as Buffer).toString("utf8")));
    } catch {
      done(Object.assign(new Error("Invalid JSON body"), { statusCode: 400 }), undefined);
    }
  });

  await app.register(multipart, {
    limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 10, fieldSize: 4096 },
  });

  app.addHook("onSend", async (_req, reply) => {
    reply.header("X-Content-Type-Options", "nosniff");
    if (!reply.hasHeader("Cache-Control")) reply.header("Cache-Control", "no-store");
  });

  registerAuth(app, ctx);

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof ZodError) {
      return reply.status(400).send({
        error: {
          code: "validation_failed",
          message: "Some fields are missing or invalid.",
          details: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
        },
      });
    }
    if (err instanceof AppError) {
      return reply.status(err.statusCode).send({ error: { code: err.code, message: err.message, details: err.details } });
    }
    const status = (err as { statusCode?: number }).statusCode;
    // Fastify's own client errors (malformed JSON, file too large, …) are safe to surface.
    if (status && status >= 400 && status < 500) {
      return reply
        .status(status)
        .send({ error: { code: status === 413 ? "too_large" : "bad_request", message: (err as Error).message } });
    }
    req.log.error({ err }, "unhandled error");
    return reply.status(500).send({ error: { code: "internal", message: "Something went wrong on our side." } });
  });

  app.setNotFoundHandler((_req, reply) =>
    reply.status(404).send({ error: { code: "not_found", message: "Route not found." } }),
  );

  await registerRoutes(app, ctx);
  return app;
}

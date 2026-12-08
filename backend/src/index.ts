import { buildApp } from "./app.js";
import { openDatabase } from "./config/database.js";
import { loadConfig, loadDotEnv } from "./config/env.js";

loadDotEnv();
const config = loadConfig();
const database = await openDatabase(config);

// Apply pending migrations on boot so dev and single-instance deploys stay in sync.
// For multi-instance deploys, set AUTO_MIGRATE=false and run `npm run db:migrate` in the release step.
if (process.env.AUTO_MIGRATE !== "false") await database.migrate();

const app = await buildApp({ config, db: database.db });
if (config.env === "production" && config.otpDelivery === "log") {
  app.log.warn("OTP_DELIVERY=log: sign-in codes are written to the server log. Demo use only — no real patients.");
}

const shutdown = async (signal: string) => {
  app.log.info(`${signal} received, shutting down`);
  await app.close();
  await database.close();
  process.exit(0);
};
process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

try {
  await app.listen({ host: config.host, port: config.port });
  app.log.info(`database: ${database.driver}`);
} catch (err) {
  app.log.error(err);
  await database.close();
  process.exit(1);
}

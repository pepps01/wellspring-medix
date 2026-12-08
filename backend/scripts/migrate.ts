import { openDatabase } from "../src/config/database.js";
import { loadConfig, loadDotEnv } from "../src/config/env.js";

loadDotEnv();
const config = loadConfig();
const database = await openDatabase(config);
await database.migrate();
await database.close();
console.log(`Migrations applied (${database.driver}).`);

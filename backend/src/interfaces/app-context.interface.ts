import type { DB } from "../config/database.js";
import type { Config } from "../config/env.js";
import type { FileStore } from "../utils/files.js";
import type { Notifier } from "./notifier.interface.js";

/** Dependencies shared by every controller. Assembled once in buildApp(). */
export interface AppContext {
  config: Config;
  db: DB;
  files: FileStore;
  notifier: Notifier;
}

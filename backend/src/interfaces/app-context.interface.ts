import type { DB } from "../config/database.js";
import type { Config } from "../config/env.js";
import type { FileStore } from "../utils/files.js";
import type { Notifier } from "./notifier.interface.js";
import type { Mailer } from "../utils/mailer.js";

/** Dependencies shared by every controller. Assembled once in buildApp(). */
export interface AppContext {
  config: Config;
  db: DB;
  files: FileStore;
  notifier: Notifier;
  /** Null until an email provider is configured. Campaigns are blocked without it. */
  mailer: Mailer | null;
}

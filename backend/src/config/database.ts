import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import type { ExtractTablesWithRelations } from "drizzle-orm";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { migrate as migratePg } from "drizzle-orm/node-postgres/migrator";
import type { PgDatabase, PgQueryResultHKT, PgTransaction } from "drizzle-orm/pg-core";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import pg from "pg";
import * as schema from "../models/index.js";

type Schema = typeof schema;

/** Driver-agnostic database handle (node-postgres in production, PGlite in dev/test). */
export type DB = PgDatabase<PgQueryResultHKT, Schema>;
export type Tx = PgTransaction<PgQueryResultHKT, Schema, ExtractTablesWithRelations<Schema>>;
/** Anything that can run a query: the root handle or an open transaction. */
export type Executor = DB | Tx;

export type Database = {
  db: DB;
  driver: "postgres" | "pglite";
  migrate: () => Promise<void>;
  close: () => Promise<void>;
};

const migrationsFolder = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../drizzle");

/**
 * Opens the database. With a `databaseUrl` it connects to Postgres; otherwise it
 * starts an embedded PGlite instance — on disk at `pgliteDir`, or in memory when
 * `pgliteDir` is ":memory:" (used by tests).
 */
export async function openDatabase(opts: { databaseUrl?: string; pgliteDir: string }): Promise<Database> {
  if (opts.databaseUrl) {
    // Sized for free hosted Postgres (Neon, Supabase): few connections, closed when idle,
    // and a short connect timeout so a sleeping database fails fast instead of hanging.
    const pool = new pg.Pool({
      connectionString: opts.databaseUrl,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 15_000,
      keepAlive: true,
    });
    // Hosted Postgres drops idle connections (e.g. when Neon suspends). Without this
    // listener the pool's 'error' event is unhandled and crashes the process.
    pool.on("error", (err) => console.error("postgres pool: idle client error:", err.message));
    const db = drizzlePg(pool, { schema });
    return {
      db: db as unknown as DB,
      driver: "postgres",
      migrate: () => migratePg(db, { migrationsFolder }),
      close: () => pool.end(),
    };
  }

  const inMemory = opts.pgliteDir === ":memory:";
  if (!inMemory) mkdirSync(opts.pgliteDir, { recursive: true });
  const client = inMemory ? new PGlite() : new PGlite(opts.pgliteDir);
  const db = drizzlePglite(client, { schema });
  return {
    db: db as unknown as DB,
    driver: "pglite",
    migrate: () => migratePglite(db, { migrationsFolder }),
    close: () => client.close(),
  };
}

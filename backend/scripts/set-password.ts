/**
 * Sets the sign-in password for a staff account (admin or pharmacist). The password is
 * read from STAFF_PASSWORD so it never goes in shell history or the repo:
 *
 *   $env:DATABASE_URL = "<neon connection string>"
 *   $env:STAFF_PASSWORD = "<at least 12 characters>"
 *   npm run staff:password -- you@example.com
 */
import { eq } from "drizzle-orm";
import { openDatabase } from "../src/config/database.js";
import { loadConfig, loadDotEnv } from "../src/config/env.js";
import { users } from "../src/models/index.js";
import { hashPassword } from "../src/utils/crypto.js";

loadDotEnv();
const email = process.argv[2]?.trim().toLowerCase();
const password = process.env.STAFF_PASSWORD ?? "";
if (!email) throw new Error("Usage: npm run staff:password -- <email>");
if (password.length < 12) throw new Error("Set STAFF_PASSWORD to at least 12 characters.");

const config = loadConfig();
const database = await openDatabase(config);
await database.migrate();
const rows = await database.db
  .update(users)
  .set({ passwordHash: hashPassword(password) })
  .where(eq(users.email, email))
  .returning({ role: users.role });
await database.close();

if (rows.length === 0) throw new Error(`No account with email ${email}. Sign in with its code once first.`);
console.log(`Password set for ${email} (${rows[0].role}).`);

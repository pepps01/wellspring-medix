import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app.js";
import { openDatabase, type DB } from "../src/config/database.js";
import { loadConfig } from "../src/config/env.js";
import type { Contact } from "../src/interfaces/contact.interface.js";
import type { Notifier } from "../src/interfaces/notifier.interface.js";
import type { Mailer, OutgoingEmail } from "../src/utils/mailer.js";
import { categories, consultSlots, products } from "../src/models/index.js";
import { createUser, type Role } from "../src/models/user.model.js";
import { FileStore } from "../src/utils/files.js";

/** Captures OTPs instead of sending them. */
/** Records emails instead of sending them. */
export class FakeMailer implements Mailer {
  sent: OutgoingEmail[] = [];
  async send(email: OutgoingEmail) {
    this.sent.push(email);
  }
}

export class FakeNotifier implements Notifier {
  readonly codes = new Map<string, string>();
  async sendOtp(to: Contact, code: string) {
    this.codes.set(to.value, code);
  }
}

export type TestEnv = {
  app: FastifyInstance;
  db: DB;
  notifier: FakeNotifier;
  mailer: FakeMailer;
  close: () => Promise<void>;
};

export async function setup(): Promise<TestEnv> {
  const uploadDir = await mkdtemp(path.join(tmpdir(), "wm-test-"));
  const config = loadConfig({ NODE_ENV: "test", PGLITE_DIR: ":memory:", UPLOAD_DIR: uploadDir });
  const database = await openDatabase(config);
  await database.migrate();
  const notifier = new FakeNotifier();
  const mailer = new FakeMailer();
  const app = await buildApp({ config, db: database.db, notifier, mailer, files: new FileStore(uploadDir) });
  return {
    app,
    db: database.db,
    notifier,
    mailer,
    close: async () => {
      await app.close();
      await database.close();
      await rm(uploadDir, { recursive: true, force: true });
    },
  };
}

export async function signIn(env: TestEnv, email: string, extra: Record<string, unknown> = {}) {
  const req = await env.app.inject({ method: "POST", url: "/auth/otp/request", payload: { email } });
  if (req.statusCode !== 202) throw new Error(`otp request failed: ${req.body}`);
  const code = env.notifier.codes.get(email.toLowerCase())!;
  const res = await env.app.inject({ method: "POST", url: "/auth/otp/verify", payload: { email, code, ...extra } });
  if (res.statusCode !== 200) throw new Error(`otp verify failed: ${res.body}`);
  const body = res.json() as { token: string; user: { id: string; referralCode: string } };
  return { token: body.token, user: body.user, auth: { authorization: `Bearer ${body.token}` } };
}

export async function signInAs(env: TestEnv, email: string, role: Role) {
  await createUser(env.db, { contact: { kind: "email", value: email }, role, firstName: role });
  return signIn(env, email);
}

export async function seedCatalog(db: DB) {
  await db.insert(categories).values([
    { slug: "vitamins", name: "Vitamins", blurb: "Daily support", tone: "sky" },
    { slug: "devices", name: "Devices", blurb: "Monitors", tone: "lilac" },
  ]);
  await db.insert(products).values([
    { sku: "vitamin-c", name: "Vitamin C 1000mg", categorySlug: "vitamins", priceKobo: 280000, stock: 5 },
    { sku: "bp-monitor", name: "Blood pressure monitor", categorySlug: "devices", priceKobo: 2850000, stock: 0 },
    { sku: "hidden", name: "Discontinued 100% thing", categorySlug: "devices", priceKobo: 100, active: false },
  ]);
}

export async function seedSlot(db: DB, providerId: string, hoursFromNow: number) {
  const [slot] = await db
    .insert(consultSlots)
    .values({ providerId, type: "pharmacist", startsAt: new Date(Date.now() + hoursFromNow * 3600_000), durationMin: 15 })
    .returning();
  return slot;
}

export const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);

/** Builds a multipart/form-data body for app.inject. */
export function multipart(fields: Record<string, string>, file?: { name: string; type: string; data: Buffer }) {
  const boundary = "----wmtestboundary";
  const chunks: Buffer[] = [];
  for (const [k, v] of Object.entries(fields)) {
    chunks.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
  }
  if (file) {
    chunks.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${file.name}"\r\nContent-Type: ${file.type}\r\n\r\n`,
      ),
      file.data,
      Buffer.from("\r\n"),
    );
  }
  chunks.push(Buffer.from(`--${boundary}--\r\n`));
  return { payload: Buffer.concat(chunks), headers: { "content-type": `multipart/form-data; boundary=${boundary}` } };
}

export const rxFields = {
  patientName: "Ada Obi",
  contactPhone: "0803 123 4567",
  fulfilment: "delivery",
  consent: "true",
};

/**
 * Development seed: catalogue, two staff accounts and a week of consult slots.
 * Safe to run repeatedly — existing rows are left untouched.
 *
 *   npm run db:seed
 */
import { openDatabase } from "../src/config/database.js";
import { loadConfig, loadDotEnv } from "../src/config/env.js";
import { categories, consultSlots, products } from "../src/models/index.js";
import { createUser, findUserByContact } from "../src/models/user.model.js";

loadDotEnv();
const config = loadConfig();
if (config.env === "production") throw new Error("Refusing to seed a production database.");

const database = await openDatabase(config);
await database.migrate();
const { db } = database;

await db
  .insert(categories)
  .values([
    { slug: "pain-fever", name: "Pain & fever", blurb: "Headaches, aches and temperatures", tone: "sky", sortOrder: 1 },
    { slug: "mother-baby", name: "Mother & baby", blurb: "Pregnancy, feeding and nappy care", tone: "rose", sortOrder: 2 },
    { slug: "chronic-care", name: "Chronic care", blurb: "Diabetes, blood pressure and more", tone: "lilac", sortOrder: 3 },
    { slug: "vitamins", name: "Vitamins", blurb: "Daily support for body and mind", tone: "sky", sortOrder: 4 },
    { slug: "skin-beauty", name: "Skin & beauty", blurb: "Gentle care for every skin type", tone: "rose", sortOrder: 5 },
    { slug: "devices", name: "Health devices", blurb: "Monitors, test kits and first aid", tone: "lilac", sortOrder: 6 },
  ])
  .onConflictDoNothing();

// Sample prices (naira × 100 = kobo). Replace with real pricing from inventory.
const naira = (n: number) => n * 100;
await db
  .insert(products)
  .values([
    { sku: "paracetamol-500", name: "Paracetamol 500mg", categorySlug: "pain-fever", priceKobo: naira(900), detail: "24 tablets", stock: 120 },
    { sku: "ibuprofen-400", name: "Ibuprofen 400mg", categorySlug: "pain-fever", priceKobo: naira(1500), detail: "24 tablets", pharmacistCheck: true, stock: 80 },
    { sku: "ors", name: "Oral rehydration salts", categorySlug: "pain-fever", priceKobo: naira(600), detail: "10 sachets", stock: 60 },
    { sku: "nappy-cream", name: "Nappy rash cream", categorySlug: "mother-baby", priceKobo: naira(3200), detail: "100g tube", stock: 40 },
    { sku: "prenatal", name: "Prenatal multivitamin", categorySlug: "mother-baby", priceKobo: naira(6500), detail: "30 tablets", stock: 35 },
    { sku: "glucose-strips", name: "Glucose test strips", categorySlug: "chronic-care", priceKobo: naira(9500), detail: "Pack of 50", stock: 25 },
    { sku: "pill-organiser", name: "Weekly pill organiser", categorySlug: "chronic-care", priceKobo: naira(2500), detail: "7-day, AM/PM", stock: 50 },
    { sku: "vitamin-c-1000", name: "Vitamin C 1000mg", categorySlug: "vitamins", priceKobo: naira(2800), detail: "20 effervescent tablets", stock: 90 },
    { sku: "vitamin-d3-1000", name: "Vitamin D3 1000IU", categorySlug: "vitamins", priceKobo: naira(4200), detail: "60 softgels", stock: 70 },
    { sku: "sunscreen-spf50", name: "Sensitive-skin sunscreen SPF 50", categorySlug: "skin-beauty", priceKobo: naira(8900), detail: "50ml", stock: 30 },
    { sku: "bp-monitor", name: "Digital blood pressure monitor", categorySlug: "devices", priceKobo: naira(28500), detail: "Upper-arm cuff", stock: 12 },
    { sku: "malaria-rdt", name: "Malaria rapid test kit", categorySlug: "devices", priceKobo: naira(1800), detail: "Single test", pharmacistCheck: true, stock: 100 },
  ])
  .onConflictDoNothing();

async function ensureStaff(email: string, role: "admin" | "pharmacist", firstName: string) {
  const contact = { kind: "email" as const, value: email };
  return (await findUserByContact(db, contact)) ?? (await createUser(db, { contact, role, firstName }));
}

const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? "admin@wellspring.local").toLowerCase();
const pharmacistEmail = (process.env.SEED_PHARMACIST_EMAIL ?? "pharmacist@wellspring.local").toLowerCase();
await ensureStaff(adminEmail, "admin", "Admin");
const pharmacist = await ensureStaff(pharmacistEmail, "pharmacist", "Tolu");

// Next 7 days, 9am–5pm Lagos time (UTC+1, no DST), 30-minute pharmacist slots.
const slots: (typeof consultSlots.$inferInsert)[] = [];
const today = new Date();
for (let d = 1; d <= 7; d++) {
  for (let hour = 9; hour < 17; hour++) {
    for (const minute of [0, 30]) {
      const startsAt = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + d, hour - 1, minute));
      slots.push({ providerId: pharmacist.id, type: "pharmacist", startsAt, durationMin: 15 });
    }
  }
}
await db.insert(consultSlots).values(slots).onConflictDoNothing();

await database.close();
console.log(`Seeded (${database.driver}). Staff sign-in: ${adminEmail} (admin), ${pharmacistEmail} (pharmacist).`);

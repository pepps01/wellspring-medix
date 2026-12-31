import { boolean, customType, index, integer, pgEnum, pgTable, text, uuid } from "drizzle-orm/pg-core";
import type { ProductDto } from "../interfaces/catalog.interface.js";
import { createdAt, updatedAt } from "./common.js";

// ─── Tables (modules C3 / D6: store & catalogue) ──────────────────────────

export const toneEnum = pgEnum("tone", ["sky", "rose", "lilac"]);

export const categories = pgTable("categories", {
  slug: text("slug").primaryKey(),
  name: text("name").notNull(),
  blurb: text("blurb").notNull(),
  tone: toneEnum("tone").notNull().default("sky"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sku: text("sku").notNull().unique(),
    name: text("name").notNull(),
    categorySlug: text("category_slug")
      .notNull()
      .references(() => categories.slug),
    /** Price in kobo (1 NGN = 100 kobo) so money is never a float. */
    priceKobo: integer("price_kobo").notNull(),
    detail: text("detail").notNull().default(""),
    /** Pharmacy-only OTC: a pharmacist must sign off before dispatch. */
    pharmacistCheck: boolean("pharmacist_check").notNull().default(false),
    stock: integer("stock").notNull().default(0),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("products_category_idx").on(t.categorySlug)],
);
export type Product = typeof products.$inferSelect;

/** Binary column for photos. Stored in Postgres so they survive free-host restarts. */
const bytea = customType<{ data: Buffer; driverData: Uint8Array }>({
  dataType: () => "bytea",
  fromDriver: (value) => Buffer.from(value),
});

/** Product photos (JPEG or PNG). Read by id; never selected in list queries. */
export const productImages = pgTable(
  "product_images",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    mime: text("mime").notNull(),
    data: bytea("data").notNull(),
    position: integer("position").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("product_images_product_idx").on(t.productId)],
);

export function toProductDto(p: Product): ProductDto {
  return {
    id: p.id,
    sku: p.sku,
    name: p.name,
    category: p.categorySlug,
    priceKobo: p.priceKobo,
    currency: "NGN",
    detail: p.detail,
    pharmacistCheck: p.pharmacistCheck,
    inStock: p.stock > 0,
  };
}
